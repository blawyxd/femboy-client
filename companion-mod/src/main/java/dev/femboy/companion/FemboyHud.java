package dev.femboy.companion;

import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.network.PlayerListEntry;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.TntEntity;
import net.minecraft.entity.boss.BossBar;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.item.ItemStack;
import net.minecraft.scoreboard.Scoreboard;
import net.minecraft.scoreboard.ScoreboardDisplaySlot;
import net.minecraft.scoreboard.ScoreboardEntry;
import net.minecraft.scoreboard.ScoreboardObjective;
import net.minecraft.util.Identifier;
import net.minecraft.util.hit.BlockHitResult;
import net.minecraft.util.hit.EntityHitResult;
import net.minecraft.util.math.Box;
import net.minecraft.world.World;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;

public final class FemboyHud {
    private static final String MOD_ID = "femboy-companion";

    private static final List<Long> LEFT_CLICKS = new ArrayList<>();
    private static final List<Long> RIGHT_CLICKS = new ArrayList<>();
    private static boolean lastAttack = false;
    private static boolean lastUse = false;

    private static long lastHitAt = 0L;
    private static int combo = 0;
    private static double lastReach = 0.0;
    private static long lastReachAt = 0L;
    private static long hitMarkerAt = 0L;

    private static java.lang.reflect.Field bossBarField = null;
    private static boolean bossBarResolved = false;

    private static java.lang.reflect.Method fpsMethod;
    private static boolean fpsResolved;
    private static String fpsValue = "?";

    private static final List<String> TEAM_COLOURS = List.of(
            "\u00A7c", "\u00A79", "\u00A7e", "\u00A7a", "\u00A7b", "\u00A7d", "\u00A7f", "\u00A78");

    private FemboyHud() {}

    // ------------------------------------------------------------------ setup

    public static void register() {
        HudElementRegistry.replaceElement(VanillaHudElements.CROSSHAIR, element -> (ctx, delta) -> {
            MinecraftClient client = MinecraftClient.getInstance();
            if (FemboySettings.on("crosshair") && client.player != null && !client.options.hudHidden) {
                drawCrosshair(ctx, client);
            } else {
                element.render(ctx, delta);
            }
        });

        HudElementRegistry.replaceElement(VanillaHudElements.SCOREBOARD, element -> (ctx, delta) -> {
            MinecraftClient client = MinecraftClient.getInstance();
            if (FemboySettings.on("scoreboard") && client.player != null) {
                drawScoreboard(ctx, client);
            } else {
                element.render(ctx, delta);
            }
        });

        HudElementRegistry.replaceElement(VanillaHudElements.PLAYER_LIST, element -> (ctx, delta) -> {
            MinecraftClient client = MinecraftClient.getInstance();
            if (FemboySettings.on("tabeditor")) {
                drawTabList(ctx, client);
            } else {
                element.render(ctx, delta);
            }
        });

        HudElementRegistry.replaceElement(VanillaHudElements.BOSS_BAR, element -> (ctx, delta) -> {
            MinecraftClient client = MinecraftClient.getInstance();
            if (FemboySettings.on("bossbar") && client.player != null && drawBossBars(ctx, client)) {
            } else {
                element.render(ctx, delta);
            }
        });

        HudElementRegistry.addLast(Identifier.of(MOD_ID, "overlay"), (ctx, delta) -> {
            render(ctx, MinecraftClient.getInstance());
        });
    }

    // ------------------------------------------------------------------ tick

    public static void tick(MinecraftClient client) {
        FemboySettings.tick(client);
        if (client == null || client.player == null) return;

        if (FemboySettings.on("togglesprint")) {
            boolean movingForward = client.options.forwardKey.isPressed();
            boolean canSprint = !client.player.isSneaking() && !client.player.isUsingItem() && movingForward;
            if (canSprint) client.player.setSprinting(true);
        }

        if (FemboySettings.on("togglesneak")) {
            client.options.sneakKey.setPressed(true);
        }

        boolean attack = client.options.attackKey.isPressed();
        boolean use = client.options.useKey.isPressed();
        long now = System.currentTimeMillis();

        if (attack && !lastAttack) {
            LEFT_CLICKS.add(now);
            registerHit(client, now);
        }
        if (use && !lastUse) RIGHT_CLICKS.add(now);
        lastAttack = attack;
        lastUse = use;
        prune(LEFT_CLICKS, now);
        prune(RIGHT_CLICKS, now);

        FemboyOptions.tickZoom(client, FemboyCompanionClient.isZoomKeyPressed());
        FemboyOptions.tickFreelook(client, FemboyCompanionClient.isFreelookKeyPressed());
        FemboyOptions.tickSnaplook(client, FemboyCompanionClient.isSnaplookKeyPressed());
    }

