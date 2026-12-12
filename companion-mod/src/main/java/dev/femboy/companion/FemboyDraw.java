package dev.femboy.companion;

import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;

public final class FemboyDraw {
    private FemboyDraw() {}

    public static void rounded(DrawContext ctx, int x, int y, int width, int height, int radius, int color) {
        if (width <= 0 || height <= 0) return;
        int r = Math.max(0, Math.min(radius, Math.min(width / 2, height / 2)));
        if (r == 0) {
            ctx.fill(x, y, x + width, y + height, color);
            return;
        }

        int band = Math.min(r, height / 2);

        for (int row = 0; row < band; row++) {
            int inset = insetFor(row, height, r);
            ctx.fill(x + inset, y + row, x + width - inset, y + row + 1, color);
        }
        if (height > band * 2) {
            ctx.fill(x, y + band, x + width, y + height - band, color);
        }
        for (int row = height - band; row < height; row++) {
            int inset = insetFor(row, height, r);
            ctx.fill(x + inset, y + row, x + width - inset, y + row + 1, color);
        }
    }

    public static void roundedGradient(DrawContext ctx, int x, int y, int width, int height, int radius,
                                       int top, int bottom) {
        if (width <= 0 || height <= 0) return;
        int r = Math.max(0, Math.min(radius, Math.min(width / 2, height / 2)));
        for (int row = 0; row < height; row++) {
            int inset = insetFor(row, height, r);
            float t = height <= 1 ? 0.0F : row / (float) (height - 1);
            ctx.fill(x + inset, y + row, x + width - inset, y + row + 1, FemboyTheme.lerp(top, bottom, t));
        }
    }

    public static void roundedOutline(DrawContext ctx, int x, int y, int width, int height, int radius, int color) {
        if (width <= 1 || height <= 1) return;
        int r = Math.max(0, Math.min(radius, Math.min(width / 2, height / 2)));
        int band = Math.min(r, height / 2);

        for (int row = 0; row < band; row++) {
            int inset = insetFor(row, height, r);
            ctx.fill(x + inset, y + row, x + width - inset, y + row + 1, color);
        }
        if (height > band * 2) {
            ctx.fill(x, y + band, x + 1, y + height - band, color);
            ctx.fill(x + width - 1, y + band, x + width, y + height - band, color);
        }
        for (int row = height - band; row < height; row++) {
            int inset = insetFor(row, height, r);
            ctx.fill(x + inset, y + row, x + width - inset, y + row + 1, color);
        }
    }

    private static int insetFor(int row, int height, int radius) {
        int distance = Math.min(row, height - 1 - row);
        if (distance >= radius) return 0;
        double dy = radius - distance;
        double dx = radius - Math.sqrt(Math.max(0.0, radius * radius - dy * dy));
        return (int) Math.round(dx);
    }

    public static void card(DrawContext ctx, int x, int y, int width, int height) {
        rounded(ctx, x, y, width, height, 8, FemboyTheme.panel(0xE8));
        roundedOutline(ctx, x, y, width, height, 8, FemboyTheme.accent(0x33));
        ctx.fill(x + 8, y, x + width - 8, y + 1, FemboyTheme.accent(0xCC));
    }

    public static void bar(DrawContext ctx, int x, int y, int width, int height, float progress, int color) {
        float p = Math.max(0.0F, Math.min(1.0F, progress));
        rounded(ctx, x, y, width, height, height / 2, FemboyTheme.withAlpha(0xFFFFFFFF, 0x22));
        int filled = Math.round(width * p);
        if (filled > 0) rounded(ctx, x, y, filled, height, height / 2, color);
    }

    public static void text(DrawContext ctx, TextRenderer font, String value, int x, int y, int color) {
        ctx.drawText(font, value, x, y, color, false);
    }

    public static void textRight(DrawContext ctx, TextRenderer font, String value, int right, int y,
                                 int color) {
        ctx.drawText(font, value, right - font.getWidth(value), y, color, false);
    }

    public static void textCentered(DrawContext ctx, TextRenderer font, String value, int center, int y,
                                    int color) {
        ctx.drawText(font, value, center - font.getWidth(value) / 2, y, color, false);
    }

    public static void divider(DrawContext ctx, int x, int y, int width, int color) {
        ctx.fill(x, y, x + width, y + 1, color);
    }

    public static boolean inside(double mouseX, double mouseY, int x, int y, int width, int height) {
        return mouseX >= x && mouseX < x + width && mouseY >= y && mouseY < y + height;
    }
}
