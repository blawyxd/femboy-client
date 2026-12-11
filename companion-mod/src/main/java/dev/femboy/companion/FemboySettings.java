package dev.femboy.companion;

import net.minecraft.client.MinecraftClient;

import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;

public final class FemboySettings {
    public static final String VERSION = "0.4.0";

    public static final String CAT_HUD = "HUD / Info";
    public static final String CAT_VISUALS = "Visuals";
    public static final String CAT_MOVEMENT = "Movement";

    public static final class Module {
        public final String id;
        public final String name;
        public final String description;
        public final String category;
        public boolean enabled;

        public Module(String id, String name, String description, String category, boolean enabled) {
            this.id = id;
            this.name = name;
            this.description = description;
            this.category = category;
            this.enabled = enabled;
        }
    }

    private static final Map<String, Module> MODULES = new LinkedHashMap<>();

    static {
        add("hud", "HUD", "Master switch for the Femboy Client overlay.", CAT_HUD, true);
        add("fps", "FPS", "Frame rate readout.", CAT_HUD, true);
        add("ping", "Ping", "Latency to the current server.", CAT_HUD, true);
        add("memory", "Memory", "Used Java heap memory.", CAT_HUD, false);
        add("coords", "Coordinates", "Your XYZ position.", CAT_HUD, true);
        add("direction", "Direction", "Which way you are facing.", CAT_HUD, true);
        add("clock", "Clock", "In-game time of day.", CAT_HUD, false);
        add("daycount", "Day Counter", "Days elapsed in this world.", CAT_HUD, false);
        add("playtime", "Playtime", "Time spent in this session.", CAT_HUD, false);
        add("stopwatch", "Stopwatch", "Manual stopwatch, controlled from the menu.", CAT_HUD, false);
        add("server", "Server Address", "Address of the server you are on.", CAT_HUD, false);
        add("cps", "CPS", "Left and right clicks per second.", CAT_HUD, true);
        add("keystrokes", "Keystrokes", "On-screen WASD and mouse buttons.", CAT_HUD, true);
        add("armor", "Armor Status", "Armor pieces and their durability.", CAT_HUD, true);
        add("potions", "Potion Effects", "Active effects and timers.", CAT_HUD, true);
        add("cooldowns", "Cooldowns", "Item cooldown progress.", CAT_HUD, false);
        add("reach", "Reach Display", "Distance of your most recent hit.", CAT_HUD, false);
        add("combo", "Combo Counter", "Consecutive hits within 1.5 seconds.", CAT_HUD, false);
        add("tnt", "TNT Countdown", "Fuse timer on nearby primed TNT.", CAT_HUD, false);
        add("uhc", "UHC Overlay", "Health and hunger as numbers.", CAT_HUD, false);

        add("fullbright", "Fullbright", "Force maximum brightness.", CAT_VISUALS, false);
        add("hurtcam", "No Hurt Cam", "Disable the camera tilt when hurt.", CAT_VISUALS, false);
        add("fov", "FOV Override", "Lock a custom field of view.", CAT_VISUALS, false);

        add("togglesprint", "Toggle Sprint", "Keep sprinting while moving forward.", CAT_MOVEMENT, false);
        add("togglesneak", "Toggle Sneak", "Stay sneaking while the module is on.", CAT_MOVEMENT, false);
    }

    public static boolean pauseInMenu = false;
    public static int fovValue = 90;

    private static Double previousGamma = null;
    private static Double previousFov = null;
    private static Integer previousFovBase = null;
    private static Double previousHurtTilt = null;
    private static boolean loaded = false;
    private static boolean zoomHeld = false;
    private static Path configPath = null;

    public static boolean stopwatchRunning = false;
    private static long stopwatchStartedAt = 0L;
    private static long stopwatchAccumulatedMs = 0L;
    private static long playTicks = 0L;

    private FemboySettings() {}

    private static void add(String id, String name, String description, String category, boolean enabled) {
        MODULES.put(id, new Module(id, name, description, category, enabled));
    }

    public static List<Module> modules() {
        return new ArrayList<>(MODULES.values());
    }

    public static Module module(String id) {
        return MODULES.get(id);
    }

    public static boolean on(String id) {
        Module module = MODULES.get(id);
        return module != null && module.enabled;
    }

    public static boolean isEnabled(String id) {
        return on(id);
    }

    public static void toggle(String id, MinecraftClient client) {
        Module module = MODULES.get(id);
        if (module == null) return;
        set(id, !module.enabled, client);
    }

    public static void set(String id, boolean value, MinecraftClient client) {
        Module module = MODULES.get(id);
        if (module == null) return;
        module.enabled = value;

        switch (id) {
            case "fullbright":
                applyFullbright(client);
                break;
            case "hurtcam":
                applyHurtCam(client);
                break;
            case "fov":
                applyFov(client);
                break;
            case "togglesneak":
                if (!value && client != null && client.options != null) {
                    client.options.sneakKey.setPressed(false);
                }
                break;
            default:
                break;
        }

        save();
    }

