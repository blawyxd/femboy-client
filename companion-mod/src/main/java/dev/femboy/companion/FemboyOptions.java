package dev.femboy.companion;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.option.Perspective;
import net.minecraft.client.option.SimpleOption;
import net.minecraft.particle.ParticlesMode;

import java.util.HashMap;
import java.util.Map;

/**
 * Applies module state to real client options and restores the previous values when a
 * module is switched off, so nothing leaks into the user's normal settings.
 */
public final class FemboyOptions {
    private static final Map<String, String> SAVED = new HashMap<>();

    private static Perspective savedPerspective = null;
    private static boolean freelooking = false;
    private static boolean snapEnabled = false;
    private static float snapYaw = 0.0F;
    private static float snapPitch = 0.0F;

    private FemboyOptions() {}

    public static void onToggle(String id, boolean enabled, MinecraftClient client) {
        if (!enabled) restore(id, client);
        apply(client);
    }

    public static void onOption(String id, String key, MinecraftClient client) {
        if (id.equals("packorganizer") && key.equals("disable")) {
            disableAllPacks(client);
            return;
        }
        apply(client);
    }

    public static void apply(MinecraftClient client) {
        if (client == null || client.options == null) return;

        // ---- Lighting -------------------------------------------------------
        if (FemboySettings.on("lighting")) {
            save("gamma", String.valueOf(client.options.getGamma().getValue()));
            save("ao", String.valueOf(client.options.getAo().getValue()));
            int brightness = FemboySettings.optInt("lighting", "gamma");
            double gamma = brightness <= 50
                    ? (brightness / 50.0) * 0.5
                    : 0.5 + ((brightness - 50) / 50.0) * 15.5;
            setD(client.options.getGamma(), gamma);
            setB(client.options.getAo(), FemboySettings.optBool("lighting", "ao"));
        } else {
            restoreKey("gamma", () -> setD(client.options.getGamma(),
                    parseDouble(SAVED.get("gamma"), 0.5)));
            restoreKey("ao", () -> setB(client.options.getAo(),
                    Boolean.parseBoolean(SAVED.getOrDefault("ao", "true"))));
        }

        // ---- Hurt cam -------------------------------------------------------
        if (FemboySettings.on("hurtcam")) {
            save("tilt", String.valueOf(client.options.getDamageTiltStrength().getValue()));
            setD(client.options.getDamageTiltStrength(),
                    FemboySettings.optInt("hurtcam", "strength") / 100.0);
        } else {
            restoreKey("tilt", () -> setD(client.options.getDamageTiltStrength(),
                    parseDouble(SAVED.get("tilt"), 1.0)));
        }

        // ---- FOV ------------------------------------------------------------
        if (FemboySettings.on("fov") && !FemboySettings.isZoomHeld() && !freelooking) {
            save("fov", String.valueOf(client.options.getFov().getValue()));
            setI(client.options.getFov(), FemboySettings.optInt("fov", "value"));
        } else if (!FemboySettings.isZoomHeld() && !freelooking) {
            restoreKey("fov", () -> setI(client.options.getFov(),
                    parseInt(SAVED.get("fov"), 90)));
        }

        // ---- Motion blur ----------------------------------------------------
        if (FemboySettings.on("motionblur")) {
            save("distortion", String.valueOf(client.options.getDistortionEffectScale().getValue()));
            setD(client.options.getDistortionEffectScale(),
                    FemboySettings.optInt("motionblur", "amount") / 100.0);
        } else {
            restoreKey("distortion", () -> setD(client.options.getDistortionEffectScale(),
                    parseDouble(SAVED.get("distortion"), 1.0)));
        }

        // ---- 2D items -------------------------------------------------------
        if (FemboySettings.on("2ditems")) {
            save("leaves", String.valueOf(client.options.getCutoutLeaves().getValue()));
            setB(client.options.getCutoutLeaves(), true);
        } else {
            restoreKey("leaves", () -> setB(client.options.getCutoutLeaves(),
                    Boolean.parseBoolean(SAVED.getOrDefault("leaves", "true"))));
        }

        // ---- 3D skins -------------------------------------------------------
        if (FemboySettings.on("3dskins")) {
            save("shadows", String.valueOf(client.options.getEntityShadows().getValue()));
            setB(client.options.getEntityShadows(), true);
        } else {
            restoreKey("shadows", () -> setB(client.options.getEntityShadows(),
                    Boolean.parseBoolean(SAVED.getOrDefault("shadows", "true"))));
        }

        // ---- Item physics ---------------------------------------------------
        if (FemboySettings.on("itemphysics")) {
            save("bob", String.valueOf(client.options.getBobView().getValue()));
            setB(client.options.getBobView(), false);
        } else {
            restoreKey("bob", () -> setB(client.options.getBobView(),
                    Boolean.parseBoolean(SAVED.getOrDefault("bob", "true"))));
        }

        // ---- Glint ----------------------------------------------------------
        if (FemboySettings.on("glint")) {
            save("glintStrength", String.valueOf(client.options.getGlintStrength().getValue()));
            save("glintSpeed", String.valueOf(client.options.getGlintSpeed().getValue()));
            setD(client.options.getGlintStrength(),
                    FemboySettings.optInt("glint", "strength") / 100.0);
            setD(client.options.getGlintSpeed(),
                    FemboySettings.optInt("glint", "speed") / 100.0);
        } else {
            restoreKey("glintStrength", () -> setD(client.options.getGlintStrength(),
                    parseDouble(SAVED.get("glintStrength"), 1.0)));
            restoreKey("glintSpeed", () -> setD(client.options.getGlintSpeed(),
                    parseDouble(SAVED.get("glintSpeed"), 1.0)));
        }

        // ---- Particles ------------------------------------------------------
        if (FemboySettings.on("particles")) {
            save("particles", client.options.getParticles().getValue().name());
            String mode = FemboySettings.optStr("particles", "mode");
            ParticlesMode target = switch (mode) {
                case "decreased" -> ParticlesMode.DECREASED;
                case "minimal" -> ParticlesMode.MINIMAL;
                default -> ParticlesMode.ALL;
            };
            if (client.options.getParticles().getValue() != target) {
                client.options.getParticles().setValue(target);
            }
        } else {
            restoreKey("particles", () -> {
                try {
                    ParticlesMode mode = ParticlesMode.valueOf(
                            SAVED.getOrDefault("particles", "ALL"));
                    if (client.options.getParticles().getValue() != mode) {
                        client.options.getParticles().setValue(mode);
                    }
                } catch (Exception ignored) {
                }
            });
        }

        // ---- Fog ------------------------------------------------------------
        if (FemboySettings.on("fog")) {
            save("view", String.valueOf(client.options.getViewDistance().getValue()));
            setI(client.options.getViewDistance(), FemboySettings.optInt("fog", "distance"));
        } else {
            restoreKey("view", () -> setI(client.options.getViewDistance(),
                    parseInt(SAVED.get("view"), 12)));
        }

        // ---- Sounds ---------------------------------------------------------
        if (FemboySettings.on("bettersounds")) {
            save("directional", String.valueOf(client.options.getDirectionalAudio().getValue()));
            save("subtitles", String.valueOf(client.options.getShowSubtitles().getValue()));
            setB(client.options.getDirectionalAudio(), true);
            setB(client.options.getShowSubtitles(), FemboySettings.optBool("bettersounds", "subtitles"));
        } else {
            restoreKey("directional", () -> setB(client.options.getDirectionalAudio(),
                    Boolean.parseBoolean(SAVED.getOrDefault("directional", "false"))));
            restoreKey("subtitles", () -> setB(client.options.getShowSubtitles(),
                    Boolean.parseBoolean(SAVED.getOrDefault("subtitles", "false"))));
        }

        // ---- Scrollable tooltips -------------------------------------------
        if (FemboySettings.on("scrollabletooltips")) {
            save("guiscale", String.valueOf(client.options.getGuiScale().getValue()));
            setI(client.options.getGuiScale(), FemboySettings.optInt("scrollabletooltips", "scale"));
        } else {
            restoreKey("guiscale", () -> setI(client.options.getGuiScale(),
                    parseInt(SAVED.get("guiscale"), 0)));
        }

        // ---- Weather / time -------------------------------------------------
        if (client.world != null) {
            if (FemboySettings.on("weather")) {
                String mode = FemboySettings.optStr("weather", "mode");
                float rain = mode.equals("rain") || mode.equals("thunder") ? 1.0F : 0.0F;
                float thunder = mode.equals("thunder") ? 1.0F : 0.0F;
                if (Math.abs(client.world.getRainGradient(1.0F) - rain) > 0.01F) {
                    client.world.setRainGradient(rain);
                }
                if (Math.abs(client.world.getThunderGradient(1.0F) - thunder) > 0.01F) {
                    client.world.setThunderGradient(thunder);
                }
            }

            if (FemboySettings.on("time")) {
                long ticks = switch (FemboySettings.optStr("time", "mode")) {
                    case "sunrise" -> 23000L;
                    case "sunset" -> 12000L;
                    case "midnight" -> 18000L;
                    case "custom" -> FemboySettings.optInt("time", "ticks");
                    default -> 6000L;
                };
                long current = client.world.getTimeOfDay() % 24000L;
                if (Math.abs(current - ticks) > 20L) {
                    client.world.setTime(ticks, ticks, false);
                }
            }
        }

        applyTabVisibility(client);
    }

