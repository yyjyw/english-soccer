package kr.starlight.english.eleven;

import android.app.Activity;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import org.json.JSONObject;
import org.vosk.Recognizer;

import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.BiConsumer;

/** 한 번의 말하기만 처리한다. PCM은 인식기로 바로 보내고 파일이나 웹에 남기지 않는다. */
final class OfflineMic {
    private static final int RATE = 16000;
    private static final int LIMIT_MS = 14000;
    private static final int MONO = AudioFormat.CHANNEL_IN_MONO;
    private static final int PCM = AudioFormat.ENCODING_PCM_16BIT;
    // 취소 직후 다시 눌러도 이전 마이크가 해제된 뒤에만 시작한다.
    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor();
    private final Activity activity;
    private final BiConsumer<String, String> callback;
    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile boolean cancelled;
    private AudioRecord recorder;

    OfflineMic(Activity activity, BiConsumer<String, String> callback) {
        this.activity = activity;
        this.callback = callback;
    }

    void start() {
        WORKER.execute(this::recognize);
    }

    void cancel() {
        cancelled = true;
        stopRecording();
    }

    // 화면을 닫거나 앱이 배경으로 가면 인식기 연산이 끝나기 전에도 녹음을 끊는다.
    private synchronized void stopRecording() {
        if (recorder == null) return;
        try { recorder.stop(); } catch (IllegalStateException ignored) {}
        recorder = null;
    }

    private void send(String status, String text) {
        main.post(() -> {
            if (!cancelled) callback.accept(status, text);
        });
    }

    private void recognize() {
        if (cancelled) return;
        Recognizer decoder;
        try {
            org.vosk.Model model = OfflineModel.load(activity);
            if (cancelled) return;
            decoder = new Recognizer(model, RATE);
        } catch (Exception | LinkageError ex) {
            send("model", "");
            return;
        }
        String status = "audio", text = "";
        try {
            String result = capture(decoder);
            if (result == null) return; // 취소
            if (result.isEmpty()) status = "timeout";
            else if (result.length() > 512 || "[unk]".equals(result)) status = "miss";
            else {
                status = "result";
                text = result;
            }
        } catch (SecurityException ex) {
            status = "denied";
        } catch (IllegalStateException | IllegalArgumentException ex) {
            status = "audio";
        } catch (Exception | LinkageError ex) {
            status = "error";
        } finally {
            decoder.close();
        }
        send(status, text);
    }

    private AudioRecord open() {
        int min = AudioRecord.getMinBufferSize(RATE, MONO, PCM);
        if (min <= 0) throw new IllegalStateException();
        // 첫 음절에서 디코더가 느려져도 뒤의 말을 놓치지 않도록 1초 분량의 버퍼를 둔다.
        for (int source : new int[]{MediaRecorder.AudioSource.VOICE_RECOGNITION, MediaRecorder.AudioSource.MIC}) {
            AudioRecord mic = null;
            boolean ok = false;
            try {
                mic = new AudioRecord(source, RATE, MONO, PCM, Math.max(min, RATE * 2));
                if (mic.getState() == AudioRecord.STATE_INITIALIZED) {
                    synchronized (this) {
                        if (cancelled) return null;
                        mic.startRecording();
                        if (mic.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) {
                            recorder = mic;
                            ok = true;
                            return mic;
                        }
                    }
                }
            } catch (IllegalArgumentException | IllegalStateException ignored) {
                // 음성 인식용 입력을 지원하지 않는 장치에서는 기본 마이크를 쓴다.
            } finally {
                if (!ok && mic != null) mic.release();
            }
        }
        throw new IllegalStateException();
    }

    private static String transcript(String json) throws Exception {
        return new JSONObject(json).optString("text", "").trim();
    }

    // 일정한 배경 소리만 듣고 낱말로 오인하지 않도록 400ms 안에서 소리가
    // 바뀌는 시점을 찾는다. 앞부분을 함께 전달해 작은 첫 음절도 잘리지 않게 한다.
    // 시작 뒤에는 소리 크기로 발음을 평가하거나 발화 구간을 잘라내지 않는다.
    private static final class Onset {
        private final short[] lead = new short[RATE * 2 / 5];
        private final double[] energy = new double[8];
        private int used;

        boolean feed(short[] frame, Recognizer decoder) {
            if (used == lead.length) {
                System.arraycopy(lead, frame.length, lead, 0, lead.length - frame.length);
                used -= frame.length;
            }
            System.arraycopy(frame, 0, lead, used, frame.length);
            used += frame.length;
            if (used < lead.length) return false;
            for (int i = 0; i < energy.length; i++) {
                double total = 0;
                for (int j = 0; j < frame.length; j++) {
                    int sample = lead[i * frame.length + j];
                    total += sample * sample;
                }
                energy[i] = total / frame.length;
            }
            Arrays.sort(energy);
            if (energy[7] < Math.max(24 * 24, energy[1] * 6.25)) return false;
            decoder.acceptWaveForm(lead, lead.length);
            Arrays.fill(lead, (short) 0);
            return true;
        }
    }

    private String capture(Recognizer decoder) throws Exception {
        if (cancelled) return null;
        AudioRecord mic = open();
        if (mic == null) return null;
        short[] pcm = new short[RATE / 20]; // 50ms
        Onset onset = new Onset();
        Runnable limit = this::stopRecording;
        long deadline = SystemClock.elapsedRealtime() + LIMIT_MS;
        main.postDelayed(limit, LIMIT_MS);
        StringBuilder words = new StringBuilder();
        try {
            send("ready", "");
            int pause = 0, filled = 0;
            boolean started = false;
            while (!cancelled && SystemClock.elapsedRealtime() < deadline) {
                int n = mic.read(pcm, filled, pcm.length - filled, AudioRecord.READ_NON_BLOCKING);
                if (n < 0) {
                    if (cancelled || SystemClock.elapsedRealtime() >= deadline) break;
                    throw new IllegalStateException();
                }
                if (n == 0) {
                    SystemClock.sleep(15);
                    continue;
                }
                filled += n;
                if (filled < pcm.length) continue;
                filled = 0;
                if (!started) {
                    started = onset.feed(pcm, decoder);
                    continue;
                }
                // 첫 소리가 날 때까지의 침묵은 결과로 치지 않는다. Vosk가 발화 끝을
                // 감지한 뒤에도 잠시 기다려 아이가 띄엄띄엄 말한 문장을 이어 받는다.
                if (decoder.acceptWaveForm(pcm, pcm.length)) {
                    String segment = transcript(decoder.getResult());
                    if (!segment.isEmpty()) {
                        if (words.length() > 0) words.append(' ');
                        words.append(segment);
                        pause = RATE * 3 / 4;
                    }
                } else if (pause > 0) {
                    pause -= pcm.length;
                    if (pause <= 0 && new JSONObject(decoder.getPartialResult()).optString("partial", "").isEmpty()) break;
                }
            }
        } finally {
            main.removeCallbacks(limit);
            stopRecording();
            mic.release();
            Arrays.fill(pcm, (short) 0);
            Arrays.fill(onset.lead, (short) 0);
        }
        if (cancelled) return null;
        String tail = transcript(decoder.getFinalResult());
        if (!tail.isEmpty()) words.append(' ').append(tail);
        return words.toString().trim();
    }
}
