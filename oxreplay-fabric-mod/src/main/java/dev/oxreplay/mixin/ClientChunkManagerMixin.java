package dev.oxreplay.mixin;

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
