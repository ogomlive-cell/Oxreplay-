package dev.oxreplay.mixin;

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
                new byte[0],
                System.nanoTime() / 1_000_000_000.0
        );
    }
}
