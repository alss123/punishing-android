package io.github.chenkei123.punishing;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Locale;

public class MainActivity extends Activity {

    private static final int REQ_FILE = 1001;
    private static final int REQ_STORAGE = 1002;
    private static final String SAVE_FOLDER = "战双二创";
    private static final String PAGE_WIDTH = "1280";
    private static final int LOCAL_PORT = 47653;
    private boolean finishingByBack = false;

    private WebView webView;
    private LocalAssetsServer server;
    private ValueCallback<Uri[]> fileCallback;
    private boolean fatalShown = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        CrashLog.log(this, "onCreate begin, sdk=" + Build.VERSION.SDK_INT);
        try {
            initUi();
        } catch (Throwable t) {
            showFatal(t);
        }
    }

    private void initUi() {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN
                | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        if (Build.VERSION.SDK_INT < 29
                && checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE)
                != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{android.Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_STORAGE);
        }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        webView = new WebView(this);
        webView.setBackgroundColor(Color.BLACK);
        webView.setKeepScreenOn(true);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        CrashLog.log(this, "ui ready");

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setAllowContentAccess(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setJavaScriptCanOpenWindowsAutomatically(true);
        ws.setSupportZoom(true);
        ws.setBuiltInZoomControls(true);
        ws.setDisplayZoomControls(false);
        ws.setUseWideViewPort(true);
        ws.setLoadWithOverviewMode(true);
        ws.setTextZoom(100);
        ws.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        webView.addJavascriptInterface(new Bridge(), "NativeBridge");
        webView.setWebViewClient(new AppClient());
        webView.setWebChromeClient(new AppChrome());
        WebView.setWebContentsDebuggingEnabled(true);

        webView.setDownloadListener((url, userAgent, contentDisposition, mimetype, length) -> {
            if (url == null) return;
            if (url.startsWith("blob:")) {
                // blob 下载由 native-bridge.js 拦截后 POST 到本地服务保存
                return;
            }
            if (url.startsWith("http://") || url.startsWith("https://")) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception ignored) {}
            }
        });

        // 资源索引与本地服务放到后台线程，避免启动卡顿
        Thread t = new Thread(() -> {
            try {
                LocalAssetsServer s = new LocalAssetsServer(getAssets(), new SaverImpl());
                final int port = s.start(LOCAL_PORT);
                server = s;
                CrashLog.log(this, "server started port=" + port);
                runOnUiThread(() -> {
                    if (isFinishing() || webView == null) return;
                    CrashLog.log(this, "loading page");
                    webView.loadUrl("http://127.0.0.1:" + port + "/index.html");
                });
            } catch (Throwable e) {
                runOnUiThread(() -> showFatal(e));
            }
        }, "server-start");
        t.setDaemon(true);
        t.start();
    }

    private void showFatal(Throwable t) {
        if (fatalShown || isFinishing()) return;
        fatalShown = true;
        CrashLog.log(this, "FATAL " + t);
        try {
            CrashLog.save(this, "fatal", t);
        } catch (Throwable ignored) {}
        try {
            if (server != null) server.stop();
        } catch (Throwable ignored) {}
        try {
            ScrollView sv = new ScrollView(this);
            sv.setBackgroundColor(0xFF101010);
            TextView tv = new TextView(this);
            tv.setText("启动失败：\n\n" + Log.getStackTraceString(t));
            tv.setTextIsSelectable(true);
            tv.setTextColor(Color.WHITE);
            tv.setTextSize(11);
            tv.setPadding(32, 32, 32, 32);
            sv.addView(tv);
            setContentView(sv);
        } catch (Throwable ignored) {}
    }

    private void flushDraftJs() {
        if (webView == null) return;
        try {
            webView.evaluateJavascript(
                    "(function(){try{if(typeof flushDraft==='function')flushDraft();}catch(e){}})()", null);
        } catch (Throwable ignored) {}
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        if (finishingByBack) {
            super.onBackPressed();
            return;
        }
        finishingByBack = true;
        flushDraftJs();
        if (webView != null) {
            webView.postDelayed(this::finish, 400);
        } else {
            finish();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            flushDraftJs();
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onStop() {
        flushDraftJs();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        if (server != null) server.stop();
        if (webView != null) {
            try {
                webView.stopLoading();
                webView.destroy();
            } catch (Exception ignored) {}
            webView = null;
        }
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            if (fileCallback != null) {
                Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
                fileCallback.onReceiveValue(result);
                fileCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    private void toast(final String msg) {
        runOnUiThread(() -> {
            try { Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show(); } catch (Exception ignored) {}
        });
    }

    /** 导出保存：图片→Pictures/战双二创，视频→Movies/战双二创，其它→Download/战双二创 */
    private class SaverImpl implements LocalAssetsServer.Saver {
        @Override
        public String save(String name, String mime, InputStream body, long length) throws Exception {
            name = sanitize(name);
            String type = normalizeMime(mime, name);
            String folder;
            String label;
            if (type.startsWith("image/")) {
                folder = Environment.DIRECTORY_PICTURES;
                label = "相册/Pictures";
            } else if (type.startsWith("video/")) {
                folder = Environment.DIRECTORY_MOVIES;
                label = "相册/Movies";
            } else {
                folder = Environment.DIRECTORY_DOWNLOADS;
                label = "下载";
            }
            if (Build.VERSION.SDK_INT >= 29) {
                Uri collection;
                if (type.startsWith("image/")) {
                    collection = MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
                } else if (type.startsWith("video/")) {
                    collection = MediaStore.Video.Media.EXTERNAL_CONTENT_URI;
                } else {
                    collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                }
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                cv.put(MediaStore.MediaColumns.MIME_TYPE, type);
                cv.put(MediaStore.MediaColumns.RELATIVE_PATH, folder + "/" + SAVE_FOLDER + "/");
                cv.put(MediaStore.MediaColumns.IS_PENDING, 1);
                Uri uri = getContentResolver().insert(collection, cv);
                if (uri == null) throw new IOException("无法创建媒体文件");
                boolean ok = false;
                try {
                    try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                        if (os == null) throw new IOException("无法打开输出流");
                        copy(body, os);
                    }
                    ContentValues done = new ContentValues();
                    done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    getContentResolver().update(uri, done, null, null);
                    ok = true;
                } finally {
                    if (!ok) {
                        try { getContentResolver().delete(uri, null, null); } catch (Exception ignored) {}
                    }
                }
                return "已保存到 " + label + "/" + SAVE_FOLDER + " / " + name;
            } else {
                if (checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE)
                        != PackageManager.PERMISSION_GRANTED) {
                    throw new IOException("没有存储权限，请在系统设置里授予本应用存储权限");
                }
                File dir = new File(Environment.getExternalStoragePublicDirectory(folder), SAVE_FOLDER);
                if (!dir.exists() && !dir.mkdirs()) throw new IOException("无法创建保存目录");
                File target = uniqueFile(dir, name);
                try (FileOutputStream fos = new FileOutputStream(target)) {
                    copy(body, fos);
                }
                try {
                    MediaScannerConnection.scanFile(MainActivity.this,
                            new String[]{target.getAbsolutePath()}, new String[]{type}, null);
                } catch (Exception ignored) {}
                return "已保存到 " + label + "/" + SAVE_FOLDER + " / " + target.getName();
            }
        }
    }

    /** 去掉 codecs 参数，空类型按扩展名猜，保证相册能识别 */
    private static String normalizeMime(String mime, String name) {
        if (mime != null) {
            int semi = mime.indexOf(';');
            if (semi > 0) mime = mime.substring(0, semi);
            mime = mime.trim().toLowerCase(Locale.ROOT);
        }
        if (mime == null || mime.isEmpty() || "application/octet-stream".equals(mime)) {
            String lower = name == null ? "" : name.toLowerCase(Locale.ROOT);
            if (lower.endsWith(".png")) mime = "image/png";
            else if (lower.endsWith(".gif")) mime = "image/gif";
            else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) mime = "image/jpeg";
            else if (lower.endsWith(".webp")) mime = "image/webp";
            else if (lower.endsWith(".mp4")) mime = "video/mp4";
            else if (lower.endsWith(".webm")) mime = "video/webm";
            else if (lower.endsWith(".zip")) mime = "application/zip";
            else if (lower.endsWith(".json")) mime = "application/json";
            else if (lower.endsWith(".txt")) mime = "text/plain";
            else mime = "application/octet-stream";
        }
        return mime;
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buf = new byte[65536];
        int r;
        while ((r = in.read(buf)) > 0) out.write(buf, 0, r);
        out.flush();
    }

    private static String sanitize(String name) {
        if (name == null) return "download_" + System.currentTimeMillis();
        String s = name.replaceAll("[\\\\/:*?\"<>|\\r\\n]", "_").trim();
        if (s.isEmpty()) s = "download_" + System.currentTimeMillis();
        if (s.length() > 120) {
            int dot = s.lastIndexOf('.');
            if (dot > 0 && s.length() - dot <= 10) {
                s = s.substring(0, 110) + s.substring(dot);
            } else {
                s = s.substring(0, 120);
            }
        }
        return s;
    }

    private static File uniqueFile(File dir, String name) {
        File f = new File(dir, name);
        if (!f.exists()) return f;
        int dot = name.lastIndexOf('.');
        String base = dot > 0 ? name.substring(0, dot) : name;
        String ext = dot > 0 ? name.substring(dot) : "";
        int i = 1;
        while (f.exists() && i < 10000) {
            f = new File(dir, base + " (" + i + ")" + ext);
            i++;
        }
        return f;
    }

    /** 暴露给网页的 JS 接口（public 便于 WebView 反射调用） */
    public class Bridge {
        @JavascriptInterface
        public void toast(String msg) {
            MainActivity.this.toast(msg);
        }

        @JavascriptInterface
        public void saveBase64(final String name, final String mime, final String base64) {
            new Thread(() -> {
                try {
                    byte[] data = Base64.decode(base64, Base64.DEFAULT);
                    String result = new SaverImpl().save(name, mime,
                            new ByteArrayInputStream(data), data.length);
                    MainActivity.this.toast(result);
                } catch (Exception e) {
                    MainActivity.this.toast("保存失败：" + e.getMessage());
                }
            }, "save-b64").start();
        }

        @JavascriptInterface
        public String pageInfo() {
            return "1.18.0|" + PAGE_WIDTH + "|android";
        }
    }

    private class AppClient extends WebViewClient {
        @Override
        public void onPageFinished(WebView view, String url) {
            CrashLog.log(MainActivity.this, "page finished " + url);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null) return false;
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            String host = uri.getHost() == null ? "" : uri.getHost();
            if (("http".equals(scheme) || "https".equals(scheme))
                    && ("127.0.0.1".equals(host) || "localhost".equals(host))) {
                return false;
            }
            if ("http".equals(scheme) || "https".equals(scheme) || "mailto".equals(scheme)) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {}
                return true;
            }
            return false;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request != null && request.isForMainFrame()) {
                CrashLog.log(MainActivity.this, "page error " + error.getErrorCode() + " " + error.getDescription());
                try {
                    view.loadData("<html><head><meta charset='utf-8'></head><body style='background:#111;color:#ddd;font-family:sans-serif;padding:24px'>页面加载失败："
                            + error.getErrorCode() + " " + error.getDescription()
                            + "</body></html>", "text/html", "UTF-8");
                } catch (Exception ignored) {}
            }
        }
    }

    private class AppChrome extends WebChromeClient {
        @Override
        public boolean onJsAlert(WebView view, String url, String message, final JsResult result) {
            if (isFinishing()) { result.cancel(); return true; }
            new AlertDialog.Builder(MainActivity.this)
                    .setTitle("提示")
                    .setMessage(message)
                    .setPositiveButton("确定", (d, w) -> result.confirm())
                    .setOnCancelListener(d -> result.cancel())
                    .show();
            return true;
        }

        @Override
        public boolean onJsConfirm(WebView view, String url, String message, final JsResult result) {
            if (isFinishing()) { result.cancel(); return true; }
            new AlertDialog.Builder(MainActivity.this)
                    .setTitle("确认")
                    .setMessage(message)
                    .setPositiveButton("确定", (d, w) -> result.confirm())
                    .setNegativeButton("取消", (d, w) -> result.cancel())
                    .setOnCancelListener(d -> result.cancel())
                    .show();
            return true;
        }

        @Override
        public boolean onJsPrompt(WebView view, String url, String message, String defaultValue,
                                  final JsPromptResult result) {
            if (isFinishing()) { result.cancel(); return true; }
            final EditText input = new EditText(MainActivity.this);
            input.setText(defaultValue == null ? "" : defaultValue);
            input.setSelection(input.getText().length());
            new AlertDialog.Builder(MainActivity.this)
                    .setTitle(message)
                    .setView(input)
                    .setPositiveButton("确定", (d, w) -> result.confirm(input.getText().toString()))
                    .setNegativeButton("取消", (d, w) -> result.cancel())
                    .setOnCancelListener(d -> result.cancel())
                    .show();
            return true;
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                         FileChooserParams params) {
            if (fileCallback != null) {
                try { fileCallback.onReceiveValue(null); } catch (Exception ignored) {}
            }
            fileCallback = callback;
            try {
                Intent intent = params.createIntent();
                startActivityForResult(intent, REQ_FILE);
            } catch (Exception e) {
                fileCallback = null;
                try { callback.onReceiveValue(null); } catch (Exception ignored) {}
                toast("无法打开文件选择器：" + e.getMessage());
            }
            return true;
        }

        @Override
        public boolean onConsoleMessage(ConsoleMessage cm) {
            return true;
        }
    }
}