    private static void registerHit(MinecraftClient client, long now) {
        if (client.player == null || client.crosshairTarget == null) return;

        if (client.crosshairTarget instanceof EntityHitResult hit) {
            lastReach = Math.sqrt(client.player.getEyePos().squaredDistanceTo(hit.getPos()));
            lastReachAt = now;
            hitMarkerAt = now;

            if (now - lastHitAt <= FemboySettings.optInt("combo", "window")) {
                combo++;
            } else {
                combo = 1;
            }
            lastHitAt = now;

            if (FemboySettings.on("hitcolor")) {
                client.particleManager.addParticle(
                        new net.minecraft.particle.DustParticleEffect(hitColour() & 0xFFFFFF, 1.2F),
                        hit.getPos().x, hit.getPos().y, hit.getPos().z, 0.0, 0.0, 0.0);
            }
        }
    }

    private static void prune(List<Long> list, long now) {
        list.removeIf(t -> now - t > 1000);
    }

    // ------------------------------------------------------------------ overlay

    public static void render(DrawContext ctx, MinecraftClient client) {
        if (client == null || client.player == null || client.options == null) return;
        if (client.options.hudHidden) return;
        if (!FemboySettings.on("hud")) return;

        FemboySettings.load(client);

        int width = client.getWindow().getScaledWidth();
        int height = client.getWindow().getScaledHeight();
        long now = System.currentTimeMillis();

        if (FemboySettings.on("saturation")) drawSaturation(ctx, width, height);
        if (FemboySettings.on("hitcolor")) drawHitMarker(ctx, client, now);
        if (FemboySettings.on("waila")) drawWaila(ctx, client);
        if (FemboySettings.on("itemcounter")) drawItemCounter(ctx, client, width, height);
        if (FemboySettings.on("hitbox")) drawTargetBracket(ctx, client);
        if (FemboySettings.on("blockoutline")) drawBlockBracket(ctx, client);

        drawInfoPanel(ctx, client, now);
        drawCards(ctx, client, width, now);
        if (FemboySettings.on("keystrokes")) drawKeystrokes(ctx, client, width, height);
        drawBadges(ctx, client, width, height);
    }

    // ------------------------------------------------------------------ panels

    private static void drawInfoPanel(DrawContext ctx, MinecraftClient client, long now) {
        List<String> lines = new ArrayList<>();
        String accent = "\u00A7d";

        if (FemboySettings.on("fps")) {
            String extra = FemboySettings.optBool("fps", "max")
                    ? " \u00A77/ " + client.options.getMaxFps().getValue()
                    : "";
            lines.add("FPS " + accent + currentFps(client) + extra);
        }
        if (FemboySettings.on("ping")) lines.add("PING " + accent + ping(client) + "ms");
        if (FemboySettings.on("memory")) {
            long used = usedMemoryMb();
            String extra = FemboySettings.optBool("memory", "max")
                    ? " \u00A77/ " + totalMemoryMb() + "MB"
                    : "MB";
            lines.add("RAM " + accent + used + extra);
        }
        if (FemboySettings.on("coords")) {
            int x = (int) Math.floor(client.player.getX());
            int y = (int) Math.floor(client.player.getY());
            int z = (int) Math.floor(client.player.getZ());
            lines.add("XYZ " + accent + x + " " + y + " " + z);
            if (FemboySettings.optBool("coords", "nether") && client.world != null) {
                int nx = (int) Math.floor(client.player.getX() / 8.0);
                int nz = (int) Math.floor(client.player.getZ() / 8.0);
                lines.add("NETHER " + accent + nx + " " + nz);
            }
        }
        if (FemboySettings.on("direction")) lines.add("FACE " + accent + directionText(client));
        if (FemboySettings.on("clock")) lines.add("TIME " + accent + clockText(client));
        if (FemboySettings.on("daycount")) {
            long day = client.world != null ? client.world.getTimeOfDay() / 24000L + 1L : 1L;
            lines.add("DAY " + accent + day);
        }
        if (FemboySettings.on("playtime")) lines.add("PLAY " + accent + FemboySettings.playtimeLabel());
        if (FemboySettings.on("server")) lines.add("SRV " + accent + serverText(client));
        if (FemboySettings.on("cps")) {
            String value = FemboySettings.optBool("cps", "separate")
                    ? LEFT_CLICKS.size() + " \u00A77| " + accent + RIGHT_CLICKS.size()
                    : String.valueOf(LEFT_CLICKS.size() + RIGHT_CLICKS.size());
            lines.add("CPS " + value);
        }

        if (lines.isEmpty()) return;

        int x = 6;
        int y = 6;
        int textWidth = 0;
        for (String line : lines) textWidth = Math.max(textWidth, client.textRenderer.getWidth(line));

        int cardWidth = textWidth + 16;
        int cardHeight = lines.size() * 10 + 12;

        FemboyDraw.card(ctx, x, y, cardWidth, cardHeight);
        ctx.fillGradient(x + 8, y + 6, x + 8 + (int) ((cardWidth - 16) * pulse(now)), y + 7,
                FemboyTheme.accent(0xFF), FemboyTheme.accent2(0x33));

        int lineY = y + 6;
        for (String line : lines) {
            ctx.drawTextWithShadow(client.textRenderer, line, x + 7, lineY, FemboyTheme.text());
            lineY += 10;
        }
    }