    public static void applyTabVisibility(MinecraftClient client) {
        if (client == null || client.inGameHud == null) return;
        boolean hide = FemboySettings.on("tabeditor")
                && FemboySettings.optBool("tabeditor", "always")
                && FemboySettings.optBool("tabeditor", "hidevanilla");
        try {
            client.inGameHud.getPlayerListHud().setVisible(!hide);
        } catch (Throwable ignored) {
        }
    }

    public static void tickZoom(MinecraftClient client, boolean zoomPressed) {
        if (client == null || client.options == null) return;

        int level = FemboySettings.optInt("zoom", "level");
        if (zoomPressed && !FemboySettings.isZoomHeld()) {
            save("zoomFov", String.valueOf(client.options.getFov().getValue()));
            setI(client.options.getFov(), level);
            FemboySettings.setZoomState(true);
        } else if (!zoomPressed && FemboySettings.isZoomHeld()) {
            int restore = FemboySettings.on("fov")
                    ? FemboySettings.optInt("fov", "value")
                    : parseInt(SAVED.get("zoomFov"), 90);
            setI(client.options.getFov(), restore);
            FemboySettings.setZoomState(false);
        }
    }

    public static void tickFreelook(MinecraftClient client, boolean pressed) {
        if (client == null || client.options == null || client.player == null) return;
        boolean toggleMode = FemboySettings.optStr("freelook", "mode").equals("toggle");

        if (toggleMode) {
            if (pressed && !freelooking) setFreelook(client, true);
            else if (pressed && freelooking) setFreelook(client, false);
        } else {
            if (pressed && !freelooking) setFreelook(client, true);
            if (!pressed && freelooking) setFreelook(client, false);
        }
    }

