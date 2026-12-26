package dev.oxreplay.render;

import net.fabricmc.loader.api.FabricLoader;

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