    private static void drawCards(DrawContext ctx, MinecraftClient client, int screenWidth, long now) {
        List<List<String>> cards = new ArrayList<>();
        List<Integer> accents = new ArrayList<>();

        if (FemboySettings.on("uhc")) {
            List<String> lines = new ArrayList<>();
            String heart = "\u00A7c\u2764 \u00A7f" + trim(client.player.getHealth());
            if (FemboySettings.optBool("uhc", "absorption") && client.player.getAbsorptionAmount() > 0.0F) {
                heart += " \u00A77(+" + trim(client.player.getAbsorptionAmount()) + ")";
            }
            lines.add(heart);
            lines.add("\u00A7e\u25CF \u00A7f" + client.player.getHungerManager().getFoodLevel());
            cards.add(lines);
            accents.add(0xFFFF7B9A);
        }

        if (FemboySettings.on("armor")) {
            List<String> lines = new ArrayList<>();
            addArmor(lines, client, EquipmentSlot.HEAD);
            addArmor(lines, client, EquipmentSlot.CHEST);
            addArmor(lines, client, EquipmentSlot.LEGS);
            addArmor(lines, client, EquipmentSlot.FEET);
            if (!lines.isEmpty()) {
                cards.add(lines);
                accents.add(0xFF9BE8FF);
            }
        }

        if (FemboySettings.on("potions")) {
            List<String> lines = new ArrayList<>();
            int max = FemboySettings.optInt("potions", "max");
            for (StatusEffectInstance effect : client.player.getStatusEffects()) {
                String name = effect.getEffectType().value().getName().getString();
                String colour = effect.getDuration() > 0 && effect.getDuration() < 200 ? "\u00A7c" : "\u00A7f";
                lines.add(colour + name + roman(effect.getAmplifier()) + " \u00A77"
                        + durationLabel(effect.getDuration()));
                if (lines.size() >= max) break;
            }
            if (!lines.isEmpty()) {
                cards.add(lines);
                accents.add(0xFFC9A0FF);
            }
        }

        if (FemboySettings.on("cooldowns")) {
            List<String> lines = new ArrayList<>();
            ItemStack stack = client.player.getInventory().getSelectedStack();
            if (!stack.isEmpty() && client.player.getItemCooldownManager().isCoolingDown(stack)) {
                float progress = client.player.getItemCooldownManager().getCooldownProgress(stack, 0.0F);
                int percent = Math.round((1.0F - progress) * 100.0F);
                lines.add("\u00A7f" + stack.getName().getString() + " \u00A7d" + percent + "%");
                cards.add(lines);
                accents.add(0xFFFFB3E6);
            }
        }

        if (FemboySettings.on("tnt") && client.world != null) {
            double fuse = nearestTntFuse(client);
            if (fuse >= 0.0) {
                boolean warn = fuse <= FemboySettings.optInt("tnt", "warn");
                List<String> lines = new ArrayList<>();
                lines.add((warn ? "\u00A7c\u00A7l" : "\u00A7f") + "TNT " + String.format("%.1fs", fuse));
                cards.add(lines);
                accents.add(warn ? 0xFFFF4D4D : 0xFFFFA94D);
            }
        }

        if (FemboySettings.on("reach") && now - lastReachAt <= FemboySettings.optInt("reach", "decay") * 1000L) {
            List<String> lines = new ArrayList<>();
            lines.add("\u00A77Reach \u00A7f" + String.format("%.2f", lastReach));
            cards.add(lines);
            accents.add(0xFFF0E68C);
        }

        if (FemboySettings.on("combo") && now - lastHitAt <= FemboySettings.optInt("combo", "window") && combo > 0) {
            List<String> lines = new ArrayList<>();
            lines.add("\u00A7d\u2694 \u00A7f" + combo + "x");
            cards.add(lines);
            accents.add(0xFFFF8AC9);
        }

        if (FemboySettings.on("teamview")) {
            List<String> lines = teamLines(client);
            if (!lines.isEmpty()) {
                cards.add(lines);
                accents.add(0xFF74E0A0);
            }
        }

        if (FemboySettings.on("waypoints") && client.world != null) {
            List<String> lines = new ArrayList<>();
            double range = FemboySettings.optDouble("waypoints", "range");
            for (FemboySettings.Waypoint waypoint : FemboySettings.waypoints()) {
                double distance = Math.sqrt(sq(client.player.getX() - waypoint.x)
                        + sq(client.player.getY() - waypoint.y)
                        + sq(client.player.getZ() - waypoint.z));
                if (distance > range) continue;
                lines.add("\u00A7d\u25C6 \u00A7f" + waypoint.name + " \u00A77" + (int) distance + "m");
                if (lines.size() >= 5) break;
            }
            if (!lines.isEmpty()) {
                cards.add(lines);
                accents.add(0xFFC9A0FF);
            }
        }

        if (FemboySettings.on("worldeditcui")) {
            String label = FemboySettings.worldEditLabel();
            if (label != null) {
                List<String> lines = new ArrayList<>();
                for (String part : label.split("  ")) {
                    lines.add("\u00A7d\u25A0 \u00A7f" + part);
                }
                cards.add(lines);
                accents.add(0xFF7BD8FF);
            }
        }

        if (FemboySettings.on("packdisplay") && client.options != null) {
            List<String> lines = new ArrayList<>();
            for (String pack : client.options.resourcePacks) {
                String name = pack;
                if (name.startsWith("file/")) name = name.substring(5);
                if (!FemboySettings.optBool("packdisplay", "full") && name.length() > 14) {
                    name = name.substring(0, 14) + "...";
                }
                lines.add("\u00A77\u25AA \u00A7f" + name);
                if (lines.size() >= 4) break;
            }
            if (!lines.isEmpty()) {
                cards.add(lines);
                accents.add(0xFFFFD98A);
            }
        }

        if (FemboySettings.on("replay")) {
            List<String> lines = new ArrayList<>();
            lines.add("\u00A7c\u25CF REC \u00A77" + FemboySettings.playtimeLabel());
            cards.add(lines);
            accents.add(0xFFFF5D5D);
        }

        if (FemboySettings.on("screenshotuploader") && !FemboySettings.screenshots().isEmpty()) {
            List<String> lines = new ArrayList<>();
            List<String> shots = FemboySettings.screenshots();
            lines.add("\u00A7d\u25A3 \u00A7f" + shots.get(shots.size() - 1));
            cards.add(lines);
            accents.add(0xFF9BE8FF);
        }

        int right = screenWidth - 6;
        int y = 6;
        for (int i = 0; i < cards.size(); i++) {
            List<String> lines = cards.get(i);
            int textWidth = 0;
            for (String line : lines) textWidth = Math.max(textWidth, client.textRenderer.getWidth(line));
            int cardWidth = textWidth + 14;
            int cardHeight = lines.size() * 10 + 8;
            int x = right - cardWidth;

            FemboyDraw.rounded(ctx, x, y, cardWidth, cardHeight, 8, FemboyTheme.panel(0xD0));
            ctx.fill(x + 8, y, x + cardWidth - 8, y + 1, accents.get(i));
            FemboyDraw.roundedOutline(ctx, x, y, cardWidth, cardHeight, 8,
                    FemboyTheme.withAlpha(accents.get(i), 0x44));

            int lineY = y + 5;
            for (String line : lines) {
                ctx.drawTextWithShadow(client.textRenderer, line, x + 7, lineY, FemboyTheme.text());
                lineY += 10;
            }
            y += cardHeight + 5;
        }
    }

