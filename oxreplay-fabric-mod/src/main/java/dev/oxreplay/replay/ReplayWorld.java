package dev.oxreplay.replay;

import java.util.LinkedHashMap;
import java.util.Map;

public final class ReplayWorld {
    private final int maxCachedChunks;
    private final Map<Long, byte[]> chunkCache;

    public ReplayWorld(int maxCacheMb) {
        this.maxCachedChunks = Math.max(64, maxCacheMb * 6);
        this.chunkCache = new LinkedHashMap<>(128, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<Long, byte[]> eldest) {
                return size() > ReplayWorld.this.maxCachedChunks;
            }
        };
    }

    public void putReconstructedChunk(long chunkKey, byte[] data) {
        chunkCache.put(chunkKey, data);
    }

    public byte[] getChunkOrNull(long chunkKey) {
        return chunkCache.get(chunkKey);
    }

    public boolean isUnavailable(long chunkKey) {
        return !chunkCache.containsKey(chunkKey);
    }

    public int getCachedCount() { return chunkCache.size(); }
}
