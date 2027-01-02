package kr.starlight.english.eleven;

import android.app.Activity;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Enumeration;
import java.util.zip.CRC32;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import org.vosk.Model;

/** 모델만 앱 전용 저장소에 푼다. 녹음이나 인식 결과를 받지 않는다. */
final class OfflineModel {
    private static final String PREFIX = "assets/english-model/";
    // vosk-model-small-en-us-0.15 에서 인식기가 여는 파일들
    private static final String[] REQUIRED = {
        "am/final.mdl", "conf/model.conf", "conf/mfcc.conf",
        "graph/HCLr.fst", "graph/Gr.fst", "graph/disambig_tid.int", "graph/phones/word_boundary.int",
        "ivector/final.mat", "ivector/splice.conf", "ivector/global_cmvn.stats",
        "ivector/final.dubm", "ivector/final.ie", "ivector/online_cmvn.conf"
    };
    private static Model shared;

    private OfflineModel() {}

    // 녹음 작업 스레드에서만 호출한다. 여러 번 눌러도 모델은 프로세스당 한 번만 연다.
    static synchronized Model load(Activity activity) throws Exception {
        if (shared != null) return shared;
        File base = activity.getNoBackupFilesDir();
        if (base == null) throw new IOException("Model storage unavailable");
        File live = new File(base, "english-model");
        File stage = new File(base, "english-model.tmp");
        // 서명된 자체 APK에서만 읽는다. APK 내부 압축 여부와 무관하게 크기와 CRC를 검증한다.
        try (ZipFile apk = new ZipFile(activity.getPackageCodePath())) {
            for (String name : REQUIRED) {
                ZipEntry asset = apk.getEntry(PREFIX + name);
                if (asset == null || asset.getSize() <= 0) throw new IOException("Missing asset " + name);
            }
            delete(stage);
            if (!live.isDirectory() || !transfer(apk, live, false)) {
                if (!stage.mkdir()) throw new IOException("Cannot stage model");
                try {
                    if (!transfer(apk, stage, true)) throw new IOException("Incomplete model");
                    delete(live);
                    if (!stage.renameTo(live)) throw new IOException("Cannot install model");
                } finally {
                    delete(stage);
                }
            }
        }
        shared = new Model(live.getAbsolutePath());
        return shared;
    }

    // 기존 폴더에서는 APK와 비교하고 새 폴더에서는 하위 디렉터리까지 복사한다.
    private static boolean transfer(ZipFile apk, File root, boolean install) throws IOException {
        String parent = root.getCanonicalPath() + File.separator;
        byte[] bytes = new byte[65536];
        Enumeration<? extends ZipEntry> entries = apk.entries();
        while (entries.hasMoreElements()) {
            ZipEntry entry = entries.nextElement();
            if (entry.isDirectory() || !entry.getName().startsWith(PREFIX)) continue;
            String name = entry.getName().substring(PREFIX.length());
            File file = new File(root, name);
            if (!file.getCanonicalPath().equals(parent + name)) throw new IOException("Invalid model path");
            if (install) {
                File dir = file.getParentFile();
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Cannot create model directory");
            } else if (!file.isFile() || file.length() != entry.getSize()) {
                return false;
            }
            CRC32 crc = new CRC32();
            try (InputStream in = install ? apk.getInputStream(entry) : new FileInputStream(file);
                 FileOutputStream out = install ? new FileOutputStream(file) : null) {
                int count;
                while ((count = in.read(bytes)) != -1) {
                    crc.update(bytes, 0, count);
                    if (out != null) out.write(bytes, 0, count);
                }
                if (out != null) out.getFD().sync();
            }
            if (crc.getValue() != entry.getCrc() || file.length() != entry.getSize()) return false;
        }
        return true;
    }

    private static void delete(File file) throws IOException {
        if (!file.exists()) return;
        File[] children = file.listFiles();
        if (children != null) for (File child : children) delete(child);
        if (!file.delete()) throw new IOException("Cannot clean model directory");
    }
}
