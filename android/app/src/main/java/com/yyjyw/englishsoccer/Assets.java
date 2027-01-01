package kr.starlight.english.eleven;

import android.content.res.AssetManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * https://appassets.androidplatform.net/ 로 오는 요청에 앱 안의 assets/web 파일로 답한다.
 * file:// 주소에서는 ES 모듈과 저장 기능이 제대로 안 되므로 이 방식을 쓴다. 그 밖의 주소는 모두 막는다.
 */
final class Assets {
    static final String HOST = "appassets.androidplatform.net";
    private static final Map<String, String> TYPES = new HashMap<>();

    static {
        String[] t = {
            "html", "text/html", "js", "text/javascript", "mjs", "text/javascript", "css", "text/css",
            "json", "application/json", "svg", "image/svg+xml", "txt", "text/plain", "md", "text/plain",
            "webp", "image/webp", "png", "image/png", "jpg", "image/jpeg",
            "mp3", "audio/mpeg", "ogg", "audio/ogg", "m4a", "audio/mp4", "wav", "audio/wav",
            "woff2", "font/woff2", "wasm", "application/wasm", "glb", "model/gltf-binary",
        };
        for (int i = 0; i < t.length; i += 2) TYPES.put(t[i], t[i + 1]);
    }

    private final AssetManager am;

    Assets(AssetManager am) {
        this.am = am;
    }

    WebResourceResponse answer(WebResourceRequest r) {
        String scheme = r.getUrl().getScheme();
        if ("data".equals(scheme) || "blob".equals(scheme)) return null;
        String path = r.getUrl().getPath();
        if (!"https".equals(scheme) || !HOST.equals(r.getUrl().getHost()) || path == null || path.contains("..")) {
            return empty(403, "Forbidden");
        }
        if (path.endsWith("/")) path += "index.html";
        String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT);
        String type = TYPES.get(ext);
        if (type == null) type = "application/octet-stream";
        String charset = type.startsWith("text/") || ext.equals("json") || ext.equals("svg") ? "utf-8" : null;
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-cache");
        h.put("X-Content-Type-Options", "nosniff");
        try {
            InputStream in = am.open("web" + path, AssetManager.ACCESS_STREAMING);
            String range = null;
            for (Map.Entry<String, String> e : r.getRequestHeaders().entrySet()) {
                if ("range".equalsIgnoreCase(e.getKey())) range = e.getValue();
            }
            // 소리 파일을 중간부터 달라고 할 때
            if (range != null && range.matches("bytes=\\d{1,9}-\\d{0,9}")) {
                byte[] all = readAll(in);
                String[] p = range.substring(6).split("-", 2);
                int from = Integer.parseInt(p[0]);
                int to = p[1].isEmpty() ? all.length - 1 : Math.min(Integer.parseInt(p[1]), all.length - 1);
                if (from > to) {
                    h.put("Content-Range", "bytes */" + all.length);
                    return new WebResourceResponse(type, charset, 416, "Range Not Satisfiable", h,
                            new ByteArrayInputStream(new byte[0]));
                }
                h.put("Accept-Ranges", "bytes");
                h.put("Content-Range", "bytes " + from + "-" + to + "/" + all.length);
                h.put("Content-Length", String.valueOf(to - from + 1));
                return new WebResourceResponse(type, charset, 206, "Partial Content", h,
                        new ByteArrayInputStream(all, from, to - from + 1));
            }
            return new WebResourceResponse(type, charset, 200, "OK", h, in);
        } catch (IOException e) {
            return empty(404, "Not Found");
        }
    }

    private static WebResourceResponse empty(int code, String why) {
        return new WebResourceResponse("text/plain", "utf-8", code, why, new HashMap<>(),
                new ByteArrayInputStream(new byte[0]));
    }

    private static byte[] readAll(InputStream in) throws IOException {
        try (InputStream i = in) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[65536];
            for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
            return o.toByteArray();
        }
    }
}
