package dev.femboy.companion;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.TntEntity;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.item.ItemStack;
import net.minecraft.util.hit.EntityHitResult;

import java.util.ArrayList;
import java.util.List;

public final class FemboyHud {
    private static final List<Long> LEFT_CLICKS = new ArrayList<>();
    private static final List<Long> RIGHT_CLICKS = new ArrayList<>();
    private static boolean lastAttack = false;
    private static boolean lastUse = false;

    private static long lastHitAt = 0L;
    private static int combo = 0;
    private static double lastReach = 0.0;
    private static long lastReachAt = 0L;

    private static final class Block {
        final List<String> lines;
        final int accent;

        Block(List<String> lines, int accent) {
            this.lines = lines;
            this.accent = accent;
        }
    }

    private FemboyHud() {}

    public static void tick(MinecraftClient client) {
        FemboySettings.tick(client);
        if (client == null) return;

        if (client.player != null && FemboySettings.on("togglesprint")) {
            boolean movingForward = client.options.forwardKey.isPressed();
            boolean canSprint = !client.player.isSneaking() && !client.player.isUsingItem() && movingForward;
            if (canSprint) client.player.setSprinting(true);
        }

        if (client.player != null && FemboySettings.on("togglesneak")) {
            client.options.sneakKey.setPressed(true);
        }

        if (FemboySettings.isZoomHeld()
                && (client.currentScreen != null || !FemboyCompanionClient.isZoomKeyPressed())) {
            FemboySettings.setZoomHeld(client, false);
        } else if (!FemboySettings.isZoomHeld()
                && client.currentScreen == null
                && FemboyCompanionClient.isZoomKeyPressed()) {
            FemboySettings.setZoomHeld(client, true);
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
    }

    private static void registerHit(MinecraftClient client, long now) {
        if (client.player == null || client.crosshairTarget == null) return;
        if (client.crosshairTarget instanceof EntityHitResult hit) {
            lastReach = Math.sqrt(client.player.getEyePos().squaredDistanceTo(hit.getPos()));
            lastReachAt = now;
        }
        if (now - lastHitAt <= 1500L) {
            combo++;
        } else {
            combo = 1;
        }
        lastHitAt = now;
    }

    private static void prune(List<Long> list, long now) {
        list.removeIf(t -> now - t > 1000);
    }

    public static void render(DrawContext context, MinecraftClient client) {
        if (client == null || client.player == null || client.options == null) return;
        if (client.options.hudHidden) return;
        if (!FemboySettings.on("hud")) return;

        FemboySettings.load(client);

        int scaledWidth = client.getWindow().getScaledWidth();
        int scaledHeight = client.getWindow().getScaledHeight();
        long now = System.currentTimeMillis();

        drawLeftPanel(context, client, now);
        drawRightColumn(context, client, scaledWidth, now);
        if (FemboySettings.on("keystrokes")) drawKeystrokes(context, client, scaledHeight);
        drawBadges(context, client, scaledWidth, scaledHeight);
    }

    private static void drawLeftPanel(DrawContext context, MinecraftClient client, long now) {
        List<String> lines = new ArrayList<>();
        lines.add("\u00A7d\u00A7lFemboy Client\u00A7r \u00A77v" + FemboySettings.VERSION);

        if (FemboySettings.on("fps")) lines.add(label("FPS") + currentFps(client));
        if (FemboySettings.on("ping")) lines.add(label("Ping") + ping(client) + " ms");
        if (FemboySettings.on("memory")) lines.add(label("Memory") + usedMemoryMb() + " MB");

        if (FemboySettings.on("coords")) {
            int x = (int) Math.floor(client.player.getX());
            int y = (int) Math.floor(client.player.getY());
            int z = (int) Math.floor(client.player.getZ());
            lines.add(label("XYZ") + x + " " + y + " " + z);
        }
        if (FemboySettings.on("direction")) {
            lines.add(label("Facing") + client.player.getHorizontalFacing().asString());
        }
        if (FemboySettings.on("clock")) {
            long time = client.world != null ? client.world.getTimeOfDay() % 24000L : 0L;
            long hours = (time / 1000L + 6L) % 24L;
            long minutes = (time % 1000L) * 60L / 1000L;
            lines.add(String.format("%s%02d:%02d", label("Time"), hours, minutes));
        }
        if (FemboySettings.on("daycount")) {
            long day = client.world != null ? client.world.getTimeOfDay() / 24000L + 1L : 1L;
            lines.add(label("Day") + day);
        }
        if (FemboySettings.on("playtime")) lines.add(label("Playtime") + FemboySettings.playtimeLabel());
        if (FemboySettings.on("stopwatch")) {
            String dot = FemboySettings.stopwatchRunning ? "\u00A7a\u25CF " : "\u00A77\u25CB ";
            lines.add(label("Stopwatch") + dot + FemboySettings.stopwatchLabel());
        }
        if (FemboySettings.on("server")) lines.add(label("Server") + serverLabel(client));
        if (FemboySettings.on("cps")) {
            lines.add(label("CPS") + LEFT_CLICKS.size() + " \u00A77| \u00A7d" + RIGHT_CLICKS.size());
        }
        if (FemboySettings.on("combo") && now - lastHitAt <= 1500L && combo > 0) {
            lines.add(label("Combo") + combo);
        }
        if (FemboySettings.on("reach") && now - lastReachAt <= 3000L) {
            lines.add(label("Reach") + String.format("%.2f", lastReach));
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
    }

    private static void drawRightColumn(DrawContext context, MinecraftClient client, int scaledWidth, long now) {
        List<Block> blocks = new ArrayList<>();

        if (FemboySettings.on("uhc")) {
            List<String> lines = new ArrayList<>();
            String absorption = client.player.getAbsorptionAmount() > 0.0F
                    ? " \u00A77(+%s)".formatted(trim(client.player.getAbsorptionAmount()))
                    : "";
            lines.add("\u00A7c\u2764 \u00A7f" + trim(client.player.getHealth()) + absorption);
            lines.add("\u00A7e\u25CF \u00A7f" + client.player.getHungerManager().getFoodLevel());
            blocks.add(new Block(lines, 0xFFFF7B9A));
        }

        if (FemboySettings.on("armor")) {
            List<String> lines = new ArrayList<>();
            addArmorLine(lines, client, EquipmentSlot.HEAD);
            addArmorLine(lines, client, EquipmentSlot.CHEST);
            addArmorLine(lines, client, EquipmentSlot.LEGS);
            addArmorLine(lines, client, EquipmentSlot.FEET);
            if (!lines.isEmpty()) blocks.add(new Block(lines, 0xFF9BE8FF));
        }

        if (FemboySettings.on("potions")) {
            List<String> lines = new ArrayList<>();
            for (StatusEffectInstance effect : client.player.getStatusEffects()) {
                String name = effect.getEffectType().value().getName().getString();
                String amplifier = roman(effect.getAmplifier());
                String duration = durationLabel(effect.getDuration());
                String color = effect.getDuration() < 200 && effect.getDuration() > 0 ? "\u00A7c" : "\u00A7f";
                lines.add("\u00A7d\u25C6 " + color + name + amplifier + " \u00A77" + duration);
                if (lines.size() >= 8) break;
            }
            if (!lines.isEmpty()) blocks.add(new Block(lines, 0xFFC9A0FF));
        }

        if (FemboySettings.on("cooldowns")) {
            List<String> lines = new ArrayList<>();
            ItemStack stack = client.player.getInventory().getSelectedStack();
            if (!stack.isEmpty() && client.player.getItemCooldownManager().isCoolingDown(stack)) {
                float progress = client.player.getItemCooldownManager().getCooldownProgress(stack, 0.0F);
                int percent = Math.round((1.0F - progress) * 100.0F);
                lines.add("\u00A7d\u25C6 \u00A7f" + stack.getName().getString()
                        + " \u00A77" + percent + "%");
            }
            if (!lines.isEmpty()) blocks.add(new Block(lines, 0xFFFFB3E6));
        }

        if (FemboySettings.on("tnt") && client.world != null) {
            double fuse = nearestTntFuse(client);
            if (fuse >= 0.0) {
                List<String> lines = new ArrayList<>();
                lines.add("\u00A7cTNT \u00A7f" + String.format("%.1fs", fuse));
                blocks.add(new Block(lines, 0xFFFF6B6B));
            }
        }

        int right = scaledWidth - 6;
        int y = 6;
        for (Block block : blocks) {
            int width = 0;
            for (String line : block.lines) width = Math.max(width, client.textRenderer.getWidth(line));
            int x = right - width;
            int height = block.lines.size() * 10 + 4;

            context.fill(x - 4, y - 4, right + 4, y + height, 0x880F0A10);
            context.fill(x - 4, y - 4, right + 4, y - 3, block.accent);

            int yy = y;
            for (String line : block.lines) {
                context.drawTextWithShadow(client.textRenderer, line, x, yy, 0xFFFFFFFF);
                yy += 10;
            }
            y += height + 6;
        }
    }

    private static void addArmorLine(List<String> lines, MinecraftClient client, EquipmentSlot slot) {
        ItemStack stack = client.player.getEquippedStack(slot);
        if (stack.isEmpty()) return;

        String name = stack.getName().getString();
        if (name.length() > 16) name = name.substring(0, 16);

        if (stack.isDamageable()) {
            int max = Math.max(1, stack.getMaxDamage());
            int remaining = Math.max(0, max - stack.getDamage());
            float ratio = remaining / (float) max;
            String color = ratio > 0.5F ? "\u00A7a" : ratio > 0.2F ? "\u00A7e" : "\u00A7c";
            lines.add("\u00A7f" + name + " " + color + remaining + "\u00A77/\u00A78" + max);
        } else {
            lines.add("\u00A7f" + name + " \u00A77x" + stack.getCount());
        }
    }

    private static void drawKeystrokes(DrawContext context, MinecraftClient client, int scaledHeight) {
        int size = 18;
        int gap = 2;
        int x = 6;
        int y = scaledHeight - 74;

        boolean forward = client.options.forwardKey.isPressed();
        boolean left = client.options.leftKey.isPressed();
        boolean back = client.options.backKey.isPressed();
        boolean right = client.options.rightKey.isPressed();
        boolean attack = client.options.attackKey.isPressed();
        boolean use = client.options.useKey.isPressed();

        drawKey(context, client, x + size + gap, y, size, size, "W", forward);
        drawKey(context, client, x, y + size + gap, size, size, "A", left);
        drawKey(context, client, x + size + gap, y + size + gap, size, size, "S", back);
        drawKey(context, client, x + (size + gap) * 2, y + size + gap, size, size, "D", right);

        int mouseY = y + (size + gap) * 2;
        int mouseWidth = (size * 2) + gap;
        drawKey(context, client, x, mouseY, mouseWidth, size, "LMB", attack);
        drawKey(context, client, x + mouseWidth + gap, mouseY, mouseWidth, size, "RMB", use);
    }

    private static void drawKey(DrawContext context, MinecraftClient client, int x, int y,
                                int width, int height, String label, boolean pressed) {
        int background = pressed ? 0xE6F09BC8 : 0x99141018;
        int border = pressed ? 0xFFFDE3F1 : 0x66F09BC8;
        context.fill(x, y, x + width, y + height, border);
        context.fill(x + 1, y + 1, x + width - 1, y + height - 1, background);

        int color = pressed ? 0xFF2A1030 : 0xFFF6D9EA;
        int textX = x + (width - client.textRenderer.getWidth(label)) / 2;
        int textY = y + (height - 8) / 2;
        context.drawTextWithShadow(client.textRenderer, label, textX, textY, color);
    }

    private static void drawBadges(DrawContext context, MinecraftClient client, int scaledWidth, int scaledHeight) {
        List<String> active = new ArrayList<>();
        if (FemboySettings.on("fullbright")) active.add("Fullbright");
        if (FemboySettings.on("togglesprint")) active.add("Sprint");
        if (FemboySettings.on("togglesneak")) active.add("Sneak");
        if (FemboySettings.on("fov")) active.add("FOV " + FemboySettings.fovValue);
        if (FemboySettings.isZoomHeld()) active.add("Zoom");
        if (active.isEmpty()) return;

        String badge = "\u00A7d" + String.join(" \u00A77| \u00A7d", active);
        int width = client.textRenderer.getWidth(badge);
        context.drawTextWithShadow(client.textRenderer, badge, scaledWidth - width - 6, scaledHeight - 12, 0xFFFFFFFF);
    }

    private static String label(String name) {
        return "\u00A7f" + name + ": \u00A7d";
    }

    private static int ping(MinecraftClient client) {
        try {
            if (client.getNetworkHandler() == null || client.player == null) return 0;
            var entry = client.getNetworkHandler().getPlayerListEntry(client.player.getUuid());
            return entry == null ? 0 : entry.getLatency();
        } catch (Throwable ignored) {
            return 0;
        }
    }

    private static String serverLabel(MinecraftClient client) {
        try {
            var server = client.getCurrentServerEntry();
            if (server != null && server.address != null && !server.address.isBlank()) return server.address;
        } catch (Throwable ignored) {
        }
        return "Singleplayer";
    }

    private static long usedMemoryMb() {
        Runtime runtime = Runtime.getRuntime();
        return (runtime.totalMemory() - runtime.freeMemory()) / (1024L * 1024L);
    }

    private static double nearestTntFuse(MinecraftClient client) {
        try {
            double best = -1.0;
            for (var entity : client.world.getOtherEntities(
                    client.player,
                    client.player.getBoundingBox().expand(32.0),
                    e -> e instanceof TntEntity)) {
                double seconds = ((TntEntity) entity).getFuse() / 20.0;
                if (best < 0.0 || seconds < best) best = seconds;
            }
            return best;
        } catch (Throwable ignored) {
            return -1.0;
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
