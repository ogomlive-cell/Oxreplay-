package dev.oxreplay;

import dev.oxreplay.config.OxreplayConfig;
import dev.oxreplay.recording.RecordingManager;
import dev.oxreplay.ui.OxreplayUI;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.minecraft.client.MinecraftClient;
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
        Path runDir = MinecraftClient.getInstance().runDirectory.toPath();
        config = OxreplayConfig.load(runDir.resolve("config").resolve("oxreplay.json"));
        if (OxreplayMod.isPojavLauncher()) {
            config.applyPojavDefaults();
        }
        recordingManager = new RecordingManager(config, runDir);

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
