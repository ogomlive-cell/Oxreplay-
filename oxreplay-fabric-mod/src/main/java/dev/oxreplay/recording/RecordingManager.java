package dev.oxreplay.recording;

import dev.oxreplay.OxreplayMod;
import dev.oxreplay.config.OxreplayConfig;
import net.minecraft.client.MinecraftClient;

import java.nio.file.Path;
import java.time.Instant;

/**
 * Coordinates Start / Pause / Resume / Stop lifecycle with minimal main-thread overhead.
 */
public final class RecordingManager {
    public enum Status { IDLE, RECORDING, PAUSED }

    private final OxreplayConfig config;
    private final Path runDir;
    private final ChunkSnapshotStorage storage;
    private final ChunkCaptureManager chunkCapture;
    private final WorldStateRecorder worldState;
    private final EntityRecorder entityRecorder;

    private volatile Status status = Status.IDLE;
    private long startNanos = 0L;
    private long pausedAccumNanos = 0L;
    private long pauseStartNanos = 0L;
    private long lastSampleNanos = 0L;

    public RecordingManager(OxreplayConfig config, Path runDir) {
        this.config = config;
        this.runDir = runDir;
        this.storage = new ChunkSnapshotStorage(config);
        this.chunkCapture = new ChunkCaptureManager(config, storage);
        this.worldState = new WorldStateRecorder(storage);
        this.entityRecorder = new EntityRecorder(storage);
    }

    public synchronized void startRecording(MinecraftClient client, String sessionName) {
        if (status != Status.IDLE) return;
        Path dir = runDir.resolve(config.recordingsDir);
        String file = sessionName.replaceAll("[^a-zA-Z0-9_-]", "_") + "_" + Instant.now().getEpochSecond() + ".oxr";
        storage.openSession(dir.resolve(file), config.sendDistance, config.loadDistance);

        if (client != null && client.options != null) {
            client.options.getViewDistance().setValue(Math.max(2, Math.min(32, config.loadDistance)));
        }

        startNanos = System.nanoTime();
        pausedAccumNanos = 0L;
        lastSampleNanos = 0L;
        status = Status.RECORDING;
        OxreplayMod.LOGGER.info("Oxreplay recording started: {} (Send {}ch, Load {}ch)", file, config.sendDistance, config.loadDistance);
    }

    public synchronized void pauseRecording() {
        if (status == Status.RECORDING) {
            pauseStartNanos = System.nanoTime();
            status = Status.PAUSED;
        }
    }

    public synchronized void resumeRecording() {
        if (status == Status.PAUSED) {
            pausedAccumNanos += System.nanoTime() - pauseStartNanos;
            status = Status.RECORDING;
        }
    }

    public synchronized void stopRecording() {
        if (status == Status.IDLE) return;
        status = Status.IDLE;
        storage.closeSessionCleanly();
        OxreplayMod.LOGGER.info("Oxreplay recording stopped; captured {} unique chunks", chunkCapture.getCapturedChunkCount());
    }

    public void onClientTick(MinecraftClient client) {
        if (status != Status.RECORDING || client.world == null || client.player == null) return;
        long now = System.nanoTime();
        long minIntervalNanos = 1_000_000_000L / Math.max(5, config.recordingTargetFps);
        if (now - lastSampleNanos < minIntervalNanos) return;

        lastSampleNanos = now;
        double tSec = (now - startNanos - pausedAccumNanos) / 1_000_000_000.0;
        chunkCapture.updatePlayerChunk(client.player.getChunkPos().x, client.player.getChunkPos().z);
        worldState.captureTick(tSec, client.world, client.player);
        entityRecorder.captureVisibleEntities(tSec, client.world, client.player, config.sendDistance);
    }

    public Status getStatus() { return status; }
    public ChunkCaptureManager getChunkCapture() { return chunkCapture; }
    public ChunkSnapshotStorage getStorage() { return storage; }
}
