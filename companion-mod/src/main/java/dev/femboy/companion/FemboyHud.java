package dev.femboy.companion;

import net.minecraft.client.MinecraftClient;

public final class FemboyHud {
    private static boolean enabled = true;
    private static boolean fullbright = false;
    private static Double previousGamma = null;

    private FemboyHud() {}

    public static boolean isEnabled() { return enabled; }
    public static void toggleEnabled() { enabled = !enabled; }

    public static boolean isFullbright() { return fullbright; }
    public static void toggleFullbright(MinecraftClient client) {
        fullbright = !fullbright;
        if (client.options == null) return;
        if (fullbright) {
            if (previousGamma == null) previousGamma = client.options.getGamma().getValue();
            client.options.getGamma().setValue(16.0);
        } else {
            client.options.getGamma().setValue(previousGamma != null ? previousGamma : 1.0);
            previousGamma = null;
        }
    }

    public static void tick(MinecraftClient client) {
        // keep fullbright applied if user toggled it
        if (fullbright && client.options != null) {
            if (client.options.getGamma().getValue() < 16.0) {
                client.options.getGamma().setValue(16.0);
            }
        }
    }

    public static String statusLine(MinecraftClient client) {
        if (!enabled || client.player == null) return "";
        int x = (int) Math.floor(client.player.getX());
        int y = (int) Math.floor(client.player.getY());
        int z = (int) Math.floor(client.player.getZ());
        String fps = client.fpsDebugString.split(" ", 2)[0];
        return "Femboy Client | " + fps + " FPS | " + x + " " + y + " " + z;
    }
}