    private static void drawBadges(DrawContext ctx, MinecraftClient client, int width, int height) {
        List<String> active = new ArrayList<>();
        if (FemboySettings.on("togglesprint")) active.add("Sprint");
        if (FemboySettings.on("togglesneak")) active.add("Sneak");
        if (FemboySettings.on("fov")) active.add("FOV " + FemboySettings.optInt("fov", "value"));
        if (FemboySettings.isZoomHeld()) active.add("Zoom");
        if (FemboyOptions.freelooking()) active.add("Freelook");
        if (FemboySettings.on("replay")) active.add("Rec");
        if (FemboySettings.on("autotext")) active.add("Auto");
        if (active.isEmpty()) return;

        String text = String.join("  \u00A78\u2502  \u00A7d", active);
        int textWidth = client.textRenderer.getWidth(text);
        FemboyDraw.rounded(ctx, width - textWidth - 16, height - 18, textWidth + 10, 13, 6,
                FemboyTheme.panel(0xC0));
        ctx.drawTextWithShadow(client.textRenderer, "\u00A7d" + text, width - textWidth - 11, height - 15,
                FemboyTheme.text());
    }

    // ------------------------------------------------------------------ special hud

    private static void drawCrosshair(DrawContext ctx, MinecraftClient client) {
        int cx = client.getWindow().getScaledWidth() / 2;
        int cy = client.getWindow().getScaledHeight() / 2;
        int size = FemboySettings.optInt("crosshair", "size");
        int gap = FemboySettings.optInt("crosshair", "gap");

        int color = FemboyTheme.accent(0xEE);
        ctx.fill(cx - gap - size, cy, cx - gap, cy + 1, color);
        ctx.fill(cx + gap + 1, cy, cx + gap + 1 + size, cy + 1, color);
        ctx.fill(cx, cy - gap - size, cx + 1, cy - gap, color);
        ctx.fill(cx, cy + gap + 1, cx + 1, cy + gap + 1 + size, color);
        if (FemboySettings.optBool("crosshair", "dot")) {
            ctx.fill(cx - 1, cy - 1, cx + 1, cy + 1, FemboyTheme.accent2(0xFF));
        }
    }

