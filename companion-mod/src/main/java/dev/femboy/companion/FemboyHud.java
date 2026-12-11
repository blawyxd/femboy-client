package dev.femboy.companion;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;

import java.util.ArrayList;
import java.util.List;

public final class FemboyHud {
    private static final List<Long> LEFT_CLICKS = new ArrayList<>();
    private static final List<Long> RIGHT_CLICKS = new ArrayList<>();
    private static boolean lastAttack = false;
    private static boolean lastUse = false;

    private FemboyHud() {}

    public static void tick(MinecraftClient client) {
        FemboySettings.tickFullbright(client);

        if (client == null) return;
        if (FemboySettings.toggleSprint && client.player != null) {
            boolean movingForward = client.options.forwardKey.isPressed();
            boolean canSprint = !client.player.isSneaking() && !client.player.isUsingItem() && movingForward;
            if (canSprint) client.player.setSprinting(true);
        }

        if (FemboySettings.zoomHeld && (client.currentScreen != null || !FemboyCompanionClient.isZoomKeyPressed())) {
            FemboySettings.setZoomHeld(client, false);
        } else if (!FemboySettings.zoomHeld && client.currentScreen == null && FemboyCompanionClient.isZoomKeyPressed()) {
            FemboySettings.setZoomHeld(client, true);
        }

        boolean attack = client.options.attackKey.isPressed();
        boolean use = client.options.useKey.isPressed();
        long now = System.currentTimeMillis();
        if (attack && !lastAttack) LEFT_CLICKS.add(now);
        if (use && !lastUse) RIGHT_CLICKS.add(now);
        lastAttack = attack;
        lastUse = use;
        prune(LEFT_CLICKS, now);
        prune(RIGHT_CLICKS, now);
    }

    private static void prune(List<Long> list, long now) {
        list.removeIf(t -> now - t > 1000);
    }

    public static void render(DrawContext context, MinecraftClient client) {
        if (!FemboySettings.hudEnabled || client == null || client.player == null || client.options == null) return;
        if (client.options.hudHidden) return;

        List<String> lines = new ArrayList<>();
        lines.add("\u00A7d\u00A7lFemboy Client\u00A7r \u00A77v0.3.0");
        if (FemboySettings.fps) {
            lines.add("\u00A7fFPS: \u00A7d" + currentFps(client));
        }
        if (FemboySettings.coords) {
            int x = (int) Math.floor(client.player.getX());
            int y = (int) Math.floor(client.player.getY());
            int z = (int) Math.floor(client.player.getZ());
            lines.add("\u00A7fXYZ: \u00A7d" + x + " " + y + " " + z);
        }
        if (FemboySettings.direction) {
            String dir = client.player.getHorizontalFacing().asString();
            lines.add("\u00A7fFacing: \u00A7d" + dir);
        }
        if (FemboySettings.cps) {
            lines.add("\u00A7fCPS: \u00A7d" + LEFT_CLICKS.size() + " \u00A77| \u00A7d" + RIGHT_CLICKS.size());
        }
        if (FemboySettings.clock) {
            long time = client.world != null ? client.world.getTimeOfDay() % 24000L : 0L;
            long hours = (time / 1000L + 6L) % 24L;
            long minutes = (time % 1000L) * 60L / 1000L;
            lines.add(String.format("\u00A7fTime: \u00A7d%02d:%02d", hours, minutes));
        }

        int x = 6;
        int y = 6;
        int width = 0;
        for (String line : lines) width = Math.max(width, client.textRenderer.getWidth(line));
        int height = lines.size() * 10 + 4;
        context.fill(x - 4, y - 4, x + width + 4, y + height, 0x880F0A10);
        context.fill(x - 4, y - 4, x + width + 4, y - 3, 0xFFF09BC8);

        int yy = y;
        for (String line : lines) {
            context.drawTextWithShadow(client.textRenderer, line, x, yy, 0xFFFFFFFF);
            yy += 10;
        }

        List<String> active = new ArrayList<>();
        if (FemboySettings.fullbright) active.add("Fullbright");
        if (FemboySettings.toggleSprint) active.add("ToggleSprint");
        if (FemboySettings.zoomHeld) active.add("Zoom");
        if (!active.isEmpty()) {
            String badge = "\u00A7d" + String.join(" \u00A77| \u00A7d", active);
            int sw = client.getWindow().getScaledWidth();
            int sh = client.getWindow().getScaledHeight();
            int bw = client.textRenderer.getWidth(badge);
            context.drawTextWithShadow(client.textRenderer, badge, sw - bw - 6, sh - 12, 0xFFFFFFFF);
        }
    }

    private static java.lang.reflect.Method fpsMethod;
    private static java.lang.reflect.Field fpsField;
    private static boolean fpsResolved;

    private static String currentFps(MinecraftClient client) {
        if (!fpsResolved) {
            fpsResolved = true;
            try {
                fpsMethod = MinecraftClient.class.getMethod("getCurrentFps");
            } catch (NoSuchMethodException ignored) {
                try {
                    fpsField = MinecraftClient.class.getField("fpsDebugString");
                } catch (NoSuchFieldException ignoredToo) {
                }
            }
        }
        try {
            if (fpsMethod != null) return String.valueOf(fpsMethod.invoke(client));
            if (fpsField != null) {
                Object debug = fpsField.get(client);
                if (debug != null) return String.valueOf(debug).split(" ", 2)[0];
            }
        } catch (ReflectiveOperationException ignored) {
        }
        return "?";
    }
}
