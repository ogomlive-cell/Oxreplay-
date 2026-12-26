package dev.oxreplay.recording;

import dev.oxreplay.config.OxreplayConfig;
import net.minecraft.util.math.ChunkPos;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Far Recording capture tracker.
 * Stores genuinely received chunks within Send Distance without fabricating missing chunks.
 */
public final class ChunkCaptureManager {
    public enum ChunkStatus { LOADED, CAPTURED, PREVIOUSLY_CAPTURED, UNAVAILABLE }

    private final OxreplayConfig config;
    private final ChunkSnapshotStorage storage;
    private final Set<Long> capturedKeys = ConcurrentHashMap.newKeySet();
    private final Set<Long> previouslyCapturedKeys = ConcurrentHashMap.newKeySet();
    private volatile int centerChunkX = 0;
    private volatile int centerChunkZ = 0;
    private volatile int observedServerMaxDist = 0;

    public ChunkCaptureManager(OxreplayConfig config, ChunkSnapshotStorage storage) {
        this.config = config;
        this.storage = storage;
    }

    public void updatePlayerChunk(int cx, int cz) {
        this.centerChunkX = cx;
        this.centerChunkZ = cz;
    }

    public void onChunkPacketReceived(int cx, int cz, byte[] rawSectionData, double timeSec) {
        int dist = Math.max(Math.abs(cx - centerChunkX), Math.abs(cz - centerChunkZ));
        observedServerMaxDist = Math.max(observedServerMaxDist, dist);
        if (dist > config.sendDistance) return;

        long key = ChunkPos.toLong(cx, cz);
        capturedKeys.add(key);
        storage.enqueueChunkSnapshot(timeSec, cx, cz, rawSectionData);
    }

    public void onBlockDeltaReceived(int cx, int cz, byte[] deltaPayload, double timeSec) {
        long key = ChunkPos.toLong(cx, cz);
        if (!capturedKeys.contains(key)) return;
        storage.enqueueChunkDelta(timeSec, cx, cz, deltaPayload);
    }

    public void onClientChunkUnloaded(int cx, int cz) {
        long key = ChunkPos.toLong(cx, cz);
        if (capturedKeys.remove(key)) {
            previouslyCapturedKeys.add(key);
        }
    }

    public ChunkStatus getStatus(int cx, int cz) {
        long key = ChunkPos.toLong(cx, cz);
        int dist = Math.max(Math.abs(cx - centerChunkX), Math.abs(cz - centerChunkZ));
        if (capturedKeys.contains(key)) {
            return dist <= config.loadDistance ? ChunkStatus.LOADED : ChunkStatus.CAPTURED;
        }
        return previouslyCapturedKeys.contains(key) ? ChunkStatus.PREVIOUSLY_CAPTURED : ChunkStatus.UNAVAILABLE;
    }

    public int getCapturedChunkCount() { return capturedKeys.size(); }
    public int getPreviouslyCapturedCount() { return previouslyCapturedKeys.size(); }
    public int getObservedServerMaxDistance() { return observedServerMaxDist; }
}
