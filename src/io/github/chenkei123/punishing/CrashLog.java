package io.github.chenkei123.punishing;

import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Log;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** 把启动/运行期崩溃写到「下载/战双二创/战双二创-crash-*.txt」，方便定位 */
class CrashLog {

    static void save(Context ctx, String tag, Throwable t) {
        String text = buildText(tag, t);
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.MediaColumns.DISPLAY_NAME, "战双二创-crash-" + tag + ".txt");
                cv.put(MediaStore.MediaColumns.MIME_TYPE, "text/plain");
                cv.put(MediaStore.MediaColumns.RELATIVE_PATH,
                        Environment.DIRECTORY_DOWNLOADS + "/战双二创");
                Uri uri = ctx.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (uri != null) {
                    try (OutputStream os = ctx.getContentResolver().openOutputStream(uri)) {
                        if (os != null) os.write(text.getBytes(StandardCharsets.UTF_8));
                    }
                    return;
                }
            }
        } catch (Throwable ignored) {}
        try {
            File dir = ctx.getExternalFilesDir(null);
            if (dir != null) {
                if (!dir.exists()) dir.mkdirs();
                File f = new File(dir, "crash-" + tag + ".txt");
                try (FileOutputStream fos = new FileOutputStream(f)) {
                    fos.write(text.getBytes(StandardCharsets.UTF_8));
                }
            }
        } catch (Throwable ignored) {}
    }

    /** 启动步骤日志，写到应用外部私有目录 boot.log */
    static void log(Context ctx, String line) {
        try {
            File dir = ctx.getExternalFilesDir(null);
            if (dir == null) return;
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, "boot.log");
            String stamp = new SimpleDateFormat("HH:mm:ss.SSS", Locale.US).format(new Date());
            try (FileOutputStream fos = new FileOutputStream(f, true)) {
                fos.write((stamp + " " + line + "\n").getBytes(StandardCharsets.UTF_8));
            }
        } catch (Throwable ignored) {}
    }

    private static String buildText(String tag, Throwable t) {
        StringBuilder sb = new StringBuilder();
        sb.append("time: ")
                .append(new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(new Date()))
                .append('\n');
        sb.append("tag: ").append(tag).append('\n');
        sb.append("android: ").append(Build.VERSION.RELEASE)
                .append(" (SDK ").append(Build.VERSION.SDK_INT).append(")\n");
        sb.append("device: ").append(Build.MANUFACTURER).append(' ')
                .append(Build.MODEL).append('\n');
        sb.append("app: ").append(BuildConfigInfo.versionName).append('\n');
        sb.append("stack:\n").append(Log.getStackTraceString(t)).append('\n');
        return sb.toString();
    }

    /** 版本信息（与 build.sh 中保持一致） */
    static final class BuildConfigInfo {
        static final String versionName = "1.19.0";
    }
}
