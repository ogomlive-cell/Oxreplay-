package dev.oxreplay.ui;

import dev.oxreplay.OxreplayMod;
import dev.oxreplay.config.OxreplayConfig;
import dev.oxreplay.recording.RecordingManager;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.text.Text;

/**
 * Clean minimal in-game studio screen compatible with touch controls in PojavLauncher.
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
        int bw = Math.min(220, this.width - 40);

        String toggleText = switch (manager.getStatus()) {
            case IDLE -> "Start Recording";
            case RECORDING -> "Pause Recording";
            case PAUSED -> "Resume Recording";
        };

        addDrawableChild(ButtonWidget.builder(Text.literal(toggleText), btn -> {
            switch (manager.getStatus()) {
                case IDLE -> manager.startRecording(this.client, "session");
                case RECORDING -> manager.pauseRecording();
                case PAUSED -> manager.resumeRecording();
            }
            this.close();
        }).dimensions(cx - bw / 2, cy - 26, bw, 24).build());

        if (manager.getStatus() != RecordingManager.Status.IDLE) {
            addDrawableChild(ButtonWidget.builder(Text.literal("Stop & Save"), btn -> {
                manager.stopRecording();
                this.close();
            }).dimensions(cx - bw / 2, cy + 4, bw, 24).build());
        }

        addDrawableChild(ButtonWidget.builder(Text.literal("Close"), btn -> this.close())
                .dimensions(cx - bw / 2, cy + 36, bw, 24).build());
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.render(ctx, mouseX, mouseY, delta);
        String header = "OXREPLAY 1.21.5" + (OxreplayMod.isPojavLauncher() ? " (PojavLauncher)" : "");
        ctx.drawCenteredTextWithShadow(this.textRenderer, header, this.width / 2, this.height / 2 - 66, 0xFFFFFF);
        ctx.drawCenteredTextWithShadow(
                this.textRenderer,
                "Send " + config.sendDistance + "ch / Load " + config.loadDistance + "ch · Captured: " + manager.getChunkCapture().getCapturedChunkCount(),
                this.width / 2,
                this.height / 2 - 50,
                0x94A3B8
        );
    }

    @Override
    public void close() {
        if (this.client != null) this.client.setScreen(parent);
    }
}
