package dev.femboy.companion;

import net.minecraft.client.MinecraftClient;

import java.util.ArrayList;
import java.util.List;

public final class FemboySettings {
    public static final class Module {
        public final String id;
        public final String name;
        public final String description;
        public boolean enabled;
        public Module(String id, String name, String description, boolean enabled) {
            this.id = id; this.name = name; this.description = description; this.enabled = enabled;
        }
    }

    public static boolean hudEnabled = true;
    public static boolean fullbright = false;
    public static boolean toggleSprint = false;
    public static boolean zoomHeld = false;
    public static boolean coords = true;
    public static boolean fps = true;
    public static boolean direction = true;
    public static boolean cps = false;
    public static boolean clock = false;

    private static Double previousGamma = null;
    private static Double previousFov = null;

    private FemboySettings() {}

    public static List<Module> modules() {
        List<Module> list = new ArrayList<>();
        list.add(new Module("hud", "HUD", "Show the Femboy Client HUD overlay.", hudEnabled));
        list.add(new Module("fps", "FPS", "Show FPS on the HUD.", fps));
        list.add(new Module("coords", "Coordinates", "Show your XYZ position.", coords));
        list.add(new Module("direction", "Direction", "Show facing direction.", direction));
        list.add(new Module("cps", "CPS", "Show left/right click CPS.", cps));
        list.add(new Module("clock", "Clock", "Show in-game time.", clock));
        list.add(new Module("fullbright", "Fullbright", "Force max gamma for visibility.", fullbright));
        list.add(new Module("togglesprint", "Toggle Sprint", "Keep sprinting while moving forward.", toggleSprint));
        return list;
    }

    public static boolean isEnabled(String id) {
        switch (id) {
            case "hud": return hudEnabled;
            case "fps": return fps;
            case "coords": return coords;
            case "direction": return direction;
            case "cps": return cps;
            case "clock": return clock;
            case "fullbright": return fullbright;
            case "togglesprint": return toggleSprint;
            default: return false;
        }
    }

    public static void toggle(String id, MinecraftClient client) {
        switch (id) {
            case "hud": hudEnabled = !hudEnabled; break;
            case "fps": fps = !fps; break;
            case "coords": coords = !coords; break;
            case "direction": direction = !direction; break;
            case "cps": cps = !cps; break;
            case "clock": clock = !clock; break;
            case "fullbright": toggleFullbright(client); break;
            case "togglesprint": toggleSprint = !toggleSprint; break;
            default: break;
        }
    }

    public static void toggleFullbright(MinecraftClient client) {
        fullbright = !fullbright;
        applyFullbright(client);
    }

    public static void applyFullbright(MinecraftClient client) {
        if (client == null || client.options == null) return;
        if (fullbright) {
            if (previousGamma == null) previousGamma = client.options.getGamma().getValue();
            client.options.getGamma().setValue(16.0);
        } else {
            client.options.getGamma().setValue(previousGamma != null ? previousGamma : 1.0);
            previousGamma = null;
        }
    }

    public static void tickFullbright(MinecraftClient client) {
        if (fullbright && client.options != null && client.options.getGamma().getValue() < 16.0) {
            client.options.getGamma().setValue(16.0);
        }
    }

    public static void setZoomHeld(MinecraftClient client, boolean held) {
        if (client == null || client.options == null) return;
        if (held && !zoomHeld) {
            previousFov = (double) client.options.getFov().getValue();
            client.options.getFov().setValue(30);
        } else if (!held && zoomHeld) {
            client.options.getFov().setValue(previousFov != null ? previousFov.intValue() : 90);
            previousFov = null;
        }
        zoomHeld = held;
    }
}
