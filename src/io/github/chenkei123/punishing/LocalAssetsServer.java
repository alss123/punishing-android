package io.github.chenkei123.punishing;

import android.content.res.AssetManager;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.util.Iterator;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 极简本地 HTTP 服务：从 assets/www 提供站点文件，并接收 POST /__save 保存导出文件。
 */
class LocalAssetsServer {

    interface Saver {
        String save(String name, String mime, InputStream body, long length) throws Exception;
    }

    private static final String ROOT = "www";
    private static final Map<String, String> MIME = new HashMap<>();

    static {
        MIME.put("html", "text/html; charset=utf-8");
        MIME.put("htm", "text/html; charset=utf-8");
        MIME.put("js", "application/javascript; charset=utf-8");
        MIME.put("mjs", "application/javascript; charset=utf-8");
        MIME.put("css", "text/css; charset=utf-8");
        MIME.put("json", "application/json; charset=utf-8");
        MIME.put("txt", "text/plain; charset=utf-8");
        MIME.put("png", "image/png");
        MIME.put("jpg", "image/jpeg");
        MIME.put("jpeg", "image/jpeg");
        MIME.put("webp", "image/webp");
        MIME.put("gif", "image/gif");
        MIME.put("svg", "image/svg+xml");
        MIME.put("ico", "image/x-icon");
        MIME.put("mp3", "audio/mpeg");
        MIME.put("wav", "audio/wav");
        MIME.put("ogg", "audio/ogg");
        MIME.put("mp4", "video/mp4");
        MIME.put("webm", "video/webm");
        MIME.put("woff", "font/woff");
        MIME.put("woff2", "font/woff2");
        MIME.put("ttf", "font/ttf");
        MIME.put("otf", "font/otf");
        MIME.put("wasm", "application/wasm");
    }

    private final AssetManager assets;
    private final Saver saver;
    private final Map<String, Long> sizes = new ConcurrentHashMap<>();
    private ServerSocket socket;
    private volatile boolean running;
    private int port = -1;

    LocalAssetsServer(AssetManager assets, Saver saver) {
        this.assets = assets;
        this.saver = saver;
    }

    int start() throws IOException {
        return start(0);
    }

