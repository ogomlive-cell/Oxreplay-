package dev.oxreplay.config;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Persistent JSON configuration tuned for both desktop PC and PojavLauncher (Android).
 */
public final class OxreplayConfig {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();

    public int formatVersion = 1;
    public int sendDistance = 32;
    public int loadDistance = 2;
    public int replayRenderDistance = 12;
    public int recordingTargetFps = 20;
    public int exportFps = 60;
    public String exportResolution = "720p";
    public String exportCodec = "h264";
    public String exportQuality = "high";
    public boolean autoBitrate = true;
    public int bitrateMbps = 18;
    public boolean lowRamMode = true;
    public int ringBufferMb = 16;
    public int asyncWriterThreads = 1;
    public boolean storeIncrementalDeltas = true;
    public boolean captureHudLayers = true;
    public boolean captureCursor = false;
    public boolean shadersEnabledInReplay = false;
    public boolean shadersEnabledInExport = false;
    public String ffmpegPath = "ffmpeg";
    public String recordingsDir = "oxreplay/recordings";
    public String exportsDir = "oxreplay/exports";

    public void applyPojavDefaults() {
        this.lowRamMode = true;
        this.loadDistance = Math.min(this.loadDistance, 4);
        this.ringBufferMb = Math.min(this.ringBufferMb, 16);
        this.asyncWriterThreads = 1;
        this.clampDistances();
    }

    public void clampDistances() {
        this.sendDistance = Math.max(2, Math.min(32, this.sendDistance));
        this.loadDistance = Math.max(2, Math.min(32, this.loadDistance));
        this.replayRenderDistance = Math.max(2, Math.min(32, this.replayRenderDistance));
    }

    public static OxreplayConfig load(Path path) {
        try {
            if (Files.exists(path)) {
                OxreplayConfig loaded = GSON.fromJson(Files.readString(path), OxreplayConfig.class);
                if (loaded != null) {
                    loaded.clampDistances();
                    return loaded;
                }
            }
        } catch (IOException ignored) {
        }
        OxreplayConfig defaults = new OxreplayConfig();
        defaults.save(path);
        return defaults;
    }

    public void save(Path path) {
        clampDistances();
        try {
            Path parent = path.getParent();
            if (parent != null) Files.createDirectories(parent);
            Files.writeString(path, GSON.toJson(this));
        } catch (IOException ignored) {
        }
    }
}