    private static void drawHitMarker(DrawContext ctx, MinecraftClient client, long now) {
        if (now - hitMarkerAt > 220L) return;
        int cx = client.getWindow().getScaledWidth() / 2;
        int cy = client.getWindow().getScaledHeight() / 2;
        int color = hitColour();
        int size = 4;

        ctx.fill(cx - 7 - size, cy - 7 - size, cx - 7, cy - 7, color);
        ctx.fill(cx + 7, cy - 7 - size, cx + 7 + size, cy - 7, color);
        ctx.fill(cx - 7 - size, cy + 7, cx - 7, cy + 7 + size, color);
        ctx.fill(cx + 7, cy + 7, cx + 7 + size, cy + 7 + size, color);
    }

    private static int hitColour() {
        return switch (FemboySettings.optStr("hitcolor", "colour")) {
            case "pink" -> 0xFFFF6FB1;
            case "red" -> 0xFFFF4444;
            case "orange" -> 0xFFFF9A3C;
            case "yellow" -> 0xFFFFE066;
            case "green" -> 0xFF6BE38A;
            case "cyan" -> 0xFF57D8FF;
            case "violet" -> 0xFFB07CFF;
            default -> FemboyTheme.accent();
        };
    }

    private static void drawSaturation(DrawContext ctx, int width, int height) {
        int strength = FemboySettings.optInt("saturation", "strength");
        if (strength <= 0) return;
        int alpha = Math.min(90, strength);
        ctx.fill(0, 0, width, height, FemboyTheme.withAlpha(0xFFFF2F7F, alpha));
        ctx.fill(0, 0, width, height / 2, FemboyTheme.withAlpha(0xFF00C2FF, alpha / 3));
    }

    private static void drawWaila(DrawContext ctx, MinecraftClient client) {
        if (client.crosshairTarget == null) return;
        String text = null;

        if (client.crosshairTarget instanceof BlockHitResult blockHit && client.world != null) {
            var state = client.world.getBlockState(blockHit.getBlockPos());
            text = state.getBlock().getName().getString();
        } else if (client.crosshairTarget instanceof EntityHitResult entityHit) {
            text = entityHit.getEntity().getName().getString();
            if (FemboySettings.optBool("waila", "health") && entityHit.getEntity() instanceof net.minecraft.entity.LivingEntity living) {
                text += " \u00A77" + trim(living.getHealth()) + "\u2764";
            }
        }
        if (text == null) return;

        int width = client.getWindow().getScaledWidth();
        int height = client.getWindow().getScaledHeight();
        int textWidth = client.textRenderer.getWidth(text);
        FemboyDraw.rounded(ctx, width / 2 - textWidth / 2 - 5, height / 2 + 16,
                textWidth + 10, 13, 6, FemboyTheme.panel(0xB0));
        ctx.drawTextWithShadow(client.textRenderer, text, width / 2 - textWidth / 2, height / 2 + 19,
                FemboyTheme.text());
    }

    private static void drawTargetBracket(DrawContext ctx, MinecraftClient client) {
        if (!(client.crosshairTarget instanceof EntityHitResult hit)) return;
        double range = FemboySettings.optDouble("hitbox", "range");
        if (client.player.getEyePos().squaredDistanceTo(hit.getPos()) > range * range) return;

        int cx = client.getWindow().getScaledWidth() / 2;
        int cy = client.getWindow().getScaledHeight() / 2;
        int color = FemboyTheme.accent(0xCC);
        int radius = 12;

        ctx.fill(cx - radius, cy - radius, cx - radius + 4, cy - radius + 1, color);
        ctx.fill(cx - radius, cy - radius, cx - radius + 1, cy - radius + 4, color);
        ctx.fill(cx + radius - 4, cy - radius, cx + radius, cy - radius + 1, color);
        ctx.fill(cx + radius - 1, cy - radius, cx + radius, cy - radius + 4, color);
        ctx.fill(cx - radius, cy + radius - 1, cx - radius + 4, cy + radius, color);
        ctx.fill(cx - radius, cy + radius - 4, cx - radius + 1, cy + radius, color);
        ctx.fill(cx + radius - 4, cy + radius - 1, cx + radius, cy + radius, color);
        ctx.fill(cx + radius - 1, cy + radius - 4, cx + radius, cy + radius, color);
    }

    private static void drawBlockBracket(DrawContext ctx, MinecraftClient client) {
        if (!(client.crosshairTarget instanceof BlockHitResult hit) || client.world == null) return;
        String name = client.world.getBlockState(hit.getBlockPos()).getBlock().getName().getString();
        int width = client.getWindow().getScaledWidth();
        int height = client.getWindow().getScaledHeight();
        int textWidth = client.textRenderer.getWidth(name);
        int color = FemboyTheme.accent2(0xCC);

        int left = width / 2 - textWidth / 2 - 6;
        int top = height / 2 + 32;
        ctx.fill(left, top, left + textWidth + 12, top + 1, color);
        ctx.fill(left, top + 11, left + textWidth + 12, top + 12, color);
    }

