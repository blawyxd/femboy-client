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
    public static final String VERSION = "0.5.1";

    public static final String CAT_COMBAT = "Combat";
    public static final String CAT_HUD = "HUD / Info";
    public static final String CAT_VISUALS = "Visuals";
    public static final String CAT_MOVEMENT = "Movement";
    public static final String CAT_OTHER = "Other";

    public enum Type {
        TOGGLE, SLIDER, CHOICE, TEXT, ACTION
    }

    public static final class Opt {
        public final String module;
        public final String key;
        public final String label;
        public final Type type;
        public final double min;
        public final double max;
        public final double step;
        public final String unit;
        public final String[] choices;
        public final String def;
        public String value;

        Opt(String module, String key, String label, Type type, double min, double max, double step,
            String unit, String[] choices, String def) {
            this.module = module;
            this.key = key;
            this.label = label;
            this.type = type;
            this.min = min;
            this.max = max;
            this.step = step;
            this.unit = unit;
            this.choices = choices;
            this.def = def;
            this.value = def;
        }

        public boolean asBool() {
            return "true".equalsIgnoreCase(value);
        }

        public int asInt() {
            try {
                return (int) Math.round(Double.parseDouble(value));
            } catch (Exception ignored) {
                return 0;
            }
        }

        public double asDouble() {
            try {
                return Double.parseDouble(value);
            } catch (Exception ignored) {
                return 0.0;
            }
        }

        public String display() {
            switch (type) {
                case TOGGLE:
                    return asBool() ? "ON" : "OFF";
                case SLIDER:
                    return asInt() + unit;
                case CHOICE:
                case TEXT:
                    return value;
                default:
                    return ">";
            }
        }
    }

    public static final class Module {
        public final String id;
        public final String name;
        public final String description;
        public final String category;
        public boolean enabled;
        public final List<Opt> opts = new ArrayList<>();

        Module(String id, String name, String description, String category, boolean enabled) {
            this.id = id;
            this.name = name;
            this.description = description;
            this.category = category;
            this.enabled = enabled;
        }

        public Opt opt(String key) {
            for (Opt opt : opts) if (opt.key.equals(key)) return opt;
            return null;
        }

        public Module add(Opt opt) {
            opts.add(opt);
            return this;
        }
    }

    public static final class Waypoint {
        public final String name;
        public final double x;
        public final double y;
        public final double z;

        Waypoint(String name, double x, double y, double z) {
            this.name = name;
            this.x = x;
            this.y = y;
            this.z = z;
        }
    }

    private static final Map<String, Module> MODULES = new LinkedHashMap<>();
    private static final List<Waypoint> WAYPOINTS = new ArrayList<>();

    static {
        // ---- Combat ----
        m("combo", "Combo Counter", "Consecutive hits inside the combo window.", CAT_COMBAT, false)
                .add(slider("combo", "window", "Window", 500, 3000, 100, "ms", "1500"));
        m("cps", "CPS", "Left and right clicks per second.", CAT_COMBAT, true)
                .add(toggle("cps", "separate", "Split L/R", true));
        m("crosshair", "Crosshair", "Replace the vanilla crosshair with a themed one.", CAT_COMBAT, false)
                .add(slider("crosshair", "size", "Size", 2, 12, 1, "px", "5"))
                .add(slider("crosshair", "gap", "Gap", 0, 10, 1, "px", "3"))
                .add(toggle("crosshair", "dot", "Center dot", true));
        m("hitbox", "Hitbox", "Box around the entity you are looking at.", CAT_COMBAT, false)
                .add(slider("hitbox", "range", "Range", 8, 64, 1, "m", "24"))
                .add(toggle("hitbox", "all", "All entities", false));
        m("hitcolor", "Hit Color", "Colour of hit sparks and the hit marker.", CAT_COMBAT, false)
                .add(choice("hitcolor", "colour", "Colour", "theme", "pink", "red", "orange", "yellow", "green", "cyan", "violet"));
        m("reach", "Reach Display", "Distance of your most recent hit.", CAT_COMBAT, false)
                .add(slider("reach", "decay", "Hold time", 1, 10, 1, "s", "3"));
        m("uhc", "UHC Overlay", "Health and hunger in numbers.", CAT_COMBAT, false)
                .add(toggle("uhc", "absorption", "Show absorption", true));
        m("tnt", "TNT Countdown", "Fuse timer on nearby primed TNT.", CAT_COMBAT, false)
                .add(slider("tnt", "range", "Range", 8, 64, 1, "m", "32"))
                .add(slider("tnt", "warn", "Warn under", 1, 10, 1, "s", "4"));
        m("freelook", "Freelook", "Third-person orbit camera, rebinds to your body on release.", CAT_COMBAT, false)
                .add(choice("freelook", "mode", "Mode", "hold", "hold", "toggle"));
        m("potions", "Potion Effects", "Active effects with timers.", CAT_COMBAT, true)
                .add(slider("potions", "max", "Max shown", 1, 12, 1, "", "6"));
        m("cooldowns", "Cooldowns", "Item cooldown progress.", CAT_COMBAT, false);
        m("teamview", "Team View", "Lists players that share a scoreboard team colour.", CAT_COMBAT, false)
                .add(toggle("teamview", "tag", "Name tags", true));

        // ---- HUD / Info ----
        m("hud", "HUD", "Master switch for the overlay.", CAT_HUD, true);
        m("armor", "Armor Status", "Armor pieces and durability.", CAT_HUD, true)
                .add(toggle("armor", "percent", "Show percent", true));
        m("coords", "Coordinates", "Your XYZ position.", CAT_HUD, true)
                .add(toggle("coords", "nether", "Nether coords", false));
        m("direction", "Direction HUD", "Which way you are facing.", CAT_HUD, true)
                .add(choice("direction", "style", "Style", "facing", "facing", "axis", "degrees"));
        m("fps", "FPS", "Frame rate readout.", CAT_HUD, true)
                .add(toggle("fps", "max", "Show max", false));
        m("ping", "Ping", "Latency to the current server.", CAT_HUD, true);
        m("memory", "Memory Usage", "Used Java heap.", CAT_HUD, false)
                .add(toggle("memory", "max", "Show total", true));
        m("scoreboard", "Scoreboard", "Compact, themed scoreboard.", CAT_HUD, false)
                .add(slider("scoreboard", "lines", "Max lines", 3, 15, 1, "", "8"));
        m("bossbar", "Boss Bar", "Themed boss bar frame.", CAT_HUD, false)
                .add(toggle("bossbar", "numbers", "Show health", true));
        m("keystrokes", "Keystrokes", "On-screen WASD and mouse buttons.", CAT_HUD, true)
                .add(slider("keystrokes", "scale", "Scale", 50, 150, 5, "%", "100"))
                .add(toggle("keystrokes", "mouse", "Mouse buttons", true));
        m("itemcounter", "Item Counter", "How many of the held item you have.", CAT_HUD, false)
                .add(toggle("itemcounter", "offhand", "Include offhand", true));
        m("clock", "Clock", "In-game time of day.", CAT_HUD, false)
                .add(choice("clock", "format", "Format", "24h", "24h", "12h"));
        m("daycount", "Day Counter", "Days elapsed in this world.", CAT_HUD, false);
        m("playtime", "Playtime", "Time in this world, saved between sessions.", CAT_HUD, false)
                .add(toggle("playtime", "seconds", "Show seconds", true));
        m("stopwatch", "Stopwatch", "Manual stopwatch with start / stop / reset.", CAT_HUD, false)
                .add(toggle("stopwatch", "autostart", "Auto start", false))
                .add(action("stopwatch", "start", "Start"))
                .add(action("stopwatch", "stop", "Stop"))
                .add(action("stopwatch", "reset", "Reset"));
        m("server", "Server Address", "Address of the current server.", CAT_HUD, false)
                .add(toggle("server", "port", "Show port", false));
        m("tabeditor", "Tab Editor", "Compact player list with ping.", CAT_HUD, false)
                .add(slider("tabeditor", "rows", "Max rows", 5, 40, 1, "", "20"))
                .add(toggle("tabeditor", "always", "Always visible", false));

        // ---- Visuals ----
        m("saturation", "Color Saturation", "Client-side colour tint over the whole frame.", CAT_VISUALS, false)
                .add(slider("saturation", "strength", "Strength", 0, 80, 5, "%", "30"));
        m("lighting", "Lighting", "Smooth lighting and entity light.", CAT_VISUALS, false)
                .add(toggle("lighting", "ao", "Smooth lighting", true))
                .add(slider("lighting", "gamma", "Brightness", 0, 100, 5, "%", "50"));
        m("fog", "Fog Customizer", "Render distance, which is where fog begins.", CAT_VISUALS, false)
                .add(slider("fog", "distance", "View distance", 2, 32, 1, "chunks", "12"));
        m("weather", "Weather Changer", "Client-side weather.", CAT_VISUALS, false)
                .add(choice("weather", "mode", "Weather", "clear", "clear", "rain", "thunder"));
        m("time", "Time Changer", "Client-side time of day.", CAT_VISUALS, false)
                .add(choice("time", "mode", "Preset", "noon", "noon", "sunrise", "sunset", "midnight", "custom"))
                .add(slider("time", "ticks", "Custom ticks", 0, 23999, 500, "", "6000"));
        m("hurtcam", "Hurt Cam", "Strength of the damage camera tilt.", CAT_VISUALS, false)
                .add(slider("hurtcam", "strength", "Strength", 0, 100, 5, "%", "0"));
        m("blockoutline", "Block Outline", "Accent line under the block you look at.", CAT_VISUALS, false)
                .add(choice("blockoutline", "colour", "Colour", "theme", "theme", "pink", "white", "green", "red", "cyan"));
        m("2ditems", "2D Items", "Cutout leaves, the flat leaf look.", CAT_VISUALS, false);
        m("3dskins", "3D Skins", "Entity shadows, part of the vanilla skin look.", CAT_VISUALS, false);
        m("itemphysics", "Item Physics", "Turns off view bobbing while the module is on.", CAT_VISUALS, false);
        m("particles", "Particle Changer", "Global particle density.", CAT_VISUALS, false)
                .add(choice("particles", "mode", "Density", "all", "all", "decreased", "minimal"));
        m("glint", "Glint Colorizer", "Enchantment glint strength and speed.", CAT_VISUALS, false)
                .add(slider("glint", "strength", "Strength", 0, 100, 5, "%", "100"))
                .add(slider("glint", "speed", "Speed", 0, 100, 5, "%", "100"));
        m("zoom", "Zoom", "Hold-to-zoom camera.", CAT_MOVEMENT, false)
                .add(slider("zoom", "level", "Zoom", 10, 70, 5, " fov", "30"));

        // ---- Movement ----
        m("togglesprint", "Toggle Sprint", "Keep sprinting while moving forward.", CAT_MOVEMENT, false);
        m("togglesneak", "Toggle Sneak", "Stay sneaking while the module is on.", CAT_MOVEMENT, false);
        m("snaplook", "Snaplook", "Turn the camera around while held, snap back on release.", CAT_MOVEMENT, false)
                .add(slider("snaplook", "turn", "Turn", 90, 180, 45, "\u00B0", "180"))
                .add(choice("snaplook", "mode", "Mode", "hold", "hold", "toggle"));
        m("fov", "FOV Changer", "Lock a custom field of view.", CAT_MOVEMENT, false)
                .add(slider("fov", "value", "FOV", 30, 140, 1, "", "90"));
        m("waypoints", "Waypoints", "On-screen markers for saved positions.", CAT_MOVEMENT, false)
                .add(slider("waypoints", "range", "Range", 64, 1024, 32, "m", "256"))
                .add(action("waypoints", "clear", "Clear all"));

        // ---- Other ----
        m("nickhider", "Nick Hider", "Replaces your own name in chat and the tab list.", CAT_OTHER, false)
                .add(text("nickhider", "alias", "Alias", "You"));
        m("screenshotuploader", "Screenshot Uploader", "POST new screenshots to a URL, or copy the file path.", CAT_OTHER, false)
                .add(text("screenshotuploader", "url", "Upload URL", ""));
        m("replay", "Replay Mod", "Session timer with a recording badge.", CAT_OTHER, false)
                .add(slider("replay", "interval", "Snapshot every", 5, 300, 5, "s", "60"));
        m("packdisplay", "Pack Display", "Shows the loaded resource packs.", CAT_OTHER, false)
                .add(toggle("packdisplay", "full", "Full names", true));
        m("packorganizer", "Pack Organizer", "Turn all packs off for a clean client.", CAT_OTHER, false)
                .add(action("packorganizer", "disable", "Disable all"));
        m("scrollabletooltips", "Scrollable Tooltips", "Forces a GUI scale, which changes tooltip fit.", CAT_OTHER, false)
                .add(slider("scrollabletooltips", "scale", "GUI scale", 1, 4, 1, "", "2"));
        m("bettersounds", "Better Sounds", "Directional audio and subtitles.", CAT_OTHER, false)
                .add(toggle("bettersounds", "subtitles", "Subtitles", true));
        m("autotext", "Auto Text Hot Key", "Press the Auto Text key to send the message.", CAT_OTHER, false)
                .add(text("autotext", "message", "Message", "gg"));
        m("worldeditcui", "WorldEdit CUI", "Tracks WorldEdit position messages from chat.", CAT_OTHER, false)
                .add(choice("worldeditcui", "colour", "Colour", "theme", "theme", "pink", "cyan", "green"));
        m("waila", "WAILA", "What am I looking at: block, entity or item.", CAT_OTHER, true)
                .add(toggle("waila", "health", "Entity health", true));
    }

    public static boolean pauseInMenu = false;
    public static String themeId = "femboy";

    private static boolean zoomHeld = false;

    private static boolean loaded = false;
    private static Path configPath = null;

    private static final java.util.regex.Pattern TRIPLE =
            java.util.regex.Pattern.compile("(-?\\d+)\\s*[, ]\\s*(-?\\d+)\\s*[, ]\\s*(-?\\d+)");
    private static int[] wePos1 = null;
    private static int[] wePos2 = null;

    private static long playTicks = 0L;
    private static boolean stopwatchRunning = false;
    private static long stopwatchStartedAt = 0L;
    private static long stopwatchAccumulatedMs = 0L;

    private static int hudInfoX = 0;
    private static int hudInfoY = 0;
    private static int hudCardsX = 0;
    private static int hudCardsY = 0;

    public static int hudInfoX() { return hudInfoX; }
    public static int hudInfoY() { return hudInfoY; }
    public static int hudCardsX() { return hudCardsX; }
    public static int hudCardsY() { return hudCardsY; }

    public static void setHudOffsets(int infoX, int infoY, int cardsX, int cardsY) {
        hudInfoX = clamp(infoX, -400, 400);
        hudInfoY = clamp(infoY, -400, 400);
        hudCardsX = clamp(cardsX, -400, 400);
        hudCardsY = clamp(cardsY, -400, 400);
        save();
    }

    public static void resetHudOffsets() {
        hudInfoX = 0;
        hudInfoY = 0;
        hudCardsX = 0;
        hudCardsY = 0;
        save();
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    private static final List<String> CHAT = new ArrayList<>();
    private static final List<String> SCREENSHOTS = new ArrayList<>();

    private FemboySettings() {}

    private static Module m(String id, String name, String description, String category, boolean enabled) {
        Module module = new Module(id, name, description, category, enabled);
        MODULES.put(id, module);
        return module;
    }

    private static Opt toggle(String module, String key, String label, boolean def) {
        return new Opt(module, key, label, Type.TOGGLE, 0, 1, 1, "", null, Boolean.toString(def));
    }

    private static Opt slider(String module, String key, String label, double min, double max, double step,
                              String unit, String def) {
        return new Opt(module, key, label, Type.SLIDER, min, max, step, unit, null, def);
    }

    private static Opt choice(String module, String key, String label, String def, String... choices) {
        return new Opt(module, key, label, Type.CHOICE, 0, 0, 0, "", choices, def);
    }

    private static Opt text(String module, String key, String label, String def) {
        return new Opt(module, key, label, Type.TEXT, 0, 0, 0, "", null, def);
    }

    private static Opt action(String module, String key, String label) {
        return new Opt(module, key, label, Type.ACTION, 0, 0, 0, "", null, "");
    }

    // ------------------------------------------------------------------ queries

    public static List<Module> modules() {
        return new ArrayList<>(MODULES.values());
    }

    public static List<Module> modulesIn(String category) {
        List<Module> list = new ArrayList<>();
        for (Module module : MODULES.values()) if (module.category.equals(category)) list.add(module);
        return list;
    }

    public static List<String> categories() {
        List<String> list = new ArrayList<>();
        for (Module module : MODULES.values()) if (!list.contains(module.category)) list.add(module.category);
        return list;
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

    public static boolean optBool(String id, String key) {
        Module module = MODULES.get(id);
        Opt opt = module == null ? null : module.opt(key);
        return opt != null && opt.asBool();
    }

    public static int optInt(String id, String key) {
        Module module = MODULES.get(id);
        Opt opt = module == null ? null : module.opt(key);
        return opt == null ? 0 : opt.asInt();
    }

    public static double optDouble(String id, String key) {
        Module module = MODULES.get(id);
        Opt opt = module == null ? null : module.opt(key);
        return opt == null ? 0.0 : opt.asDouble();
    }

    public static String optStr(String id, String key) {
        Module module = MODULES.get(id);
        Opt opt = module == null ? null : module.opt(key);
        return opt == null ? "" : opt.value;
    }

    // ------------------------------------------------------------------ mutations

    public static void toggle(String id, MinecraftClient client) {
        setEnabled(id, !on(id), client);
    }

    public static void setEnabled(String id, boolean value, MinecraftClient client) {
        Module module = MODULES.get(id);
        if (module == null) return;
        module.enabled = value;
        FemboyOptions.onToggle(id, value, client);
        save();
    }

    public static void setOpt(String id, String key, String value, MinecraftClient client) {
        Module module = MODULES.get(id);
        if (module == null) return;
        Opt opt = module.opt(key);
        if (opt == null) return;
        if (opt.type == Type.ACTION) {
            runAction(id, key);
            return;
        }
        opt.value = value;
        FemboyOptions.onOption(id, key, client);
        requestSave();
    }

    private static void runAction(String module, String key) {
        switch (module + "." + key) {
            case "stopwatch.start" -> startStopwatch();
            case "stopwatch.stop" -> stopStopwatch();
            case "stopwatch.reset" -> resetStopwatch();
            case "waypoints.clear" -> clearWaypoints();
            default -> { }
        }
    }

    private static long saveAt = 0L;
    private static boolean savePending = false;

    private static void requestSave() {
        long now = System.currentTimeMillis();
        if (now - saveAt > 400L) {
            saveAt = now;
            savePending = false;
            save();
        } else {
            savePending = true;
        }
    }

    public static void flush() {
        if (!savePending) return;
        if (System.currentTimeMillis() - saveAt < 400L) return;
        saveAt = System.currentTimeMillis();
        savePending = false;
        save();
    }

    public static void bump(String id, String key, int direction, MinecraftClient client) {
        Module module = MODULES.get(id);
        Opt opt = module == null ? null : module.opt(key);
        if (opt == null) return;

        if (opt.type == Type.SLIDER) {
            double next = opt.asDouble() + opt.step * direction;
            next = Math.max(opt.min, Math.min(opt.max, next));
            setOpt(id, key, String.valueOf((long) Math.round(next)), client);
        } else if (opt.type == Type.TOGGLE) {
            setOpt(id, key, Boolean.toString(!opt.asBool()), client);
        } else if (opt.type == Type.CHOICE && opt.choices != null) {
            int index = 0;
            for (int i = 0; i < opt.choices.length; i++) if (opt.choices[i].equals(opt.value)) index = i;
            index = (index + direction + opt.choices.length) % opt.choices.length;
            setOpt(id, key, opt.choices[index], client);
        }
    }

    // ------------------------------------------------------------------ waypoints

    public static List<Waypoint> waypoints() {
        return WAYPOINTS;
    }

    public static void addWaypoint(MinecraftClient client) {
        if (client == null || client.player == null) return;
        String name = "W" + (WAYPOINTS.size() + 1);
        WAYPOINTS.add(new Waypoint(name, client.player.getX(), client.player.getY(), client.player.getZ()));
        save();
    }

    public static void clearWaypoints() {
        WAYPOINTS.clear();
        save();
    }

    // ------------------------------------------------------------------ runtime state

    public static void tick(MinecraftClient client) {
        load(client);
        if (client == null || client.player == null) return;
        playTicks++;
        flush();
        scanScreenshots(client);
    }

    private static long shotScanAt = 0L;
    private static String lastShotName = null;

    private static void scanScreenshots(MinecraftClient client) {
        long now = System.currentTimeMillis();
        if (now - shotScanAt < 2000L) return;
        shotScanAt = now;

        try {
            Path dir = client.runDirectory.toPath().resolve("screenshots");
            if (!Files.isDirectory(dir)) return;

            Path newest = null;
            long newestTime = 0L;
            try (var stream = Files.list(dir)) {
                for (Path path : (Iterable<Path>) stream::iterator) {
                    String name = path.getFileName().toString().toLowerCase();
                    if (!name.endsWith(".png")) continue;
                    long modified = Files.getLastModifiedTime(path).toMillis();
                    if (modified > newestTime) {
                        newestTime = modified;
                        newest = path;
                    }
                }
            }

            if (newest == null) return;
            String name = newest.getFileName().toString();
            if (lastShotName == null) {
                lastShotName = name;
                return;
            }
            if (!name.equals(lastShotName)) {
                lastShotName = name;
                addScreenshot(name);
                if (on("screenshotuploader")) FemboyUploader.upload(client, newest);
            }
        } catch (Throwable ignored) {
        }
    }

    public static void onChatMessage(String message) {
        CHAT.add(message);
        if (CHAT.size() > 100) CHAT.remove(0);
    }

    public static void onGameMessage(String message) {
        onChatMessage(message);
        if (!on("worldeditcui") || message == null) return;

        String lower = message.toLowerCase();
        java.util.regex.Matcher matcher = TRIPLE.matcher(message);
        if (!matcher.find()) return;

        int[] position;
        try {
            position = new int[]{
                    Integer.parseInt(matcher.group(1)),
                    Integer.parseInt(matcher.group(2)),
                    Integer.parseInt(matcher.group(3))
            };
        } catch (Exception ignored) {
            return;
        }

        boolean second = lower.contains("second") || lower.contains("pos2") || lower.contains("position 2");
        boolean first = lower.contains("first") || lower.contains("pos1") || lower.contains("position 1");

        if (second || (!first && wePos1 != null)) {
            wePos2 = position;
        } else {
            wePos1 = position;
            if (second) wePos2 = null;
        }
    }

    public static String worldEditLabel() {
        if (wePos1 == null && wePos2 == null) return null;
        StringBuilder out = new StringBuilder();
        if (wePos1 != null) out.append("1 ").append(wePos1[0]).append(" ").append(wePos1[1])
                .append(" ").append(wePos1[2]);
        if (wePos2 != null) {
            if (out.length() > 0) out.append("  ");
            out.append("2 ").append(wePos2[0]).append(" ").append(wePos2[1])
                    .append(" ").append(wePos2[2]);
        }
        return out.toString();
    }

    public static void clearWorldEdit() {
        wePos1 = null;
        wePos2 = null;
    }

    public static List<String> chat() {
        return CHAT;
    }

    public static List<String> screenshots() {
        return SCREENSHOTS;
    }

    public static void addScreenshot(String name) {
        SCREENSHOTS.add(name);
        if (SCREENSHOTS.size() > 12) SCREENSHOTS.remove(0);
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
        if (optBool("playtime", "seconds")) return String.format("%02d:%02d", minutes, secs);
        return String.format("%dm", minutes);
    }

    public static long stopwatchMs() {
        return stopwatchAccumulatedMs + (stopwatchRunning ? System.currentTimeMillis() - stopwatchStartedAt : 0L);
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

    public static void startStopwatch() {
        if (stopwatchRunning) return;
        stopwatchStartedAt = System.currentTimeMillis();
        stopwatchRunning = true;
        save();
    }

    public static void stopStopwatch() {
        if (!stopwatchRunning) return;
        stopwatchAccumulatedMs = stopwatchMs();
        stopwatchRunning = false;
        save();
    }

    public static void resetStopwatch() {
        stopwatchRunning = false;
        stopwatchAccumulatedMs = 0L;
        stopwatchStartedAt = 0L;
        save();
    }

    public static boolean stopwatchRunning() {
        return stopwatchRunning;
    }

    public static boolean isZoomHeld() {
        return zoomHeld;
    }

    public static void setZoomState(boolean value) {
        zoomHeld = value;
    }

    public static String stopwatchLabel() {
        long ms = stopwatchMs();
        long totalSeconds = ms / 1000L;
        long minutes = totalSeconds / 60L;
        long seconds = totalSeconds % 60L;
        long tenths = (ms % 1000L) / 100L;
        return String.format("%02d:%02d.%d", minutes, seconds, tenths);
    }

    // ------------------------------------------------------------------ persistence

    public static void load(MinecraftClient client) {
        if (loaded || client == null) return;
        loaded = true;

        try {
            configPath = client.runDirectory.toPath().resolve("config").resolve("femboy-companion.properties");
            if (!Files.exists(configPath)) {
                if (optBool("stopwatch", "autostart")) {
                    stopwatchStartedAt = System.currentTimeMillis();
                    stopwatchRunning = true;
                }
                return;
            }

            Properties props = new Properties();
            try (InputStream in = Files.newInputStream(configPath)) {
                props.load(in);
            }

            for (Module module : MODULES.values()) {
                String raw = props.getProperty("module." + module.id + ".enabled");
                if (raw == null) raw = props.getProperty("module." + module.id);
                if (raw != null) module.enabled = Boolean.parseBoolean(raw);

                for (Opt opt : module.opts) {
                    String value = props.getProperty("opt." + module.id + "." + opt.key);
                    if (value != null) opt.value = value;
                }
            }

            pauseInMenu = Boolean.parseBoolean(props.getProperty("menu.pause", "false"));
            themeId = props.getProperty("ui.theme", themeId);
            FemboyTheme.set(themeId);

            stopwatchAccumulatedMs = parseLong(props.getProperty("stopwatch.ms"), 0L);
            hudInfoX = parseInt(props.getProperty("hud.info.x"), 0);
            hudInfoY = parseInt(props.getProperty("hud.info.y"), 0);
            hudCardsX = parseInt(props.getProperty("hud.cards.x"), 0);
            hudCardsY = parseInt(props.getProperty("hud.cards.y"), 0);
            if (optBool("stopwatch", "autostart") && !stopwatchRunning) {
                stopwatchStartedAt = System.currentTimeMillis();
                stopwatchRunning = true;
            }

            WAYPOINTS.clear();
            int count = parseInt(props.getProperty("waypoints.count"), 0);
            for (int i = 0; i < count; i++) {
                String prefix = "waypoint." + i + ".";
                String name = props.getProperty(prefix + "name", "W" + (i + 1));
                double x = parseDouble(props.getProperty(prefix + "x"), 0.0);
                double y = parseDouble(props.getProperty(prefix + "y"), 0.0);
                double z = parseDouble(props.getProperty(prefix + "z"), 0.0);
                WAYPOINTS.add(new Waypoint(name, x, y, z));
            }
        } catch (Exception ignored) {
        }
    }

    public static void save() {
        if (configPath == null) return;
        try {
            Files.createDirectories(configPath.getParent());
            Properties props = new Properties();
            for (Module module : MODULES.values()) {
                props.setProperty("module." + module.id + ".enabled", Boolean.toString(module.enabled));
                for (Opt opt : module.opts) {
                    props.setProperty("opt." + module.id + "." + opt.key, opt.value);
                }
            }
            props.setProperty("menu.pause", Boolean.toString(pauseInMenu));
            props.setProperty("ui.theme", FemboyTheme.currentId());
            props.setProperty("stopwatch.ms", Long.toString(stopwatchAccumulatedMs));
            props.setProperty("hud.info.x", Integer.toString(hudInfoX));
            props.setProperty("hud.info.y", Integer.toString(hudInfoY));
            props.setProperty("hud.cards.x", Integer.toString(hudCardsX));
            props.setProperty("hud.cards.y", Integer.toString(hudCardsY));

            props.setProperty("waypoints.count", Integer.toString(WAYPOINTS.size()));
            for (int i = 0; i < WAYPOINTS.size(); i++) {
                Waypoint waypoint = WAYPOINTS.get(i);
                String prefix = "waypoint." + i + ".";
                props.setProperty(prefix + "name", waypoint.name);
                props.setProperty(prefix + "x", Double.toString(waypoint.x));
                props.setProperty(prefix + "y", Double.toString(waypoint.y));
                props.setProperty(prefix + "z", Double.toString(waypoint.z));
            }

            try (OutputStream out = Files.newOutputStream(configPath)) {
                props.store(out, "Femboy Client Companion " + VERSION);
            }
        } catch (Exception ignored) {
        }
    }

    public static void setTheme(MinecraftClient client, String id) {
        FemboyTheme.set(id);
        themeId = id;
        save();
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

    private static double parseDouble(String value, double fallback) {
        try {
            return Double.parseDouble(value);
        } catch (Exception ignored) {
            return fallback;
        }
    }
}
