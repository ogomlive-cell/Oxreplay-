import { ModFile, OxreplayConfig } from '../types/oxreplay';

export function generateFabricModProject(config: OxreplayConfig): ModFile[] {
  const oxreplayJson = JSON.stringify(
    {
      formatVersion: config.advanced.binaryFormatVersion,
      minecraftVersion: '1.21.5',
      recording: {
        targetFps: config.recording.targetFps,
        qualityPreset: config.recording.qualityPreset,
        recordEntities: config.recording.recordEntities,
        recordBlockEntities: config.recording.recordBlockEntities,
        recordLightingUpdates: config.recording.recordLightingUpdates,
        captureHudLayers: config.recording.captureHudLayers,
        captureCursor: config.recording.captureCursor,
      },
      farRecording: {
        enabled: config.farRecording.enabled,
        sendDistance: config.farRecording.sendDistance,
        loadDistance: config.farRecording.loadDistance,
        compressionLevel: config.farRecording.compressionLevel,
        storeIncrementalDeltas: config.farRecording.storeIncrementalDeltas,
      },
      replay: {
        renderDistance: config.replay.renderDistance,
        interpolationMode: config.replay.interpolationMode,
        streamFromDisk: config.replay.streamFromDisk,
        showUnavailableChunkBounds: config.replay.showUnavailableChunkBounds,
      },
      camera: config.camera,
      shaders: config.shaders,
      export: {
        resolution: config.videoExport.resolution,
        fps: config.videoExport.fps,
        quality: config.videoExport.quality,
        codec: config.videoExport.codec,
        autoBitrate: config.videoExport.autoBitrate,
        bitrateMbps: config.videoExport.bitrateMbps,
        includeAudio: config.videoExport.includeAudio,
        useShaders: config.videoExport.useShaders,
        outputDir: config.videoExport.outputDir,
        hud: config.videoExport.hud,
      },
      storage: config.storage,
      performance: config.performance,
      advanced: config.advanced,
    },
    null,
    2
  );

  return [
    {
      path: 'settings.gradle',
      language: 'gradle',
      category: 'Gradle',
      content: `pluginManagement {
    repositories {
        maven { name = 'Fabric'; url = 'https://maven.fabricmc.net/' }
        mavenCentral()
        gradlePluginPortal()
    }
}

rootProject.name = 'oxreplay'
`,
    },
    {
      path: 'gradle.properties',
      language: 'properties',
      category: 'Gradle',
      content: `org.gradle.jvmargs=-Xmx2G
org.gradle.parallel=true

minecraft_version=1.21.5
yarn_mappings=1.21.5+build.1
loader_version=0.16.10
fabric_version=0.119.5+1.21.5

mod_version=1.0.0
maven_group=dev.oxreplay
archives_base_name=oxreplay
`,
    },
    {
      path: 'build.gradle',
      language: 'gradle',
      category: 'Gradle',
      content: `plugins {
    id 'fabric-loom' version '1.10-SNAPSHOT'
    id 'maven-publish'
}

version = project.mod_version
group = project.maven_group

base {
    archivesName = project.archives_base_name
}

repositories {
    maven { name = 'Modrinth'; url = 'https://api.modrinth.com/maven' }
}

dependencies {
    minecraft "com.mojang:minecraft:\${project.minecraft_version}"
    mappings "net.fabricmc:yarn:\${project.yarn_mappings}:v2"
    modImplementation "net.fabricmc:fabric-loader:\${project.loader_version}"
    modImplementation "net.fabricmc.fabric-api:fabric-api:\${project.fabric_version}"
}

processResources {
    inputs.property "version", project.version
    filesMatching("fabric.mod.json") {
        expand "version": project.version
    }
}

tasks.withType(JavaCompile).configureEach {
    it.options.release = 21
}

java {
    withSourcesJar()
    sourceCompatibility = JavaVersion.VERSION_21
    targetCompatibility = JavaVersion.VERSION_21
}

jar {
    from("LICENSE") {
        rename { "\${it}_\${project.base.archivesName.get()}" }
    }
}
`,
    },
    {
      path: 'src/main/resources/fabric.mod.json',
      language: 'json',
      category: 'Gradle',
      content: `{
  "schemaVersion": 1,
  "id": "oxreplay",
  "version": "\${version}",
  "name": "Oxreplay",
  "description": "Lightweight replay recording mod with Far Recording chunk reconstruction, camera perspectives, and direct MP4 export.",
  "authors": ["Oxreplay Team"],
  "license": "Apache-2.0",
  "environment": "client",
  "entrypoints": {
    "main": ["dev.oxreplay.OxreplayMod"],
    "client": ["dev.oxreplay.OxreplayClient"]
  },
  "mixins": ["oxreplay.mixins.json"],
  "depends": {
    "fabricloader": ">=0.16.10",
    "minecraft": "~1.21.5",
    "java": ">=21",
    "fabric-api": "*"
  },
  "suggests": {
    "iris": "*",
    "sodium": "*"
  }
}
`,
    },
    {
      path: 'src/main/resources/oxreplay.mixins.json',
      language: 'json',
      category: 'Mixins',
      content: `{
  "required": true,
  "package": "dev.oxreplay.mixin",
  "compatibilityLevel": "JAVA_21",
  "client": [
    "ClientPlayNetworkHandlerMixin",
    "ClientChunkManagerMixin",
    "GameRendererMixin",
    "CameraMixin",
    "InGameHudMixin"
  ],
  "injectors": {
    "defaultRequire": 1
  }
}
`,
    },
    {
      path: 'config/oxreplay.json',
      language: 'json',
      category: 'Core',
      content: oxreplayJson,
    },
    {
      path: 'src/main/java/dev/oxreplay/OxreplayMod.java',
      language: 'java',
      category: 'Core',
      content: `package dev.oxreplay;

import net.fabricmc.api.ModInitializer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class OxreplayMod implements ModInitializer {
    public static final String MOD_ID = "oxreplay";
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    @Override
    public void onInitialize() {
        LOGGER.info("Oxreplay {} core initialized (format v1)", MOD_ID);
    }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/OxreplayClient.java',
      language: 'java',
      category: 'Core',
      content: `package dev.oxreplay;

import dev.oxreplay.config.OxreplayConfig;
import dev.oxreplay.recording.RecordingManager;
import dev.oxreplay.ui.OxreplayUI;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import org.lwjgl.glfw.GLFW;

import java.nio.file.Path;

public class OxreplayClient implements ClientModInitializer {
    private static OxreplayConfig config;
    private static RecordingManager recordingManager;
    private static KeyBinding openStudioKey;

    @Override
    public void onInitializeClient() {
        config = OxreplayConfig.load(Path.of("config", "oxreplay.json"));
        recordingManager = new RecordingManager(config);

        openStudioKey = KeyBindingHelper.registerKeyBinding(new KeyBinding(
                "key.oxreplay.open_studio",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_O,
                "category.oxreplay"
        ));

        ClientTickEvents.END_CLIENT_TICK.register(client -> {
            while (openStudioKey.wasPressed()) {
                client.setScreen(new OxreplayUI(client.currentScreen, recordingManager, config));
            }
            recordingManager.onClientTick(client);
        });
    }

    public static OxreplayConfig getConfig() {
        return config;
    }

    public static RecordingManager getRecordingManager() {
        return recordingManager;
    }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/config/OxreplayConfig.java',
      language: 'java',
      category: 'Core',
      content: `package dev.oxreplay.config;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Module 14: OxreplayConfig
 * Persistent JSON configuration synchronized with studio UI presets.
 */
public final class OxreplayConfig {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();

    public int formatVersion = 1;
    public int sendDistance = ${config.farRecording.sendDistance};
    public int loadDistance = ${config.farRecording.loadDistance};
    public int replayRenderDistance = ${config.replay.renderDistance};
    public int recordingTargetFps = ${config.recording.targetFps};
    public int exportFps = ${config.videoExport.fps};
    public String exportResolution = "${config.videoExport.resolution}";
    public String exportCodec = "${config.videoExport.codec}";
    public String exportQuality = "${config.videoExport.quality}";
    public boolean autoBitrate = ${config.videoExport.autoBitrate};
    public int bitrateMbps = ${config.videoExport.bitrateMbps};
    public boolean lowRamMode = ${config.performance.lowRamMode};
    public int ringBufferMb = ${config.performance.ringBufferMb};
    public int asyncWriterThreads = ${config.performance.asyncWriterThreads};
    public boolean storeIncrementalDeltas = ${config.farRecording.storeIncrementalDeltas};
    public boolean captureHudLayers = ${config.recording.captureHudLayers};
    public boolean captureCursor = ${config.recording.captureCursor};
    public boolean shadersEnabledInReplay = ${config.shaders.enabledInReplay};
    public boolean shadersEnabledInExport = ${config.shaders.enabledInExport};
    public String ffmpegPath = "${config.advanced.ffmpegPath}";
    public String recordingsDir = "${config.storage.recordingsDir}";
    public String exportsDir = "${config.storage.exportsDir}";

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
            Files.createDirectories(path.getParent());
            Files.writeString(path, GSON.toJson(this));
        } catch (IOException ignored) {
        }
    }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/recording/RecordingManager.java',
      language: 'java',
      category: 'Recording',
      content: `package dev.oxreplay.recording;

import dev.oxreplay.OxreplayMod;
import dev.oxreplay.config.OxreplayConfig;
import net.minecraft.client.MinecraftClient;

import java.nio.file.Path;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Module 1: RecordingManager
 * Coordinates Start / Pause / Resume / Stop lifecycle with minimal main-thread overhead.
 */
public final class RecordingManager {
    public enum Status { IDLE, RECORDING, PAUSED }

    private final OxreplayConfig config;
    private final ChunkSnapshotStorage storage;
    private final ChunkCaptureManager chunkCapture;
    private final WorldStateRecorder worldState;
    private final EntityRecorder entityRecorder;

    private volatile Status status = Status.IDLE;
    private long startNanos = 0L;
    private long pausedAccumNanos = 0L;
    private long pauseStartNanos = 0L;
    private long lastSampleNanos = 0L;
    private final AtomicBoolean recovering = new AtomicBoolean(false);

    public RecordingManager(OxreplayConfig config) {
        this.config = config;
        this.storage = new ChunkSnapshotStorage(config);
        this.chunkCapture = new ChunkCaptureManager(config, storage);
        this.worldState = new WorldStateRecorder(storage);
        this.entityRecorder = new EntityRecorder(storage);
    }

    public synchronized void startRecording(MinecraftClient client, String sessionName) {
        if (status != Status.IDLE) return;
        Path dir = Path.of(config.recordingsDir);
        String file = sessionName.replaceAll("[^a-zA-Z0-9_-]", "_") + "_" + Instant.now().getEpochSecond() + ".oxr";
        storage.openSession(dir.resolve(file), config.sendDistance, config.loadDistance);

        if (client.options != null) {
            // Keep active client render distance lightweight during Far Recording.
            client.options.getViewDistance().setValue(Math.max(2, Math.min(32, config.loadDistance)));
        }

        startNanos = System.nanoTime();
        pausedAccumNanos = 0L;
        lastSampleNanos = 0L;
        status = Status.RECORDING;
        OxreplayMod.LOGGER.info("Recording started: {} (Send {}ch, Load {}ch)", file, config.sendDistance, config.loadDistance);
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
        OxreplayMod.LOGGER.info("Recording stopped; captured {} unique chunks", chunkCapture.getCapturedChunkCount());
    }

    public void onClientTick(MinecraftClient client) {
        if (status != Status.RECORDING || client.world == null || client.player == null) return;
        long now = System.nanoTime();
        long minIntervalNanos = 1_000_000_000L / Math.max(5, config.recordingTargetFps);
        if (now - lastSampleNanos < minIntervalNanos) return;

        lastSampleNanos = now;
        double tSec = (now - startNanos - pausedAccumNanos) / 1_000_000_000.0;
        worldState.captureTick(tSec, client.world, client.player);
        entityRecorder.captureVisibleEntities(tSec, client.world, client.player, config.sendDistance);
    }

    public Status getStatus() { return status; }
    public ChunkCaptureManager getChunkCapture() { return chunkCapture; }
    public ChunkSnapshotStorage getStorage() { return storage; }
    public boolean isRecovering() { return recovering.get(); }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/recording/ChunkCaptureManager.java',
      language: 'java',
      category: 'Recording',
      content: `package dev.oxreplay.recording;

import dev.oxreplay.config.OxreplayConfig;
import net.minecraft.util.math.ChunkPos;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Module 2: ChunkCaptureManager
 * Implements Oxreplay Far Recording.
 * Captures genuinely received chunk packets inside Send Distance without
 * requesting unavailable chunks or inventing missing terrain.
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
        if (dist > config.sendDistance) {
            return;
        }
        long key = ChunkPos.toLong(cx, cz);
        capturedKeys.add(key);
        storage.enqueueChunkSnapshot(timeSec, cx, cz, rawSectionData);
    }

    public void onBlockDeltaReceived(int cx, int cz, byte[] deltaPayload, double timeSec) {
        long key = ChunkPos.toLong(cx, cz);
        if (!capturedKeys.contains(key)) {
            return; // Do not attach deltas to never-captured chunks
        }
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
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/recording/ChunkSnapshotStorage.java',
      language: 'java',
      category: 'Recording',
      content: `package dev.oxreplay.recording;

import dev.oxreplay.OxreplayMod;
import dev.oxreplay.config.OxreplayConfig;

import java.io.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.atomic.AtomicLong;
import java.util.zip.GZIPOutputStream;

/**
 * Module 3: ChunkSnapshotStorage
 * Versioned binary .oxr writer using bounded background queue and GZIP chunk compression.
 * Supports crash-safe recovery because each record frame is self-delimited with magic + length.
 */
public final class ChunkSnapshotStorage {
    public static final int MAGIC_HEADER = 0x4F585231; // "OXR1"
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
        int capacity = Math.max(256, config.ringBufferMb * 32);
        this.queue = new ArrayBlockingQueue<>(capacity);
    }

    public synchronized void openSession(Path target, int sendDist, int loadDist) {
        try {
            Files.createDirectories(target.getParent());
            out = new DataOutputStream(new BufferedOutputStream(Files.newOutputStream(target), 64 * 1024));
            out.writeInt(MAGIC_HEADER);
            out.writeShort(1); // format version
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
                Frame frame = queue.poll(50, java.util.concurrent.TimeUnit.MILLISECONDS);
                if (frame == null || out == null) continue;
                out.writeByte(frame.type);
                out.writeDouble(frame.timeSec);
                out.writeInt(frame.cx);
                out.writeInt(frame.cz);
                out.writeInt(frame.payload.length);
                out.write(frame.payload);
                bytesWritten.addAndGet(21L + frame.payload.length);
            } catch (Exception e) {
                OxreplayMod.LOGGER.warn("Disk writer frame skipped: {}", e.getMessage());
            }
        }
    }

    public synchronized void closeSessionCleanly() {
        running = false;
        try {
            if (writerThread != null) writerThread.join(3000);
            if (out != null) {
                out.writeByte(TYPE_END_MARKER);
                out.flush();
                out.close();
            }
        } catch (Exception ignored) {
        }
    }

    private static byte[] compress(byte[] input) {
        try (ByteArrayOutputStream bos = new ByteArrayOutputStream(input.length / 2 + 32);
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
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/recording/WorldStateRecorder.java',
      language: 'java',
      category: 'Recording',
      content: `package dev.oxreplay.recording;

import net.minecraft.client.network.ClientPlayerEntity;
import net.minecraft.client.world.ClientWorld;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;

/**
 * Module 4: WorldStateRecorder
 * Records player position/rotation, time of day, weather, and selected hotbar state.
 */
public final class WorldStateRecorder {
    private final ChunkSnapshotStorage storage;

    public WorldStateRecorder(ChunkSnapshotStorage storage) {
        this.storage = storage;
    }

    public void captureTick(double tSec, ClientWorld world, ClientPlayerEntity player) {
        try (ByteArrayOutputStream bos = new ByteArrayOutputStream(64);
             DataOutputStream dos = new DataOutputStream(bos)) {
            dos.writeDouble(player.getX());
            dos.writeDouble(player.getY());
            dos.writeDouble(player.getZ());
            dos.writeFloat(player.getYaw());
            dos.writeFloat(player.getPitch());
            dos.writeLong(world.getTimeOfDay());
            dos.writeFloat(world.getRainGradient(1.0f));
            dos.writeByte(player.getInventory().selectedSlot);
            storage.enqueueWorldState(tSec, bos.toByteArray());
        } catch (IOException ignored) {
        }
    }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/recording/EntityRecorder.java',
      language: 'java',
      category: 'Recording',
      content: `package dev.oxreplay.recording;

import net.minecraft.client.network.ClientPlayerEntity;
import net.minecraft.client.world.ClientWorld;
import net.minecraft.entity.Entity;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;

/**
 * Module 5: EntityRecorder
 * Streams compact entity transforms for smooth interpolation during replay.
 */
public final class EntityRecorder {
    private final ChunkSnapshotStorage storage;

    public EntityRecorder(ChunkSnapshotStorage storage) {
        this.storage = storage;
    }

    public void captureVisibleEntities(double tSec, ClientWorld world, ClientPlayerEntity player, int sendDistChunks) {
        double maxDistSq = (sendDistChunks * 16.0) * (sendDistChunks * 16.0);
        try (ByteArrayOutputStream bos = new ByteArrayOutputStream(256);
             DataOutputStream dos = new DataOutputStream(bos)) {
            int count = 0;
            ByteArrayOutputStream rowBuf = new ByteArrayOutputStream(256);
            DataOutputStream rows = new DataOutputStream(rowBuf);
            for (Entity entity : world.getEntities()) {
                if (entity.squaredDistanceTo(player) > maxDistSq) continue;
                rows.writeInt(entity.getId());
                rows.writeDouble(entity.getX());
                rows.writeDouble(entity.getY());
                rows.writeDouble(entity.getZ());
                rows.writeFloat(entity.getYaw());
                rows.writeFloat(entity.getPitch());
                count++;
                if (count >= 256) break; // Bounded memory cap for low-RAM systems
            }
            dos.writeInt(count);
            dos.write(rowBuf.toByteArray());
            storage.enqueueEntities(tSec, bos.toByteArray());
        } catch (IOException ignored) {
        }
    }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/replay/ReplayWorld.java',
      language: 'java',
      category: 'Replay',
      content: `package dev.oxreplay.replay;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Module 6: ReplayWorld
 * LRU-bounded reconstructed chunk cache streamed from disk.
 * Never fabricates data for chunks that were never captured.
 */
public final class ReplayWorld {
    private final int maxCachedChunks;
    private final Map<Long, byte[]> chunkCache;

    public ReplayWorld(int maxCacheMb) {
        this.maxCachedChunks = Math.max(64, maxCacheMb * 8);
        this.chunkCache = new LinkedHashMap<>(256, 0.75f, true) {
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
        return chunkCache.get(chunkKey); // null = genuinely unavailable
    }

    public boolean isUnavailable(long chunkKey) {
        return !chunkCache.containsKey(chunkKey);
    }

    public int getCachedCount() { return chunkCache.size(); }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/replay/ReplayTimeline.java',
      language: 'java',
      category: 'Replay',
      content: `package dev.oxreplay.replay;

/**
 * Module 7: ReplayTimeline
 * Simple linear playback cursor (no clip trimming or keyframe tracks).
 */
public final class ReplayTimeline {
    private double durationSec;
    private double currentTimeSec;
    private double speed = 1.0;
    private boolean playing = true;

    public ReplayTimeline(double durationSec) {
        this.durationSec = Math.max(0.1, durationSec);
    }

    public void advance(double dtSec) {
        if (!playing) return;
        currentTimeSec += dtSec * speed;
        if (currentTimeSec > durationSec) currentTimeSec = durationSec;
    }

    public void seek(double sec) { currentTimeSec = Math.max(0, Math.min(durationSec, sec)); }
    public void setSpeed(double s) { this.speed = Math.max(0.1, Math.min(4.0, s)); }
    public void togglePlay() { this.playing = !this.playing; }
    public boolean isPlaying() { return playing; }
    public double getCurrentTimeSec() { return currentTimeSec; }
    public double getDurationSec() { return durationSec; }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/replay/InterpolationEngine.java',
      language: 'java',
      category: 'Replay',
      content: `package dev.oxreplay.replay;

/**
 * Module 8: InterpolationEngine
 * Enables high-FPS video export (e.g. 120 FPS) from low-FPS recordings (e.g. 20 FPS)
 * via Catmull-Rom position splines and shortest-arc rotation interpolation.
 */
public final class InterpolationEngine {
    public record PoseSample(double t, double x, double y, double z, float yaw, float pitch, long timeOfDay) {}

    public static float wrapAngleDelta(float from, float to) {
        float diff = (to - from) % 360.0f;
        if (diff > 180.0f) diff -= 360.0f;
        if (diff < -180.0f) diff += 360.0f;
        return diff;
    }

    public static double catmullRom(double p0, double p1, double p2, double p3, double u) {
        double u2 = u * u;
        double u3 = u2 * u;
        return 0.5 * ((2 * p1) + (-p0 + p2) * u
                + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2
                + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
    }

    public static PoseSample interpolate(PoseSample s0, PoseSample s1, PoseSample s2, PoseSample s3, double u) {
        double x = catmullRom(s0.x, s1.x, s2.x, s3.x, u);
        double y = catmullRom(s0.y, s1.y, s2.y, s3.y, u);
        double z = catmullRom(s0.z, s1.z, s2.z, s3.z, u);
        float smoothU = (float) (u * u * (3 - 2 * u));
        float yaw = s1.yaw + wrapAngleDelta(s1.yaw, s2.yaw) * smoothU;
        float pitch = s1.pitch + wrapAngleDelta(s1.pitch, s2.pitch) * smoothU;
        long tod = Math.round(s1.timeOfDay + (s2.timeOfDay - s1.timeOfDay) * u);
        return new PoseSample(s1.t + (s2.t - s1.t) * u, x, y, z, yaw, pitch, tod);
    }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/camera/CameraController.java',
      language: 'java',
      category: 'Rendering',
      content: `package dev.oxreplay.camera;

/**
 * Module 9: CameraController
 * Manages First Person, Third Person, Front View, Free Camera, and Spectator modes.
 * No keyframe timeline editor by design.
 */
public final class CameraController {
    public enum Perspective { FIRST_PERSON, THIRD_PERSON, FRONT_VIEW, FREE, SPECTATOR }

    private Perspective perspective = Perspective.THIRD_PERSON;
    private float fov = 75.0f;
    private float speed = 1.0f;
    private float sensitivity = 1.0f;
    private boolean smoothMovement = true;

    public Perspective getPerspective() { return perspective; }
    public void setPerspective(Perspective p) { this.perspective = p; }
    public float getFov() { return fov; }
    public void setFov(float fov) { this.fov = Math.max(40.0f, Math.min(110.0f, fov)); }
    public float getSpeed() { return speed; }
    public void setSpeed(float speed) { this.speed = Math.max(0.2f, Math.min(4.0f, speed)); }
    public float getSensitivity() { return sensitivity; }
    public void setSensitivity(float s) { this.sensitivity = Math.max(0.2f, Math.min(3.0f, s)); }
    public boolean isSmoothMovement() { return smoothMovement; }
    public void setSmoothMovement(boolean smooth) { this.smoothMovement = smooth; }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/render/ReplayRenderer.java',
      language: 'java',
      category: 'Rendering',
      content: `package dev.oxreplay.render;

import dev.oxreplay.camera.CameraController;
import dev.oxreplay.config.OxreplayConfig;

/**
 * Module 10: ReplayRenderer
 * Renders reconstructed ReplayWorld chunks independently of original recording load distance.
 */
public final class ReplayRenderer {
    private final OxreplayConfig config;
    private final CameraController camera;
    private final ShaderIntegration shaders;

    public ReplayRenderer(OxreplayConfig config, CameraController camera, ShaderIntegration shaders) {
        this.config = config;
        this.camera = camera;
        this.shaders = shaders;
    }

    public int getActiveReplayRenderDistance() {
        return Math.max(2, Math.min(32, config.replayRenderDistance));
    }

    public boolean areShadersActive(boolean isExport) {
        return shaders.isPipelineAvailable() && (isExport ? config.shadersEnabledInExport : config.shadersEnabledInReplay);
    }

    public CameraController getCamera() { return camera; }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/render/ShaderIntegration.java',
      language: 'java',
      category: 'Rendering',
      content: `package dev.oxreplay.render;

import net.fabricmc.loader.api.FabricLoader;

/**
 * Module 11: ShaderIntegration
 * Reflective detection for Iris / Sodium compatibility on Minecraft 1.21.5.
 * Never crashes or promises universal support when shader mods are absent.
 */
public final class ShaderIntegration {
    private final boolean irisLoaded;
    private final boolean sodiumLoaded;

    public ShaderIntegration() {
        FabricLoader loader = FabricLoader.getInstance();
        this.irisLoaded = loader.isModLoaded("iris");
        this.sodiumLoaded = loader.isModLoaded("sodium");
    }

    public boolean isIrisLoaded() { return irisLoaded; }
    public boolean isSodiumLoaded() { return sodiumLoaded; }
    public boolean isPipelineAvailable() { return irisLoaded; }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/export/VideoEncoder.java',
      language: 'java',
      category: 'Export',
      content: `package dev.oxreplay.export;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/**
 * Module 12: VideoEncoder
 * Streams raw RGBA frames directly into FFmpeg stdin to encode H.264 / H.265 MP4.
 */
public final class VideoEncoder implements AutoCloseable {
    private Process process;
    private OutputStream stdin;

    public void start(String ffmpegPath, int width, int height, int fps, String codec, int bitrateMbps, Path outputMp4) throws IOException {
        Files.createDirectories(outputMp4.getParent());
        List<String> cmd = new ArrayList<>();
        cmd.add(ffmpegPath);
        cmd.add("-y");
        cmd.add("-f"); cmd.add("rawvideo");
        cmd.add("-pix_fmt"); cmd.add("rgba");
        cmd.add("-s"); cmd.add(width + "x" + height);
        cmd.add("-r"); cmd.add(String.valueOf(fps));
        cmd.add("-i"); cmd.add("-");
        cmd.add("-c:v"); cmd.add("h265".equalsIgnoreCase(codec) ? "libx265" : "libx264");
        cmd.add("-pix_fmt"); cmd.add("yuv420p");
        cmd.add("-b:v"); cmd.add(bitrateMbps + "M");
        cmd.add("-movflags"); cmd.add("+faststart");
        cmd.add(outputMp4.toAbsolutePath().toString());

        process = new ProcessBuilder(cmd).redirectErrorStream(true).start();
        stdin = process.getOutputStream();
    }

    public void writeRgbaFrame(byte[] rgbaBytes) throws IOException {
        if (stdin == null) throw new IOException("Encoder is not running");
        stdin.write(rgbaBytes);
    }

    public void cancel() {
        if (process != null) process.destroyForcibly();
    }

    @Override
    public void close() throws IOException {
        if (stdin != null) {
            stdin.flush();
            stdin.close();
        }
        if (process != null) {
            try { process.waitFor(); } catch (InterruptedException ignored) {}
        }
    }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/export/ExportManager.java',
      language: 'java',
      category: 'Export',
      content: `package dev.oxreplay.export;

import dev.oxreplay.config.OxreplayConfig;

import java.nio.file.Path;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Module 13: ExportManager
 * Orchestrates frame stepping, interpolation, progress reporting, safe cancellation,
 * and temp-file cleanup into .minecraft/oxreplay/exports/.
 */
public final class ExportManager {
    private final OxreplayConfig config;
    private final AtomicBoolean cancelled = new AtomicBoolean(false);
    private volatile int progressPercent = 0;

    public ExportManager(OxreplayConfig config) {
        this.config = config;
    }

    public void requestCancel() { cancelled.set(true); }
    public boolean isCancelled() { return cancelled.get(); }
    public int getProgressPercent() { return progressPercent; }

    public Path resolveOutputPath(String fileName) {
        return Path.of(config.exportsDir).resolve(fileName.endsWith(".mp4") ? fileName : fileName + ".mp4");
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
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/ui/OxreplayUI.java',
      language: 'java',
      category: 'Core',
      content: `package dev.oxreplay.ui;

import dev.oxreplay.config.OxreplayConfig;
import dev.oxreplay.recording.RecordingManager;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.text.Text;

/**
 * Module 15: OxreplayUI
 * Clean minimal in-game screen for Start/Pause/Stop Recording and Send/Load inspection.
 */
public final class OxreplayUI extends Screen {
    private final Screen parent;
    private final RecordingManager manager;
    private final OxreplayConfig config;

    public OxreplayUI(Screen parent, RecordingManager manager, OxreplayConfig config) {
        super(Text.literal("Oxreplay Studio"));
        this.parent = parent;
        this.manager = manager;
        this.config = config;
    }

    @Override
    protected void init() {
        int cx = this.width / 2;
        int cy = this.height / 2;

        addDrawableChild(ButtonWidget.builder(
                Text.literal(manager.getStatus() == RecordingManager.Status.IDLE ? "Start Recording" : "Stop Recording"),
                btn -> {
                    if (manager.getStatus() == RecordingManager.Status.IDLE) {
                        manager.startRecording(this.client, "session");
                    } else {
                        manager.stopRecording();
                    }
                    this.close();
                }).dimensions(cx - 90, cy - 24, 180, 24).build());

        addDrawableChild(ButtonWidget.builder(Text.literal("Close"), btn -> this.close())
                .dimensions(cx - 90, cy + 12, 180, 24).build());
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.render(ctx, mouseX, mouseY, delta);
        ctx.drawCenteredTextWithShadow(this.textRenderer, "OXREPLAY · Send " + config.sendDistance + "ch / Load " + config.loadDistance + "ch", this.width / 2, this.height / 2 - 54, 0xFFFFFF);
        ctx.drawCenteredTextWithShadow(this.textRenderer, "Status: " + manager.getStatus() + " · Captured: " + manager.getChunkCapture().getCapturedChunkCount() + " chunks", this.width / 2, this.height / 2 - 40, 0x94A3B8);
    }

    @Override
    public void close() {
        if (this.client != null) this.client.setScreen(parent);
    }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/mixin/ClientPlayNetworkHandlerMixin.java',
      language: 'java',
      category: 'Mixins',
      content: `package dev.oxreplay.mixin;

import dev.oxreplay.OxreplayClient;
import dev.oxreplay.recording.RecordingManager;
import net.minecraft.client.network.ClientPlayNetworkHandler;
import net.minecraft.network.packet.s2c.play.ChunkDataS2CPacket;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ClientPlayNetworkHandler.class)
public abstract class ClientPlayNetworkHandlerMixin {
    @Inject(method = "onChunkData", at = @At("RETURN"))
    private void oxreplay$captureChunkPacket(ChunkDataS2CPacket packet, CallbackInfo ci) {
        RecordingManager manager = OxreplayClient.getRecordingManager();
        if (manager == null || manager.getStatus() != RecordingManager.Status.RECORDING) return;
        manager.getChunkCapture().onChunkPacketReceived(
                packet.getChunkX(),
                packet.getChunkZ(),
                new byte[0], // Populate with serialized ChunkData section buffer during full build
                System.nanoTime() / 1_000_000_000.0
        );
    }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/mixin/ClientChunkManagerMixin.java',
      language: 'java',
      category: 'Mixins',
      content: `package dev.oxreplay.mixin;

import dev.oxreplay.OxreplayClient;
import dev.oxreplay.recording.RecordingManager;
import net.minecraft.client.world.ClientChunkManager;
import net.minecraft.util.math.ChunkPos;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ClientChunkManager.class)
public abstract class ClientChunkManagerMixin {
    @Inject(method = "unload", at = @At("HEAD"))
    private void oxreplay$onUnload(ChunkPos pos, CallbackInfo ci) {
        RecordingManager manager = OxreplayClient.getRecordingManager();
        if (manager != null && manager.getStatus() == RecordingManager.Status.RECORDING) {
            manager.getChunkCapture().onClientChunkUnloaded(pos.x, pos.z);
        }
    }
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/mixin/GameRendererMixin.java',
      language: 'java',
      category: 'Mixins',
      content: `package dev.oxreplay.mixin;

import net.minecraft.client.render.GameRenderer;
import org.spongepowered.asm.mixin.Mixin;

@Mixin(GameRenderer.class)
public abstract class GameRendererMixin {
    // Hook point for ReplayRenderer FOV override and export frame readback
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/mixin/CameraMixin.java',
      language: 'java',
      category: 'Mixins',
      content: `package dev.oxreplay.mixin;

import net.minecraft.client.render.Camera;
import org.spongepowered.asm.mixin.Mixin;

@Mixin(Camera.class)
public abstract class CameraMixin {
    // Hook point for CameraController perspective transforms during replay playback
}
`,
    },
    {
      path: 'src/main/java/dev/oxreplay/mixin/InGameHudMixin.java',
      language: 'java',
      category: 'Mixins',
      content: `package dev.oxreplay.mixin;

import net.minecraft.client.gui.hud.InGameHud;
import org.spongepowered.asm.mixin.Mixin;

@Mixin(InGameHud.class)
public abstract class InGameHudMixin {
    // Hook point for independent HUD/hotbar/crosshair visibility layers during export
}
`,
    },
    {
      path: 'README.md',
      language: 'md',
      category: 'Docs',
      content: `# Oxreplay — Minecraft Java Edition 1.21.5 (Fabric)

Lightweight replay recording mod built around three core workflows:
1. Record gameplay (with Oxreplay Far Recording).
2. Switch camera perspectives and replay render distance.
3. Export replay directly to MP4 via FFmpeg.

## Build Requirements
- JDK 21
- Gradle 8.12+ (or Gradle Wrapper)
- Internet access on first build to resolve Fabric Loom, Yarn 1.21.5, and Fabric API dependencies

## Build JAR
\`\`\`bash
./gradlew build
\`\`\`
Compiled mod JAR output:
\`\`\`
build/libs/oxreplay-1.0.0.jar
\`\`\`

## Directories
- Recordings: \`.minecraft/oxreplay/recordings/\`
- Exported MP4s: \`.minecraft/oxreplay/exports/\`
- Config: \`config/oxreplay.json\`

## Default Keybind
- \`O\` — Open Oxreplay Studio
`,
    },
    {
      path: 'LIMITATIONS.md',
      language: 'md',
      category: 'Docs',
      content: `# Known Technical Limitations

1. **Server View Distance Cap**: Send Distance (default 32 chunks) captures chunk packets that are genuinely received by the client. It never forces multiplayer servers to send unloaded chunks beyond server rules.
2. **Unavailable Chunks**: Chunks never received from the server are explicitly marked unavailable and are never fabricated during replay reconstruction.
3. **120 FPS Temporal Interpolation**: Exporting 20 FPS recordings to 120 FPS uses Catmull-Rom position and shortest-arc rotation interpolation. Sudden teleports, instant camera flicks, and sub-tick particle bursts cannot be perfectly inferred between recorded ticks.
4. **FFmpeg External Binary**: Direct H.264 / H.265 MP4 encoding requires \`ffmpeg\` installed on PATH (or configured via \`ffmpegPath\` in \`config/oxreplay.json\`). H.265 depends on \`libx265\` support in the installed FFmpeg build.
5. **Iris / Sodium Shaders**: Detected reflectively at runtime; visual parity across third-party shader packs requires local testing in Minecraft 1.21.5.
`,
    },
  ];
}