    private static void drawItemCounter(DrawContext ctx, MinecraftClient client, int width, int height) {
        ItemStack main = client.player.getMainHandStack();
        if (main.isEmpty()) return;
        int count = main.getCount();
        if (FemboySettings.optBool("itemcounter", "offhand")) {
            ItemStack off = client.player.getOffHandStack();
            if (!off.isEmpty() && off.getItem() == main.getItem()) count += off.getCount();
        }
        String text = "\u00A7f" + main.getName().getString() + " \u00A7d" + count;
        int textWidth = client.textRenderer.getWidth(text);
        FemboyDraw.rounded(ctx, width / 2 - textWidth / 2 - 5, height - 46, textWidth + 10, 12, 6,
                FemboyTheme.panel(0xA0));
        ctx.drawTextWithShadow(client.textRenderer, text, width / 2 - textWidth / 2, height - 43,
                FemboyTheme.text());
    }

    private static void drawKeystrokes(DrawContext ctx, MinecraftClient client, int width, int height) {
        int scalePercent = FemboySettings.optInt("keystrokes", "scale");
        int size = Math.max(12, 18 * scalePercent / 100);
        int gap = 2;
        int x = 6;
        int y = height - (size + gap) * 3 - 6;

        boolean forward = client.options.forwardKey.isPressed();
        boolean left = client.options.leftKey.isPressed();
        boolean back = client.options.backKey.isPressed();
        boolean right = client.options.rightKey.isPressed();

        key(ctx, client, x + size + gap, y, size, size, "W", forward);
        key(ctx, client, x, y + size + gap, size, size, "A", left);
        key(ctx, client, x + size + gap, y + size + gap, size, size, "S", back);
        key(ctx, client, x + (size + gap) * 2, y + size + gap, size, size, "D", right);

        if (FemboySettings.optBool("keystrokes", "mouse")) {
            int mouseY = y + (size + gap) * 2;
            int mouseWidth = size * 2 + gap;
            key(ctx, client, x, mouseY, mouseWidth, size, "LMB", client.options.attackKey.isPressed());
            key(ctx, client, x + mouseWidth + gap, mouseY, mouseWidth, size, "RMB",
                    client.options.useKey.isPressed());
        }
    }

    private static void key(DrawContext ctx, MinecraftClient client, int x, int y, int width, int height,
                            String label, boolean pressed) {
        int background = pressed ? FemboyTheme.accent(0xE6) : FemboyTheme.panel(0xB0);
        int border = pressed ? FemboyTheme.withAlpha(0xFFFFFFFF, 0xAA) : FemboyTheme.accent(0x44);
        FemboyDraw.rounded(ctx, x, y, width, height, 6, background);
        FemboyDraw.roundedOutline(ctx, x, y, width, height, 6, border);

        int color = pressed ? FemboyTheme.withAlpha(0xFF160F1A, 0xFF) : FemboyTheme.text();
        int textX = x + (width - client.textRenderer.getWidth(label)) / 2;
        int textY = y + (height - 8) / 2;
        ctx.drawTextWithShadow(client.textRenderer, label, textX, textY, color);
    }

    // ------------------------------------------------------------------ vanilla replacements

    private static void drawScoreboard(DrawContext ctx, MinecraftClient client) {
        if (client.world == null) return;
        Scoreboard scoreboard = client.world.getScoreboard();
        ScoreboardObjective objective = scoreboard.getObjectiveForSlot(ScoreboardDisplaySlot.SIDEBAR);
        if (objective == null) return;

        List<ScoreboardEntry> entries = new ArrayList<>(scoreboard.getScoreboardEntries(objective));
        entries.sort(Comparator.comparingInt(ScoreboardEntry::value).reversed());

        int max = FemboySettings.optInt("scoreboard", "lines");
        if (entries.size() > max) entries = entries.subList(0, max);

        String title = objective.getDisplayName().getString();
        int textWidth = client.textRenderer.getWidth(title);
        List<String> lines = new ArrayList<>();
        for (ScoreboardEntry entry : entries) {
            String line = "\u00A7f" + entry.display().getString() + " \u00A7d" + entry.value();
            lines.add(line);
            textWidth = Math.max(textWidth, client.textRenderer.getWidth(line));
        }

        int screenWidth = client.getWindow().getScaledWidth();
        int x = screenWidth - textWidth - 12;
        int y = 22;
        int cardWidth = textWidth + 12;
        int cardHeight = lines.size() * 10 + 18;

        FemboyDraw.card(ctx, x, y, cardWidth, cardHeight);
        ctx.drawTextWithShadow(client.textRenderer, title, x + 6, y + 5, FemboyTheme.accent());
        int lineY = y + 16;
        for (String line : lines) {
            ctx.drawTextWithShadow(client.textRenderer, line, x + 6, lineY, FemboyTheme.text());
            lineY += 10;
        }
    }

