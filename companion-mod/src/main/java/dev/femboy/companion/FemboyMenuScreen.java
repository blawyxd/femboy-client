package dev.femboy.companion;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.text.Text;

import java.util.List;

public class FemboyMenuScreen extends Screen {
    private final Screen parent;

    protected FemboyMenuScreen(Screen parent) {
        super(Text.literal("Femboy Client"));
        this.parent = parent;
    }

    @Override
    protected void init() {
        int panelW = 360;
        int panelH = 260;
        int left = (this.width - panelW) / 2;
        int top = (this.height - panelH) / 2;
        int y = top + 54;

        List<FemboySettings.Module> modules = FemboySettings.modules();
        int col = 0;
        int row = 0;
        for (FemboySettings.Module m : modules) {
            final String id = m.id;
            int btnW = 160;
            int btnH = 20;
            int x = left + 16 + col * (btnW + 8);
            int by = y + row * 26;
            this.addDrawableChild(ButtonWidget.builder(labelFor(id), btn -> {
                FemboySettings.toggle(id, MinecraftClient.getInstance());
                btn.setMessage(labelFor(id));
            }).dimensions(x, by, btnW, btnH).build());
            col++;
            if (col >= 2) { col = 0; row++; }
        }

        int bottomY = top + panelH - 28;
        this.addDrawableChild(ButtonWidget.builder(Text.literal("Open Modrinth"), btn -> {
            try { UtilOpen.open("https://modrinth.com/mods"); } catch (Throwable ignored) {}
        }).dimensions(left + 16, bottomY, 108, 20).build());

        this.addDrawableChild(ButtonWidget.builder(Text.literal("Mods Folder"), btn -> {
            try {
                java.io.File mods = new java.io.File(MinecraftClient.getInstance().runDirectory, "mods");
                mods.mkdirs();
                UtilOpen.open(mods.toURI().toString());
            } catch (Throwable ignored) {}
        }).dimensions(left + 128, bottomY, 104, 20).build());

        this.addDrawableChild(ButtonWidget.builder(Text.literal("Close"), btn -> close())
                .dimensions(left + 236, bottomY, 108, 20).build());
    }

    private Text labelFor(String id) {
        String name;
        switch (id) {
            case "hud": name = "HUD"; break;
            case "fps": name = "FPS"; break;
            case "coords": name = "Coordinates"; break;
            case "direction": name = "Direction"; break;
            case "cps": name = "CPS"; break;
            case "clock": name = "Clock"; break;
            case "fullbright": name = "Fullbright"; break;
            case "togglesprint": name = "Toggle Sprint"; break;
            default: name = id; break;
        }
        boolean on = FemboySettings.isEnabled(id);
        return Text.literal(name + ": " + (on ? "ON" : "OFF"));
    }

    @Override
    public void close() {
        MinecraftClient client = MinecraftClient.getInstance();
        client.setScreen(parent);
    }

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        this.renderBackground(context, mouseX, mouseY, delta);

        int panelW = 360;
        int panelH = 260;
        int left = (this.width - panelW) / 2;
        int top = (this.height - panelH) / 2;
        int right = left + panelW;
        int bottom = top + panelH;

        context.fill(left, top, right, bottom, 0xE6141018);
        context.fill(left, top, right, top + 2, 0xFFF09BC8);
        context.fill(left, top + 2, right, top + 34, 0xAA241A26);
        context.drawCenteredTextWithShadow(this.textRenderer, Text.literal("Femboy Client"), this.width / 2, top + 10, 0xFFF6C9E3);
        context.drawCenteredTextWithShadow(this.textRenderer, Text.literal("Built-in modules  |  Right Shift = menu  |  C = zoom"), this.width / 2, top + 22, 0xFFCCB9C8);
        context.drawTextWithShadow(this.textRenderer, Text.literal("Modules"), left + 16, top + 42, 0xFFF2A8D3);

        super.render(context, mouseX, mouseY, delta);

        context.drawCenteredTextWithShadow(this.textRenderer, Text.literal("Made for the Femboy Client launcher"), this.width / 2, bottom + 8, 0xFFAA98A8);
    }
}
