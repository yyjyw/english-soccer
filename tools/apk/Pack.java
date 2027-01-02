import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.*;
import java.nio.file.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.*;
import java.util.stream.*;
import java.util.zip.*;

/** aapt2 가 만든 틀에 dex 와 게임 파일을 넣고, 4바이트 줄 맞춤을 한 뒤 서명하고 확인한다. tools/build-apk.sh 가 부른다. */
public class Pack {
    static final Set<String> PACKED = Set.of("webp", "png", "jpg", "mp3", "ogg", "m4a", "woff2", "ktx2", "arsc");
    static final long TIME = new GregorianCalendar(2020, 0, 1).getTimeInMillis(); // 같은 내용이면 같은 파일

    static CountingOut count;

    static class CountingOut extends FilterOutputStream {
        long n;
        CountingOut(OutputStream o) { super(o); }
        @Override public void write(int b) throws IOException { out.write(b); n++; }
        @Override public void write(byte[] b, int o, int l) throws IOException { out.write(b, o, l); n += l; }
    }

    static void add(ZipOutputStream z, String name, byte[] d) throws IOException {
        ZipEntry e = new ZipEntry(name);
        e.setTime(TIME);
        String ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        if (PACKED.contains(ext)) {
            CRC32 c = new CRC32();
            c.update(d);
            e.setMethod(ZipEntry.STORED);
            e.setSize(d.length);
            e.setCompressedSize(d.length);
            e.setCrc(c.getValue());
            z.flush();
            // 자료가 4의 배수 자리에서 시작하도록 빈칸(0xd935, 안드로이드 줄 맞춤 표시)을 채운다
            int nm = name.getBytes("UTF-8").length;
            int pad = (int) ((4 - (count.n + 30 + nm + 6) % 4) % 4);
            byte[] x = new byte[6 + pad];
            x[0] = 0x35; x[1] = (byte) 0xd9; x[2] = (byte) (2 + pad); x[4] = 4;
            e.setExtra(x);
        }
        z.putNextEntry(e);
        z.write(d);
        z.closeEntry();
    }

    public static void main(String[] a) throws Exception {
        Path base = Path.of(a[0]), dex = Path.of(a[1]), web = Path.of(a[2]), out = Path.of(a[3]);
        Path key = Path.of(a[4]), pass = Path.of(a[5]);
        Path raw = out.resolveSibling("unsigned.apk");
        count = new CountingOut(new BufferedOutputStream(Files.newOutputStream(raw)));
        try (ZipFile zf = new ZipFile(base.toFile()); ZipOutputStream z = new ZipOutputStream(count)) {
            z.setLevel(9);
            for (ZipEntry e : Collections.list(zf.entries())) add(z, e.getName(), zf.getInputStream(e).readAllBytes());
            add(z, "classes.dex", Files.readAllBytes(dex));
            Path extra = Path.of(a[6]);
            try (Stream<Path> files = Files.walk(extra)) {
                for (Path f : files.filter(Files::isRegularFile).sorted().collect(Collectors.toList()))
                    add(z, extra.relativize(f).toString().replace(File.separatorChar, '/'), Files.readAllBytes(f));
            }
            List<Path> fs;
            try (Stream<Path> s = Files.walk(web)) { fs = s.filter(Files::isRegularFile).sorted().collect(Collectors.toList()); }
            for (Path f : fs) add(z, "assets/web/" + web.relativize(f).toString().replace('\\', '/'), Files.readAllBytes(f));
        }

        char[] pw = Files.readString(pass).trim().toCharArray();
        KeyStore ks = KeyStore.getInstance("PKCS12");
        try (InputStream in = Files.newInputStream(key)) { ks.load(in, pw); }
        X509Certificate cert = (X509Certificate) ks.getCertificate("soccer");
        ApkSigner.SignerConfig who = new ApkSigner.SignerConfig.Builder(
                "SOCCER", (PrivateKey) ks.getKey("soccer", pw), List.of(cert)).build();
        // 최소 안드로이드 7(API 24)이라 v2 서명이면 된다
        new ApkSigner.Builder(List.of(who)).setInputApk(raw.toFile()).setOutputApk(out.toFile())
                .setMinSdkVersion(24).setV1SigningEnabled(false).setV2SigningEnabled(true).build().sign();
        Files.delete(raw);

        ApkVerifier.Result r = new ApkVerifier.Builder(out.toFile()).setMinCheckedPlatformVersion(24).build().verify();
        r.getErrors().forEach(x -> System.err.println("서명 문제: " + x));
        if (!r.isVerified() || !r.isVerifiedUsingV2Scheme()) throw new IllegalStateException("서명 검증 실패");
        checkAlign(out);
        byte[] fp = MessageDigest.getInstance("SHA-256").digest(cert.getEncoded());
        System.out.println("서명 검증 통과(v2), 줄 맞춤 통과. 인증서 SHA-256 " + HexFormat.of().formatHex(fp));
    }

    /** 압축하지 않은 파일이 4의 배수 자리에 있는지 완성된 APK 를 직접 읽어 확인한다. */
    static void checkAlign(Path apk) throws IOException {
        java.nio.ByteBuffer b = java.nio.ByteBuffer.wrap(Files.readAllBytes(apk)).order(java.nio.ByteOrder.LITTLE_ENDIAN);
        int end = b.capacity() - 22;
        while (b.getInt(end) != 0x06054b50) end--;
        int n = b.getShort(end + 10) & 0xffff, p = b.getInt(end + 16);
        for (int i = 0; i < n; i++) {
            int nm = b.getShort(p + 28) & 0xffff, ex = b.getShort(p + 30) & 0xffff, cm = b.getShort(p + 32) & 0xffff;
            int lo = b.getInt(p + 42), data = lo + 30 + (b.getShort(lo + 26) & 0xffff) + (b.getShort(lo + 28) & 0xffff);
            String name = new String(b.array(), p + 46, nm, "UTF-8");
            boolean stored = b.getShort(p + 10) == 0;
            if (stored && data % 4 != 0) throw new IllegalStateException("줄 맞춤 안 됨: " + name);
            if (name.equals("resources.arsc") && !stored) throw new IllegalStateException("resources.arsc 가 압축됨");
            p += 46 + nm + ex + cm;
        }
    }
}