    private static void drawTabList(DrawContext ctx, MinecraftClient client) {
        if (client.getNetworkHandler() == null) return;
        boolean always = FemboySettings.optBool("tabeditor", "always");
        if (!always && !client.options.playerListKey.isPressed()) return;

        Collection<PlayerListEntry> entries = client.getNetworkHandler().getPlayerList();
        int max = FemboySettings.optInt("tabeditor", "rows");
        int shown = 0;
        int screenWidth = client.getWindow().getScaledWidth();

        int y = 16;
        String header = "\u00A7d\u00A7lPLAYERS \u00A77(" + entries.size() + ")";
        int textWidth = client.textRenderer.getWidth(header);
        for (PlayerListEntry entry : entries) {
            String name = entry.getProfile().name();
            String line = "\u00A7f" + name + " \u00A77" + entry.getLatency() + "ms";
            textWidth = Math.max(textWidth, client.textRenderer.getWidth(line));
        }

        int cardWidth = textWidth + 12;
        int cardHeight = Math.min(max, entries.size()) * 10 + 18;
        int x = screenWidth / 2 - cardWidth / 2;

        FemboyDraw.card(ctx, x, y, cardWidth, cardHeight);
        ctx.drawTextWithShadow(client.textRenderer, header, x + 6, y + 5, FemboyTheme.accent());

        int lineY = y + 16;
        for (PlayerListEntry entry : entries) {
            if (shown++ >= max) break;
            String name = entry.getProfile().name();
            if (FemboySettings.on("nickhider") && client.getSession() != null
                    && name.equalsIgnoreCase(client.getSession().getUsername())) {
                name = FemboySettings.optStr("nickhider", "alias");
            }
            String line = "\u00A7f" + name;
            ctx.drawTextWithShadow(client.textRenderer, line, x + 6, lineY, FemboyTheme.text());
            String ping = entry.getLatency() + "ms";
            FemboyDraw.textRight(ctx, client.textRenderer, "\u00A77" + ping, x + cardWidth - 6, lineY,
                    FemboyTheme.muted());
            lineY += 10;
        }
    }

    private static boolean drawBossBars(DrawContext ctx, MinecraftClient client) {
        if (client.inGameHud == null) return false;
        if (!bossBarResolved) {
            bossBarResolved = true;
            try {
                bossBarField = client.inGameHud.getBossBarHud().getClass().getDeclaredField("bossBars");
                bossBarField.setAccessible(true);
            } catch (Throwable ignored) {
                bossBarField = null;
            }
        }
        if (bossBarField == null) return false;

        Collection<?> bars;
        try {
            Object value = bossBarField.get(client.inGameHud.getBossBarHud());
            if (!(value instanceof java.util.Map<?, ?> map)) return false;
            bars = map.values();
        } catch (Throwable ignored) {
            return false;
        }

        int screenWidth = client.getWindow().getScaledWidth();
        int cardWidth = Math.min(320, screenWidth - 40);
        int x = screenWidth / 2 - cardWidth / 2;
        int y = 6;

        for (Object raw : bars) {
            if (!(raw instanceof BossBar bar)) continue;
            String name = bar.getName().getString();
            float percent = bar.getPercent();

            FemboyDraw.rounded(ctx, x, y, cardWidth, 16, 6, FemboyTheme.panel(0xC8));
            FemboyDraw.rounded(ctx, x + 3, y + 10, cardWidth - 6, 4, 2, FemboyTheme.withAlpha(0xFFFFFFFF, 0x22));
            FemboyDraw.rounded(ctx, x + 3, y + 10, (int) ((cardWidth - 6) * Math.max(0.0F, percent)), 4, 2,
                    FemboyTheme.accent(0xFF));

            String text = name;
            if (FemboySettings.optBool("bossbar", "numbers")) {
                text += " \u00A77" + Math.round(percent * 100.0F) + "%";
            }
            ctx.drawTextWithShadow(client.textRenderer, text, x + 6, y + 2, FemboyTheme.text());
            y += 19;
        }
        return true;
    }

    // ------------------------------------------------------------------ helpers

    private static List<String> teamLines(MinecraftClient client) {
        List<String> lines = new ArrayList<>();
        if (client.world == null || client.getNetworkHandler() == null) return lines;

        for (PlayerListEntry entry : client.getNetworkHandler().getPlayerList()) {
            String name = entry.getProfile().name();
            var team = client.world.getScoreboard().getScoreHolderTeam(name);
            if (team == null) continue;
            String colour = team.getColor() != null ? team.getColor().toString() : "\u00A77";
            if (!TEAM_COLOURS.contains(colour)) colour = "\u00A77";
            lines.add(colour + "\u25CF \u00A7f" + name);
            if (lines.size() >= 6) break;
        }
        return lines;
    }

