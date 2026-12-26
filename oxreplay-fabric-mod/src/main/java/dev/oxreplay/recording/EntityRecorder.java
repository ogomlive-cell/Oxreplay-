package dev.oxreplay.recording;

import net.minecraft.client.network.ClientPlayerEntity;
import net.minecraft.client.world.ClientWorld;
import net.minecraft.entity.Entity;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;

/**
 * Captures compact entity transforms within Send Distance for smooth replay interpolation.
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
                if (count >= 128) break;
            }
            dos.writeInt(count);
            dos.write(rowBuf.toByteArray());
            storage.enqueueEntities(tSec, bos.toByteArray());
        } catch (IOException ignored) {
        }
    }
}
