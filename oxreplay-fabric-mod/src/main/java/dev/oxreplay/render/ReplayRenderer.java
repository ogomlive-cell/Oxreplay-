package dev.oxreplay.render;

import dev.oxreplay.camera.CameraController;
import dev.oxreplay.config.OxreplayConfig;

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