    private static String directionText(MinecraftClient client) {
        var facing = client.player.getHorizontalFacing();
        return switch (FemboySettings.optStr("direction", "style")) {
            case "axis" -> facing.getAxis().asString().toUpperCase();
            case "degrees" -> Math.round((client.player.getYaw() % 360 + 360) % 360) + "\u00B0";
            default -> facing.asString().toUpperCase();
        };
    }

    private static String clockText(MinecraftClient client) {
        long time = client.world != null ? client.world.getTimeOfDay() % 24000L : 0L;
        long hours = (time / 1000L + 6L) % 24L;
        long minutes = (time % 1000L) * 60L / 1000L;
        if (FemboySettings.optStr("clock", "format").equals("12h")) {
            long display = hours % 12L;
            if (display == 0) display = 12;
            return String.format("%d:%02d%s", display, minutes, hours < 12 ? "am" : "pm");
        }
        return String.format("%02d:%02d", hours, minutes);
    }

    private static String serverText(MinecraftClient client) {
        try {
            var server = client.getCurrentServerEntry();
            if (server != null && server.address != null && !server.address.isBlank()) {
                String address = server.address;
                if (!FemboySettings.optBool("server", "port") && address.contains(":")) {
                    address = address.substring(0, address.indexOf(':'));
                }
                return address;
            }
        } catch (Throwable ignored) {
        }
        return "Singleplayer";
    }

    private static int ping(MinecraftClient client) {
        try {
            if (client.getNetworkHandler() == null) return 0;
            PlayerListEntry entry = client.getNetworkHandler().getPlayerListEntry(client.player.getUuid());
            return entry == null ? 0 : entry.getLatency();
        } catch (Throwable ignored) {
            return 0;
        }
    }

    private static long usedMemoryMb() {
        Runtime runtime = Runtime.getRuntime();
        return (runtime.totalMemory() - runtime.freeMemory()) / (1024L * 1024L);
    }

    private static long totalMemoryMb() {
        return Runtime.getRuntime().totalMemory() / (1024L * 1024L);
    }

    private static double nearestTntFuse(MinecraftClient client) {
        try {
            double range = FemboySettings.optDouble("tnt", "range");
            Box box = client.player.getBoundingBox().expand(range);
            double best = -1.0;
            for (var entity : client.world.getOtherEntities(client.player, box,
                    e -> e instanceof TntEntity)) {
                double seconds = ((TntEntity) entity).getFuse() / 20.0;
                if (best < 0.0 || seconds < best) best = seconds;
            }
            return best;
        } catch (Throwable ignored) {
            return -1.0;
        }
    }

    private static void addArmor(List<String> lines, MinecraftClient client, EquipmentSlot slot) {
        ItemStack stack = client.player.getEquippedStack(slot);
        if (stack.isEmpty()) return;

        String name = stack.getName().getString();
        if (name.length() > 14) name = name.substring(0, 14);

        if (stack.isDamageable()) {
            int max = Math.max(1, stack.getMaxDamage());
            int remaining = Math.max(0, max - stack.getDamage());
            float ratio = remaining / (float) max;
            String colour = ratio > 0.5F ? "\u00A7a" : ratio > 0.2F ? "\u00A7e" : "\u00A7c";
            String suffix = FemboySettings.optBool("armor", "percent")
                    ? Math.round(ratio * 100) + "%"
                    : remaining + "/" + max;
            lines.add("\u00A7f" + name + " " + colour + suffix);
        } else {
            lines.add("\u00A7f" + name + " \u00A77x" + stack.getCount());
        }
    }

    private static String durationLabel(int ticks) {
        if (ticks <= 0) return "\u221E";
        int totalSeconds = ticks / 20;
        int minutes = totalSeconds / 60;
        int seconds = totalSeconds % 60;
        if (minutes > 0) return String.format("%d:%02d", minutes, seconds);
        return String.format("0:%02d", seconds);
    }

    private static String roman(int amplifier) {
        if (amplifier <= 0) return "";
        String[] numerals = {"", " II", " III", " IV", " V", " VI", " VII", " VIII", " IX", " X"};
        return amplifier < numerals.length ? numerals[amplifier] : " " + (amplifier + 1);
    }

    private static String trim(float value) {
        if (value == Math.floor(value)) return Integer.toString((int) value);
        return String.format("%.1f", value);
    }

    private static double sq(double value) {
        return value * value;
    }

    private static float pulse(long now) {
        return (float) ((Math.sin(now / 650.0) + 1.0) / 2.0);
    }

    private static String currentFps(MinecraftClient client) {
        if (!fpsResolved) {
            fpsResolved = true;
            try {
                fpsMethod = MinecraftClient.class.getMethod("getCurrentFps");
            } catch (NoSuchMethodException ignored) {
                fpsMethod = null;
            }
        }
        if (fpsMethod == null) return "?";
        try {
            fpsValue = String.valueOf(fpsMethod.invoke(client));
        } catch (ReflectiveOperationException ignored) {
        }
        return fpsValue;
    }
}