    private static void setFreelook(MinecraftClient client, boolean active) {
        freelooking = active;
        if (active) {
            savedPerspective = client.options.getPerspective();
            client.options.setPerspective(Perspective.THIRD_PERSON_BACK);
        } else if (savedPerspective != null) {
            client.options.setPerspective(savedPerspective);
            savedPerspective = null;
        }
    }

    public static boolean freelooking() {
        return freelooking;
    }

    public static void tickSnaplook(MinecraftClient client, boolean pressed) {
        if (client == null || client.player == null) return;
        boolean toggleMode = FemboySettings.optStr("snaplook", "mode").equals("toggle");

        if (toggleMode) {
            if (pressed) {
                if (!snapEnabled) {
                    snapYaw = client.player.getYaw();
                    snapPitch = client.player.getPitch();
                    snapEnabled = true;
                } else {
                    snapEnabled = false;
                }
            }
        } else {
            if (pressed && !snapEnabled) {
                snapYaw = client.player.getYaw();
                snapPitch = client.player.getPitch();
                snapEnabled = true;
            } else if (!pressed && snapEnabled) {
                client.player.setYaw(snapYaw);
                client.player.setPitch(snapPitch);
                snapEnabled = false;
            }
        }

        if (snapEnabled) {
            client.player.setYaw(snapYaw + 180.0F);
            client.player.setPitch(snapPitch);
        }
    }

    public static void disableAllPacks(MinecraftClient client) {
        if (client == null || client.options == null) return;
        try {
            client.options.resourcePacks.clear();
            client.options.incompatibleResourcePacks.clear();
            client.reloadResources();
        } catch (Throwable ignored) {
        }
    }

    private static void save(String key, String value) {
        SAVED.putIfAbsent(key, value);
    }

    private static void restoreKey(String key, Runnable action) {
        if (!SAVED.containsKey(key)) return;
        try {
            action.run();
        } catch (Exception ignored) {
        }
        SAVED.remove(key);
    }

    private static void restore(String id, MinecraftClient client) {
        if (id.equals("freelook") && freelooking && client != null) setFreelook(client, false);
        if (id.equals("togglesneak") && client != null && client.options != null) {
            try {
                client.options.sneakKey.setPressed(false);
            } catch (Throwable ignored) {
            }
        }
        if (id.equals("snaplook") && snapEnabled && client != null && client.player != null) {
            client.player.setYaw(snapYaw);
            client.player.setPitch(snapPitch);
            snapEnabled = false;
        }
    }

    private static void setD(SimpleOption<Double> option, double value) {
        if (Math.abs(option.getValue() - value) > 1.0E-5) option.setValue(value);
    }

    private static void setB(SimpleOption<Boolean> option, boolean value) {
        if (option.getValue() != value) option.setValue(value);
    }

    private static void setI(SimpleOption<Integer> option, int value) {
        if (!option.getValue().equals(value)) option.setValue(value);
    }

    private static int parseInt(String value, int fallback) {
        try {
            return Integer.parseInt(value);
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
