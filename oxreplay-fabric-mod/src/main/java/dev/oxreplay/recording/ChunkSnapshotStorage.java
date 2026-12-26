package dev.oxreplay.recording;

import dev.oxreplay.OxreplayMod;
import dev.oxreplay.config.OxreplayConfig;

import java.io.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import java.util.zip.GZIPOutputStream;

/**
 * Bounded async binary .oxr writer tuned for low-RAM devices (PojavLauncher).
 */
public final class ChunkSnapshotStorage {
    public static final int MAGIC_HEADER = 0x4F585231; // OXR1
    public static final byte TYPE_CHUNK_SNAPSHOT = 0x01;
    public static final byte TYPE_CHUNK_DELTA = 0x02;
    public static final byte TYPE_WORLD_STATE = 0x03;
    public static final byte TYPE_ENTITY_BATCH = 0x04;
    public static final byte TYPE_END_MARKER = 0x7F;

    private record Frame(byte type, double timeSec, int cx, int cz, byte[] payload) {}

    private final ArrayBlockingQueue<Frame> queue;
    private final AtomicLong bytesWritten = new AtomicLong(0);
    private volatile boolean running = false;
    private Thread writerThread;
    private DataOutputStream out;

    public ChunkSnapshotStorage(OxreplayConfig config) {
        int capacity = Math.max(128, Math.min(2048, config.ringBufferMb * 16));
        this.queue = new ArrayBlockingQueue<>(capacity);
    }

    public synchronized void openSession(Path target, int sendDist, int loadDist) {
        try {
            Path parent = target.getParent();
            if (parent != null) Files.createDirectories(parent);
            out = new DataOutputStream(new BufferedOutputStream(Files.newOutputStream(target), 32 * 1024));
            out.writeInt(MAGIC_HEADER);
            out.writeShort(1);
            out.writeShort(sendDist);
            out.writeShort(loadDist);
            out.flush();
            bytesWritten.set(10);
            running = true;
            writerThread = new Thread(this::drainLoop, "oxreplay-disk-writer");
            writerThread.setDaemon(true);
            writerThread.start();
        } catch (IOException e) {
            OxreplayMod.LOGGER.error("Failed to open Oxreplay session {}", target, e);
        }
    }

    public void enqueueChunkSnapshot(double t, int cx, int cz, byte[] raw) {
        if (!running) return;
        queue.offer(new Frame(TYPE_CHUNK_SNAPSHOT, t, cx, cz, compress(raw)));
    }

    public void enqueueChunkDelta(double t, int cx, int cz, byte[] raw) {
        if (!running) return;
        queue.offer(new Frame(TYPE_CHUNK_DELTA, t, cx, cz, compress(raw)));
    }

    public void enqueueWorldState(double t, byte[] encoded) {
        if (!running) return;
        queue.offer(new Frame(TYPE_WORLD_STATE, t, 0, 0, encoded));
    }

    public void enqueueEntities(double t, byte[] encoded) {
        if (!running) return;
        queue.offer(new Frame(TYPE_ENTITY_BATCH, t, 0, 0, encoded));
    }

    private void drainLoop() {
        while (running || !queue.isEmpty()) {
            try {
                Frame frame = queue.poll(50, TimeUnit.MILLISECONDS);
                if (frame == null || out == null) continue;
                out.writeByte(frame.type);
                out.writeDouble(frame.timeSec);
                out.writeInt(frame.cx);
                out.writeInt(frame.cz);
                out.writeInt(frame.payload.length);
                out.write(frame.payload);
                bytesWritten.addAndGet(21L + frame.payload.length);
            } catch (Exception e) {
                OxreplayMod.LOGGER.warn("Oxreplay writer skipped frame: {}", e.getMessage());
            }
        }
    }

    public synchronized void closeSessionCleanly() {
        running = false;
        try {
            if (writerThread != null) writerThread.join(2500);
            if (out != null) {
                out.writeByte(TYPE_END_MARKER);
                out.flush();
                out.close();
                out = null;
            }
        } catch (Exception ignored) {
        }
    }

    private static byte[] compress(byte[] input) {
        if (input == null || input.length == 0) return new byte[0];
        try (ByteArrayOutputStream bos = new ByteArrayOutputStream(input.length / 2 + 24);
             GZIPOutputStream gz = new GZIPOutputStream(bos)) {
            gz.write(input);
            gz.finish();
            return bos.toByteArray();
        } catch (IOException e) {
            return input;
        }
    }

    public long getBytesWritten() { return bytesWritten.get(); }
}
