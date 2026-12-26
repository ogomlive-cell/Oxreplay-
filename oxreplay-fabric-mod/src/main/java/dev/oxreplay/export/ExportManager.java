package dev.oxreplay.export;

import dev.oxreplay.config.OxreplayConfig;

import java.nio.file.Path;
import java.util.concurrent.atomic.AtomicBoolean;

public final class ExportManager {
    private final OxreplayConfig config;
    private final Path runDir;
    private final AtomicBoolean cancelled = new AtomicBoolean(false);
    private volatile int progressPercent = 0;

    public ExportManager(OxreplayConfig config, Path runDir) {
        this.config = config;
        this.runDir = runDir;
    }

    public void requestCancel() { cancelled.set(true); }
    public boolean isCancelled() { return cancelled.get(); }
    public int getProgressPercent() { return progressPercent; }

    public Path resolveOutputPath(String fileName) {
        String safeName = fileName.endsWith(".mp4") ? fileName : fileName + ".mp4";
        return runDir.resolve(config.exportsDir).resolve(safeName);
    }

    public static int[] resolutionDimensions(String res) {
        return switch (res) {
            case "720p" -> new int[]{1280, 720};
            case "1440p" -> new int[]{2560, 1440};
            case "2160p" -> new int[]{3840, 2160};
            default -> new int[]{1920, 1080};
        };
    }
}