    public static void load(MinecraftClient client) {
        if (loaded || client == null) return;
        loaded = true;

        try {
            configPath = client.runDirectory.toPath().resolve("config").resolve("femboy-companion.properties");
            if (!Files.exists(configPath)) return;

            Properties props = new Properties();
            try (InputStream in = Files.newInputStream(configPath)) {
                props.load(in);
            }

            for (Module module : MODULES.values()) {
                String raw = props.getProperty("module." + module.id);
                if (raw != null) module.enabled = Boolean.parseBoolean(raw);
            }
            pauseInMenu = Boolean.parseBoolean(props.getProperty("menu.pause", "false"));
            fovValue = parseInt(props.getProperty("fov.value"), 90);
            stopwatchAccumulatedMs = parseLong(props.getProperty("stopwatch.ms"), 0L);
        } catch (Exception ignored) {
        }

        applyHurtCam(client);
        applyFullbright(client);
        applyFov(client);
    }

    private static void save() {
        if (configPath == null) return;
        try {
            Files.createDirectories(configPath.getParent());
            Properties props = new Properties();
            for (Module module : MODULES.values()) {
                props.setProperty("module." + module.id, Boolean.toString(module.enabled));
            }
            props.setProperty("menu.pause", Boolean.toString(pauseInMenu));
            props.setProperty("fov.value", Integer.toString(fovValue));
            props.setProperty("stopwatch.ms", Long.toString(stopwatchAccumulatedMs));
            try (OutputStream out = Files.newOutputStream(configPath)) {
                props.store(out, "Femboy Client Companion");
            }
        } catch (Exception ignored) {
        }
    }

    public static void tick(MinecraftClient client) {
        load(client);
        if (client == null || client.player == null) return;

        playTicks++;
        tickFullbright(client);
        applyFov(client);
    }

    public static void tickFullbright(MinecraftClient client) {
        if (client == null || client.options == null) return;
        if (on("fullbright") && client.options.getGamma().getValue() < 16.0) {
            client.options.getGamma().setValue(16.0);
        }
    }

    public static void applyFullbright(MinecraftClient client) {
        if (client == null || client.options == null) return;
        if (on("fullbright")) {
            if (previousGamma == null) previousGamma = client.options.getGamma().getValue();
            client.options.getGamma().setValue(16.0);
        } else {
            if (previousGamma != null) {
                client.options.getGamma().setValue(previousGamma);
                previousGamma = null;
            }
        }
    }

    public static void applyHurtCam(MinecraftClient client) {
        if (client == null || client.options == null) return;
        try {
            if (on("hurtcam")) {
                if (previousHurtTilt == null) {
                    previousHurtTilt = client.options.getDamageTiltStrength().getValue();
                }
                client.options.getDamageTiltStrength().setValue(0.0);
            } else if (previousHurtTilt != null) {
                client.options.getDamageTiltStrength().setValue(previousHurtTilt);
                previousHurtTilt = null;
            }
        } catch (Throwable ignored) {
        }
    }

    public static void applyFov(MinecraftClient client) {
        if (client == null || client.options == null) return;
        if (on("fov")) {
            if (previousFovBase == null) previousFovBase = client.options.getFov().getValue();
            if (!zoomHeld) client.options.getFov().setValue(fovValue);
        } else if (previousFovBase != null) {
            client.options.getFov().setValue(previousFovBase);
            previousFovBase = null;
        }
    }

    public static void changeFov(MinecraftClient client, int delta) {
        fovValue = Math.max(30, Math.min(140, fovValue + delta));
        save();
        if (on("fov")) applyFov(client);
    }

    public static boolean isZoomHeld() {
        return zoomHeld;
    }

    public static void setZoomHeld(MinecraftClient client, boolean held) {
        if (client == null || client.options == null) return;
        if (held && !zoomHeld) {
            previousFov = (double) client.options.getFov().getValue();
            client.options.getFov().setValue(30);
            zoomHeld = true;
        } else if (!held && zoomHeld) {
            double restore = previousFov != null ? previousFov : 90.0;
            if (on("fov")) restore = fovValue;
            client.options.getFov().setValue((int) restore);
            previousFov = null;
            zoomHeld = false;
        }
    }

    public static long playTicks() {
        return playTicks;
    }

    public static String playtimeLabel() {
        long seconds = playTicks / 20L;
        long hours = seconds / 3600L;
        long minutes = (seconds % 3600L) / 60L;
        long secs = seconds % 60L;
        if (hours > 0) return String.format("%dh %02dm", hours, minutes);
        return String.format("%02d:%02d", minutes, secs);
    }

    public static long stopwatchMs() {
        return stopwatchAccumulatedMs
                + (stopwatchRunning ? System.currentTimeMillis() - stopwatchStartedAt : 0L);
    }

    public static void toggleStopwatch() {
        if (stopwatchRunning) {
            stopwatchAccumulatedMs = stopwatchMs();
            stopwatchRunning = false;
        } else {
            stopwatchStartedAt = System.currentTimeMillis();
            stopwatchRunning = true;
        }
        save();
    }

    public static void resetStopwatch() {
        stopwatchRunning = false;
        stopwatchAccumulatedMs = 0L;
        stopwatchStartedAt = 0L;
        save();
    }

    public static String stopwatchLabel() {
        long ms = stopwatchMs();
        long totalSeconds = ms / 1000L;
        long minutes = totalSeconds / 60L;
        long seconds = totalSeconds % 60L;
        long tenths = (ms % 1000L) / 100L;
        return String.format("%02d:%02d.%d", minutes, seconds, tenths);
    }

    private static int parseInt(String value, int fallback) {
        try {
            return Integer.parseInt(value);
        } catch (Exception ignored) {
            return fallback;
        }
    }

    private static long parseLong(String value, long fallback) {
        try {
            return Long.parseLong(value);
        } catch (Exception ignored) {
            return fallback;
        }
    }
}
