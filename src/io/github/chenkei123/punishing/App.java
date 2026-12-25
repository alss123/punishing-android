package io.github.chenkei123.punishing;

import android.app.Application;

public class App extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        final Thread.UncaughtExceptionHandler def = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, error) -> {
            try {
                CrashLog.save(App.this, "uncaught", error);
            } catch (Throwable ignored) {}
            if (def != null) def.uncaughtException(thread, error);
        });
    }
}
