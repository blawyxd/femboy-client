package dev.femboy.companion;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.text.Text;

public class FemboyMenuScreen extends Screen {
    private final Screen parent;

    protected FemboyMenuScreen(Screen parent) {
        super(Text.literal("Femboy Client"));
        this.parent = parent;
    }

    @Override
    protected void init() {
        int centerX = this.width / 2;
        int y = this.height / 2 - 50;

        this.addDrawableChild(ButtonWidget.builder(toggleLabel("Fullbright", FemboyHud.isFullbright()), btn -> {
            FemboyHud.toggleFullbright(MinecraftClient.getInstance());
            btn.setMessage(toggleLabel("Fullbright", FemboyHud.isFullbright()));
        }).dimensions(centerX - 100, y, 200, 20).build());
        y += 24;

        this.addDrawableChild(ButtonWidget.builder(toggleLabel("HUD", FemboyHud.isEnabled()), btn -> {
            FemboyHud.toggleEnabled();
            btn.setMessage(toggleLabel("HUD", FemboyHud.isEnabled()));
        }).dimensions(centerX - 100, y, 200, 20).build());
        y += 24;

        this.addDrawableChild(ButtonWidget.builder(Text.literal("Open Modrinth (browser)"), btn -> {
            // Simple external open via system handler; safe no-op fallback if unavailable.
            try {
                UtilOpen.open("https://modrinth.com/mods");
            } catch (Throwable ignored) {}
        }).dimensions(centerX - 100, y, 200, 20).build());
        y += 32;

        this.addDrawableChild(ButtonWidget.builder(Text.literal("Close"), btn -> close())
                .dimensions(centerX - 100, y, 200, 20).build());
    }

    private Text toggleLabel(String name, boolean on) {
        return Text.literal(name + ": " + (on ? "ON" : "OFF"));
    }

    @Override
    public void close() {
        MinecraftClient client = MinecraftClient.getInstance();
        client.setScreen(parent);
    }

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        this.renderBackground(context);
        context.drawCenteredTextWithShadow(this.textRenderer, this.title, this.width / 2, this.height / 2 - 80, 0xFFF2A8D3);
        context.drawCenteredTextWithShadow(this.textRenderer, Text.literal("Femboy Client menu (press G to toggle)"), this.width / 2, this.height / 2 - 66, 0xFFCCB9C8);
        super.render(context, mouseX, mouseY, delta);
    }
}
