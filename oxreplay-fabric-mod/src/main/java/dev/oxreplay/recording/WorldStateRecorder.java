package dev.oxreplay.recording;

import net.minecraft.client.network.ClientPlayerEntity;
import net.minecraft.client.world.ClientWorld;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;

/**
 * Records player position, rotation, time of day, weather, and selected hotbar slot.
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