    /** 优先绑定 preferredPort（固定端口=固定 origin，IndexedDB/localStorage 才能跨启动保留） */
    int start(int preferredPort) throws IOException {
        index(ROOT);
        ServerSocket ss = null;
        if (preferredPort > 0) {
            try {
                ServerSocket cand = new ServerSocket();
                cand.setReuseAddress(true);
                cand.bind(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), preferredPort), 16);
                ss = cand;
            } catch (IOException e) {
                ss = null;
            }
        }
        if (ss == null) {
            ss = new ServerSocket();
            ss.setReuseAddress(true);
            ss.bind(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), 0), 16);
        }
        socket = ss;
        port = socket.getLocalPort();
        running = true;
        Thread t = new Thread(this::acceptLoop, "assets-http");
        t.setDaemon(true);
        t.start();
        return port;
    }

    void stop() {
        running = false;
        try { if (socket != null) socket.close(); } catch (IOException ignored) {}
    }

    private void index(String dir) {
        if (loadSizesIndex()) return;
        walkIndex(dir);
    }

    /** 构建时生成的 _sizes.json 索引，避免启动时遍历/读取全部资源 */
    private boolean loadSizesIndex() {
        try (InputStream is = assets.open(ROOT + "/_sizes.json")) {
            java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int r;
            while ((r = is.read(buf)) > 0) bos.write(buf, 0, r);
            JSONObject root = new JSONObject(new String(bos.toByteArray(), "UTF-8"));
            Iterator<String> it = root.keys();
            while (it.hasNext()) {
                String k = it.next();
                sizes.put("/" + k, root.getLong(k));
            }
            return !sizes.isEmpty();
        } catch (Throwable t) {
            sizes.clear();
            return false;
        }
    }

    private void walkIndex(String dir) {
        try {
            String[] list = assets.list(dir);
            if (list == null) return;
            for (String name : list) {
                String rel = dir + "/" + name;
                String[] sub;
                try { sub = assets.list(rel); } catch (IOException e) { sub = null; }
                if (sub != null && sub.length > 0) {
                    index(rel);
                    continue;
                }
                try (InputStream is = assets.open(rel)) {
                    long n = 0;
                    byte[] buf = new byte[8192];
                    int r;
                    while ((r = is.read(buf)) > 0) n += r;
                    sizes.put("/" + rel.substring(ROOT.length() + 1), n);
                } catch (IOException ignored) {
                    // 空目录或无法读取的资源
                }
            }
        } catch (IOException ignored) {}
    }

    private void acceptLoop() {
        while (running) {
            try {
                Socket s = socket.accept();
                Thread h = new Thread(() -> handle(s), "assets-http-conn");
                h.setDaemon(true);
                h.start();
            } catch (IOException e) {
                if (running) {
                    // 继续接受连接
                }
            }
        }
    }

    private void handle(Socket sock) {
        try (Socket s = sock) {
            s.setSoTimeout(30000);
            InputStream in = new BufferedInputStream(s.getInputStream(), 65536);
            OutputStream out = new BufferedOutputStream(s.getOutputStream(), 65536);

            String requestLine = readLine(in);
            if (requestLine == null || requestLine.isEmpty()) return;
            String[] parts = requestLine.split(" ");
            if (parts.length < 2) return;
            String method = parts[0];
            String target = parts[1];

            Map<String, String> headers = new HashMap<>();
            String line;
            while ((line = readLine(in)) != null && !line.isEmpty()) {
                int i = line.indexOf(':');
                if (i > 0) {
                    headers.put(line.substring(0, i).trim().toLowerCase(Locale.ROOT), line.substring(i + 1).trim());
                }
            }

            String path = target;
            String query = "";
            int q = path.indexOf('?');
            if (q >= 0) {
                query = path.substring(q + 1);
                path = path.substring(0, q);
            }
            try {
                path = URLDecoder.decode(path, "UTF-8");
            } catch (Exception ignored) {}

            if ("POST".equals(method) && "/__save".equals(path)) {
                handleSave(in, out, headers, query);
                return;
            }
            if (!"GET".equals(method) && !"HEAD".equals(method)) {
                respond(out, 405, "text/plain; charset=utf-8", "Method Not Allowed".getBytes("UTF-8"), 0, -1);
                return;
            }
            if (!path.startsWith("/") || path.contains("..") || path.contains("\0")) {
                respond(out, 403, "text/plain; charset=utf-8", "Forbidden".getBytes("UTF-8"), 0, -1);
                return;
            }
            if (path.endsWith("/")) path = path + "index.html";

            Long size = sizes.get(path);
            if (size == null) {
                Long alt = sizes.get(path + "/index.html");
                if (alt != null) { path = path + "/index.html"; size = alt; }
            }
            if (size == null) {
                byte[] body = ("404 Not Found: " + path).getBytes("UTF-8");
                respond(out, 404, "text/plain; charset=utf-8", body, 0, -1);
                return;
            }

            String mime = mimeOf(path);
            long total = size;
            long start = 0;
            long end = total - 1;
            int status = 200;
            String range = headers.get("range");
            if (range != null && range.startsWith("bytes=") && total > 0) {
                String[] rp = range.substring(6).split("-", -1);
                try {
                    if (rp[0].isEmpty()) {
                        long suffix = Long.parseLong(rp[1]);
                        start = Math.max(0, total - suffix);
                    } else {
                        start = Long.parseLong(rp[0]);
                        if (rp.length > 1 && !rp[1].isEmpty()) end = Math.min(total - 1, Long.parseLong(rp[1]));
                    }
                    if (start > end || start < 0 || start >= total) {
                        String cr = "bytes */" + total;
                        String head = "HTTP/1.1 416 Range Not Satisfiable\r\nContent-Range: " + cr + "\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
                        out.write(head.getBytes("UTF-8"));
                        out.flush();
                        return;
                    }
                    status = 206;
                } catch (NumberFormatException e) {
                    start = 0; end = total - 1; status = 200;
                }
            }

            long length = end - start + 1;
            StringBuilder sb = new StringBuilder();
            sb.append("HTTP/1.1 ").append(status).append(status == 206 ? " Partial Content" : " OK").append("\r\n");
            sb.append("Content-Type: ").append(mime).append("\r\n");
            sb.append("Content-Length: ").append(length).append("\r\n");
            sb.append("Accept-Ranges: bytes\r\n");
            sb.append("Cache-Control: no-cache, no-store, must-revalidate\r\n");
            sb.append("Connection: close\r\n");
            if (status == 206) {
                sb.append("Content-Range: bytes ").append(start).append('-').append(end).append('/').append(total).append("\r\n");
            }
            sb.append("\r\n");
            out.write(sb.toString().getBytes("UTF-8"));

            if (!"HEAD".equals(method)) {
                String rel = ROOT + path;
                try (InputStream is = assets.open(rel)) {
                    long skip = start;
                    while (skip > 0) {
                        long sk = is.skip(skip);
                        if (sk <= 0) { if (is.read() < 0) break; sk = 1; }
                        skip -= sk;
                    }
                    byte[] buf = new byte[65536];
                    long remain = length;
                    while (remain > 0) {
                        int r = is.read(buf, 0, (int) Math.min(buf.length, remain));
                        if (r < 0) break;
                        out.write(buf, 0, r);
                        remain -= r;
                    }
                }
            }
            out.flush();
        } catch (IOException ignored) {
            // 连接被对端关闭等情况
        }
    }

    private void handleSave(InputStream in, OutputStream out, Map<String, String> headers, String query) throws IOException {
        String name = "download_" + System.currentTimeMillis();
        String mime = "application/octet-stream";
        Map<String, String> params = parseQuery(query);
        if (params.containsKey("name")) name = params.get("name");
        if (params.containsKey("mime") && params.get("mime") != null && !params.get("mime").isEmpty()) mime = params.get("mime");

        String result;
        try {
            InputStream body;
            long length = -1;
            String cl = headers.get("content-length");
            String te = headers.get("transfer-encoding");
            if (te != null && te.toLowerCase(Locale.ROOT).contains("chunked")) {
                body = new ChunkedInputStream(in);
            } else {
                if (cl != null) {
                    try { length = Long.parseLong(cl); } catch (NumberFormatException ignored) {}
                }
                body = new LimitedInputStream(in, length);
            }
            result = saver.save(name, mime, body, length);
        } catch (Exception e) {
            result = "保存失败：" + e.getMessage();
        }
        byte[] body = result.getBytes("UTF-8");
        respond(out, 200, "text/plain; charset=utf-8", body, 0, -1);
    }

    private static Map<String, String> parseQuery(String query) {
        Map<String, String> m = new HashMap<>();
        if (query == null || query.isEmpty()) return m;
        for (String kv : query.split("&")) {
            int i = kv.indexOf('=');
            try {
                if (i > 0) m.put(URLDecoder.decode(kv.substring(0, i), "UTF-8"), URLDecoder.decode(kv.substring(i + 1), "UTF-8"));
            } catch (Exception ignored) {}
        }
        return m;
    }

    private static String mimeOf(String path) {
        int i = path.lastIndexOf('.');
        if (i >= 0) {
            String ext = path.substring(i + 1).toLowerCase(Locale.ROOT);
            String m = MIME.get(ext);
            if (m != null) return m;
        }
        return "application/octet-stream";
    }

    private static void respond(OutputStream out, int status, String mime, byte[] body, int off, int declaredLength) throws IOException {
        int length = declaredLength >= 0 ? declaredLength : (body == null ? 0 : body.length - off);
        String text = "HTTP/1.1 " + status + " " + reason(status) + "\r\n" +
                "Content-Type: " + mime + "\r\n" +
                "Content-Length: " + length + "\r\n" +
                "Cache-Control: no-cache, no-store, must-revalidate\r\n" +
                "Connection: close\r\n\r\n";
        out.write(text.getBytes("UTF-8"));
        if (body != null && length > 0) out.write(body, off, length);
        out.flush();
    }

    private static String reason(int status) {
        switch (status) {
            case 200: return "OK";
            case 206: return "Partial Content";
            case 403: return "Forbidden";
            case 404: return "Not Found";
            case 405: return "Method Not Allowed";
            case 416: return "Range Not Satisfiable";
            default: return "OK";
        }
    }

    private static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        int c;
        int count = 0;
        while ((c = in.read()) != -1) {
            if (c == '\n') break;
            if (c != '\r') bos.write(c);
            if (++count > 16384) break;
        }
        if (c == -1 && bos.size() == 0) return null;
        return new String(bos.toByteArray(), "UTF-8");
    }

    /** 读取固定长度（length < 0 时读取到流结束）。 */
    static class LimitedInputStream extends InputStream {
        private final InputStream in;
        private long remaining;
        LimitedInputStream(InputStream in, long length) { this.in = in; this.remaining = length; }
        @Override public int read() throws IOException {
            if (remaining == 0) return -1;
            int b = in.read();
            if (b >= 0 && remaining > 0) remaining--;
            return b;
        }
        @Override public int read(byte[] b, int off, int len) throws IOException {
            if (remaining == 0) return -1;
            int want = remaining < 0 ? len : (int) Math.min(len, remaining);
            int r = in.read(b, off, want);
            if (r > 0 && remaining > 0) remaining -= r;
            return r;
        }
    }

    /** 简易 chunked 解码输入流。 */
    static class ChunkedInputStream extends InputStream {
        private final InputStream in;
        private long chunkRemain = 0;
        private boolean done = false;
        ChunkedInputStream(InputStream in) { this.in = in; }
        private void nextChunk() throws IOException {
            if (done) return;
            if (chunkRemain == 0) {
                String line = readLine(in);
                if (line == null) { done = true; return; }
                int semi = line.indexOf(';');
                if (semi >= 0) line = line.substring(0, semi);
                try { chunkRemain = Long.parseLong(line.trim(), 16); } catch (NumberFormatException e) { done = true; return; }
                if (chunkRemain == 0) {
                    // 读取末尾的 CRLF 和 trailer
                    while (true) {
                        String t = readLine(in);
                        if (t == null || t.isEmpty()) break;
                    }
                    done = true;
                }
            }
        }
        @Override public int read() throws IOException {
            if (done) return -1;
            if (chunkRemain == 0) nextChunk();
            if (done || chunkRemain <= 0) return -1;
            int b = in.read();
            if (b < 0) { done = true; return -1; }
            chunkRemain--;
            if (chunkRemain == 0) readLine(in);
            return b;
        }
        @Override public int read(byte[] b, int off, int len) throws IOException {
            if (done) return -1;
            if (chunkRemain == 0) nextChunk();
            if (done || chunkRemain <= 0) return -1;
            int want = (int) Math.min(len, chunkRemain);
            int r = in.read(b, off, want);
            if (r < 0) { done = true; return -1; }
            chunkRemain -= r;
            if (chunkRemain == 0) readLine(in);
            return r;
        }
    }
}
