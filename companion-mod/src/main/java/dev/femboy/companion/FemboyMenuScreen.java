package dev.femboy.companion;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.tooltip.Tooltip;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.client.gui.widget.TextFieldWidget;
import net.minecraft.text.Text;
import net.minecraft.util.Util;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * The companion menu. Layout mirrors the website's in-game preview:
 * header with theme chip, category rail, module list with status dots,
 * a dedicated options pane, and a single flat footer.
 */
public class FemboyMenuScreen extends Screen {
    private static final int HEADER = 38;
    private static final int SIDEBAR = 104;
    private static final int ROW = 26;
    private static final int GAP = 4;
    private static final int PAD = 12;
    private static final int TAB = 22;

    private final Screen parent;

    private int panelLeft;
    private int panelTop;
    private int panelWidth;
    private int panelHeight;
    private int footerHeight;

    private int contentLeft;
    private int contentRight;
    private int contentTop;
    private int contentBottom;
    private int rowsTop;
    private int rowsBottom;

    private int listLeft;
    private int listWidth;
    private int optionsX;
    private int optionsWidth;
    private int optionsTop;
    private int optionsRowsTop;
    private boolean twoPane;

    private int listScroll;
    private int listMaxScroll;
    private int optScroll;
    private int optMaxScroll;

    private String category = FemboySettings.CAT_COMBAT;
    private String selected = null;
    private boolean dirty = false;

    private final List<Paint> paints = new ArrayList<>();
    private final List<Label> labels = new ArrayList<>();
    private final List<Box> boxes = new ArrayList<>();

    private static final class Box {
        final int x;
        final int y;
        final int width;
        final int height;
        final int fill;
        final int outline;

        Box(int x, int y, int width, int height, int fill, int outline) {
            this.x = x;
            this.y = y;
            this.width = width;
            this.height = height;
            this.fill = fill;
            this.outline = outline;
        }
    }

    public FemboyMenuScreen(Screen parent) {
        super(Text.literal("Femboy Client"));
        this.parent = parent;
    }

    private enum Kind { TAB, MODULE, CHEVRON, TOGGLE, MINUS, PLUS, CHOICE, ACTION, FOOTER, BACK }

    private static final class Paint {
        final ButtonWidget widget;
        final int x;
        final int y;
        final int width;
        final int height;
        final boolean active;
        final Kind kind;
        final String title;
        final String subtitle;

        Paint(ButtonWidget widget, int x, int y, int width, int height, boolean active,
              Kind kind, String title, String subtitle) {
            this.widget = widget;
            this.x = x;
            this.y = y;
            this.width = width;
            this.height = height;
            this.active = active;
            this.kind = kind;
            this.title = title;
            this.subtitle = subtitle;
        }
    }

    private static final class Label {
        final String text;
        final int x;
        final int y;
        final int color;

        Label(String text, int x, int y, int color) {
            this.text = text;
            this.x = x;
            this.y = y;
            this.color = color;
        }
    }

    // ------------------------------------------------------------------ layout

    @Override
    protected void init() {
        paints.clear();
        labels.clear();
        boxes.clear();

        int maxWidth = Math.max(240, this.width - 16);
        int maxHeight = Math.max(200, this.height - 16);
        panelWidth = Math.min(760, maxWidth);
        panelHeight = Math.min(492, maxHeight);
        panelLeft = (this.width - panelWidth) / 2;
        panelTop = (this.height - panelHeight) / 2;
        footerHeight = panelWidth >= 560 ? 30 : 54;

        contentLeft = panelLeft + SIDEBAR + 10;
        contentRight = panelLeft + panelWidth - PAD;
        contentTop = panelTop + HEADER + 10;
        contentBottom = panelTop + panelHeight - footerHeight;
        rowsTop = contentTop;
        rowsBottom = contentBottom - 6;

        int contentWidth = Math.max(80, contentRight - contentLeft);
        twoPane = contentWidth >= 380;
        listLeft = contentLeft;
        listWidth = twoPane ? Math.round(contentWidth * 0.56F) : contentWidth;

        optionsX = twoPane ? listLeft + listWidth + 10 : contentLeft;
        optionsWidth = twoPane ? contentRight - optionsX : contentWidth;
        optionsTop = twoPane ? rowsTop + 34 : contentTop + 26;
        optionsRowsTop = optionsTop;

        if (selected != null && FemboySettings.module(selected) == null) selected = null;
        if (!FemboySettings.categories().contains(category)) category = FemboySettings.CAT_COMBAT;
        if (FemboySettings.modulesIn(category).isEmpty()) category = FemboySettings.CAT_COMBAT;

        buildTabs();
        buildModules();
        buildOptions();
        buildFooter();
    }

    private void buildTabs() {
        List<String> categories = FemboySettings.categories();
        int x = panelLeft + 8;
        int width = SIDEBAR - 16;
        int y = contentTop + 2;

        for (String name : categories) {
            ButtonWidget button = ButtonWidget.builder(Text.literal(name), b -> {
                category = name;
                selected = null;
                listScroll = 0;
                optScroll = 0;
                dirty = true;
            }).dimensions(x, y, width, TAB).build();
            paints.add(new Paint(button, x, y, width, TAB, name.equals(category),
                    Kind.TAB, labelFor(name), null));
            this.addDrawableChild(button);
            y += TAB + GAP;
        }
    }

    private static String labelFor(String category) {
        if (FemboySettings.CAT_HUD.equals(category)) return "HUD";
        return category;
    }

    private void buildModules() {
        if (!twoPane && selected != null) return;

        List<FemboySettings.Module> modules = FemboySettings.modulesIn(category);
        int contentHeight = modules.size() * (ROW + 2) + 4;
        listMaxScroll = Math.max(0, contentHeight - (rowsBottom - rowsTop));
        listScroll = Math.max(0, Math.min(listScroll, listMaxScroll));

        for (int i = 0; i < modules.size(); i++) {
            FemboySettings.Module module = modules.get(i);
            int y = rowsTop - listScroll + i * (ROW + 2);
            if (y < rowsTop - 1 || y + ROW > rowsBottom) continue;

            int toggleWidth = listWidth - 22;
            ButtonWidget toggle = ButtonWidget.builder(Text.literal(module.name), b -> {
                FemboySettings.toggle(module.id, MinecraftClient.getInstance());
                dirty = true;
            }).dimensions(listLeft, y, toggleWidth, ROW).build();
            toggle.setTooltip(Tooltip.of(Text.literal(module.description)));
            paints.add(new Paint(toggle, listLeft, y, toggleWidth, ROW, module.enabled,
                    Kind.MODULE, module.name, module.description));
            this.addDrawableChild(toggle);

            int chevronX = listLeft + toggleWidth + 3;
            ButtonWidget chevron = ButtonWidget.builder(Text.literal(">"), b -> {
                selected = selected != null && selected.equals(module.id) ? null : module.id;
                optScroll = 0;
                dirty = true;
            }).dimensions(chevronX, y, 19, ROW).build();
            paints.add(new Paint(chevron, chevronX, y, 19, ROW,
                    selected != null && selected.equals(module.id), Kind.CHEVRON, ">", null));
            this.addDrawableChild(chevron);
        }
    }

    private void buildOptions() {
        if (selected == null) {
            if (twoPane) {
                labels.add(new Label("Select a module", optionsX + 14, optionsTop + 30, FemboyTheme.muted()));
                labels.add(new Label("then press > to edit it", optionsX + 14, optionsTop + 42,
                        FemboyTheme.withAlpha(FemboyTheme.muted(), 0xB0)));
            }
            return;
        }

        FemboySettings.Module module = FemboySettings.module(selected);
        if (module == null) return;

        if (twoPane) {
            labels.add(new Label(fit(module.name, optionsWidth - 80), optionsX + 12, rowsTop + 6,
                    FemboyTheme.accent()));
            labels.add(new Label(fit(module.description, optionsWidth - 24), optionsX + 12, rowsTop + 18,
                    FemboyTheme.muted()));
        } else {
            ButtonWidget back = ButtonWidget.builder(Text.literal("< Back"), b -> {
                selected = null;
                optScroll = 0;
                dirty = true;
            }).dimensions(contentLeft, contentTop, 52, 18).build();
            paints.add(new Paint(back, contentLeft, contentTop, 52, 18, false, Kind.BACK, "< Back", null));
            this.addDrawableChild(back);
            labels.add(new Label(fit(module.name, contentRight - contentLeft - 62),
                    contentLeft + 58, contentTop + 5, FemboyTheme.accent()));
        }

        List<FemboySettings.Opt> opts = module.opts;
        int top = optionsRowsTop;
        optMaxScroll = Math.max(0, opts.size() * 26 + 6 - (contentBottom - top));
        optScroll = Math.max(0, Math.min(optScroll, optMaxScroll));

        if (opts.isEmpty()) {
            labels.add(new Label("No settings. It just works.", optionsX + 12, top + 8, FemboyTheme.muted()));
            return;
        }

        int right = optionsX + optionsWidth - 10;
        for (int i = 0; i < opts.size(); i++) {
            FemboySettings.Opt opt = opts.get(i);
            int y = top + i * 26 - optScroll;
            if (y < top - 1 || y + 24 > contentBottom) continue;

            boxes.add(new Box(optionsX + 6, y, optionsWidth - 12, 24, 0x0AFFFFFF, 0x14FFFFFF));
            int labelRoom = optionsWidth - 140;
            labels.add(new Label(fit(opt.label, Math.max(48, labelRoom)), optionsX + 14, y + 8,
                    FemboyTheme.text()));

            if (opt.type == FemboySettings.Type.TEXT) {
                int w = Math.min(150, (int) (optionsWidth * 0.5));
                TextFieldWidget field = new TextFieldWidget(this.textRenderer, right - w, y + 3, w, 18,
                        Text.literal(opt.label));
                field.setText(opt.value);
                field.setMaxLength(48);
                field.setChangedListener(value -> {
                    FemboySettings.setOpt(module.id, opt.key, value, MinecraftClient.getInstance());
                    dirty = true;
                });
                boxes.add(new Box(right - w - 2, y + 2, w + 4, 20, 0x66000000, 0x30FFFFFF));
                this.addDrawableChild(field);
                continue;
            }

            if (opt.type == FemboySettings.Type.ACTION) {
                int w = 62;
                ButtonWidget button = ButtonWidget.builder(Text.literal(opt.label), b -> {
                    FemboySettings.setOpt(module.id, opt.key, opt.value, MinecraftClient.getInstance());
                    dirty = true;
                }).dimensions(right - w, y + 2, w, 20).build();
                paints.add(new Paint(button, right - w, y + 2, w, 20, false, Kind.ACTION, "Run", null));
                this.addDrawableChild(button);
                continue;
            }

            if (opt.type == FemboySettings.Type.TOGGLE) {
                int w = 44;
                ButtonWidget button = ButtonWidget.builder(Text.literal(opt.asBool() ? "ON" : "OFF"), b -> {
                    FemboySettings.bump(module.id, opt.key, 1, MinecraftClient.getInstance());
                    dirty = true;
                }).dimensions(right - w, y + 2, w, 20).build();
                paints.add(new Paint(button, right - w, y + 2, w, 20, opt.asBool(), Kind.TOGGLE,
                        opt.asBool() ? "ON" : "OFF", null));
                this.addDrawableChild(button);
                continue;
            }

            String value = opt.display();
            int valueWidth = this.textRenderer.getWidth(value);
            int plusX = right - 18;
            int valueX = plusX - 6 - valueWidth;
            int minusX = valueX - 22;

            ButtonWidget minus = ButtonWidget.builder(Text.literal("-"), b -> {
                FemboySettings.bump(module.id, opt.key, -1, MinecraftClient.getInstance());
                dirty = true;
            }).dimensions(minusX, y + 3, 16, 18).build();
            paints.add(new Paint(minus, minusX, y + 3, 16, 18, false, Kind.MINUS, "-", null));
            this.addDrawableChild(minus);

            ButtonWidget plus = ButtonWidget.builder(Text.literal("+"), b -> {
                FemboySettings.bump(module.id, opt.key, 1, MinecraftClient.getInstance());
                dirty = true;
            }).dimensions(plusX, y + 3, 16, 18).build();
            paints.add(new Paint(plus, plusX, y + 3, 16, 18, false, Kind.PLUS, "+", null));
            this.addDrawableChild(plus);

            int valueColor = opt.type == FemboySettings.Type.CHOICE ? FemboyTheme.accent() : FemboyTheme.text();
            labels.add(new Label(fit(value, Math.max(24, plusX - minusX - 26)), valueX, y + 8, valueColor));
        }
    }

    private void buildFooter() {
        int rowY = panelTop + panelHeight - footerHeight + 7;
        int x = panelLeft + PAD;

        x = footerItem(x, rowY, "Theme: " + FemboyTheme.currentName().toLowerCase(Locale.ROOT),
                () -> {
                    FemboyTheme.cycle(1);
                    dirty = true;
                }, true);
        x = footerItem(x, rowY, "Pause: " + (FemboySettings.pauseInMenu ? "ON" : "OFF"),
                () -> {
                    FemboySettings.pauseInMenu = !FemboySettings.pauseInMenu;
                    FemboySettings.save();
                    dirty = true;
                }, false);
        x = footerItem(x, rowY, "HUD Layout",
                () -> MinecraftClient.getInstance().setScreen(new FemboyHudEditorScreen(this)), false);

        if (footerHeight > 40) {
            rowY += 22;
            x = panelLeft + PAD;
            x = footerItem(x, rowY, "Mods",
                    () -> Util.getOperatingSystem().open(new java.io.File(
                            MinecraftClient.getInstance().runDirectory, "mods")), false);
            x = footerItem(x, rowY, "Back", this::close, false);
        }

        String closeLabel = "Close";
        int closeWidth = this.textRenderer.getWidth(closeLabel) + 22;
        int closeX = panelLeft + panelWidth - PAD - closeWidth;
        ButtonWidget close = ButtonWidget.builder(Text.literal(closeLabel), b -> close())
                .dimensions(closeX, rowY, closeWidth, 18).build();
        paints.add(new Paint(close, closeX, rowY, closeWidth, 18, true, Kind.FOOTER, closeLabel, null));
        this.addDrawableChild(close);
    }

    private int footerItem(int x, int y, String label, Runnable action, boolean accent) {
        int width = this.textRenderer.getWidth(label) + 20;
        ButtonWidget button = ButtonWidget.builder(Text.literal(label), b -> action.run())
                .dimensions(x, y, width, 18).build();
        paints.add(new Paint(button, x, y, width, 18, accent, Kind.FOOTER, label, null));
        this.addDrawableChild(button);
        return x + width + 4;
    }

    // ------------------------------------------------------------- interaction

    @Override
    public boolean mouseScrolled(double mouseX, double mouseY, double horizontalAmount, double verticalAmount) {
        if (twoPane && FemboyDraw.inside(mouseX, mouseY, listLeft, rowsTop, listWidth, rowsBottom - rowsTop)) {
            listScroll = clamp(listScroll - (int) Math.round(verticalAmount * 18), 0, listMaxScroll);
            dirty = true;
            return true;
        }
        if (selected != null && FemboyDraw.inside(mouseX, mouseY, optionsX, optionsTop,
                optionsWidth, contentBottom - optionsTop)) {
            optScroll = clamp(optScroll - (int) Math.round(verticalAmount * 16), 0, optMaxScroll);
            dirty = true;
            return true;
        }
        return super.mouseScrolled(mouseX, mouseY, horizontalAmount, verticalAmount);
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    @Override
    public void close() {
        if (dirty) FemboySettings.save();
        MinecraftClient.getInstance().setScreen(parent);
    }

    @Override
    public boolean shouldPause() {
        return FemboySettings.pauseInMenu;
    }

    // ------------------------------------------------------------------ render

    @Override
    public void renderBackground(DrawContext ctx, int mouseX, int mouseY, float delta) {
        int bottom = FemboyTheme.panel();
        for (int y = 0; y < this.height; y++) {
            float t = this.height <= 1 ? 0F : (float) y / this.height;
            ctx.fill(0, y, this.width, y + 1, FemboyTheme.lerp(0xF00A0710, bottom, t * 0.35F));
        }
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        int footerTop = panelTop + panelHeight - footerHeight;

        FemboyDraw.rounded(ctx, panelLeft, panelTop, panelWidth, panelHeight, 14, 0xF21B1420);
        FemboyDraw.rounded(ctx, panelLeft + 1, panelTop + 1, panelWidth - 2, panelHeight - 2, 13, 0x1AFFFFFF);

        for (int x = 0; x < panelWidth; x++) {
            float t = panelWidth <= 1 ? 0F : (float) x / panelWidth;
            ctx.fill(panelLeft + x, panelTop, panelLeft + x + 1, panelTop + 2,
                    FemboyTheme.lerp(FemboyTheme.accent(), FemboyTheme.accent2(), t));
        }

        ctx.fill(panelLeft, panelTop + HEADER, panelLeft + panelWidth, panelTop + HEADER + 1, 0x22FFFFFF);
        ctx.fill(panelLeft + SIDEBAR, panelTop + HEADER + 1, panelLeft + SIDEBAR + 1, footerTop, 0x18FFFFFF);
        ctx.fill(panelLeft, footerTop, panelLeft + panelWidth, footerTop + 1, 0x22FFFFFF);

        int dotX = panelLeft + PAD;
        int titleY = panelTop + 12;
        ctx.fill(dotX, titleY + 2, dotX + 4, titleY + 6, FemboyTheme.accent());
        ctx.drawText(this.textRenderer, "femboy", dotX + 10, titleY, FemboyTheme.text(), false);
        int after = dotX + 10 + this.textRenderer.getWidth("femboy") + 3;
        ctx.drawText(this.textRenderer, "companion", after, titleY, FemboyTheme.accent(), false);

        String themeName = FemboyTheme.currentName().toLowerCase(Locale.ROOT);
        int chipW = this.textRenderer.getWidth(themeName) + 14;
        int chipX = panelLeft + panelWidth - PAD - chipW;
        FemboyDraw.rounded(ctx, chipX, titleY - 3, chipW, 15, 5, FemboyTheme.accent(0x26));
        ctx.drawText(this.textRenderer, themeName, chipX + 7, titleY, FemboyTheme.accent(), false);

        if (twoPane && selected == null) {
            FemboyDraw.rounded(ctx, optionsX - 4, rowsTop - 4, optionsWidth + 8, contentBottom - rowsTop,
                    10, 0x10000000);
        }

        super.render(ctx, mouseX, mouseY, delta);

        for (Paint paint : paints) renderPaint(ctx, paint);
        for (Box box : boxes) {
            FemboyDraw.rounded(ctx, box.x, box.y, box.width, box.height, 6, box.fill);
            if ((box.outline >>> 24) != 0) {
                FemboyDraw.rounded(ctx, box.x, box.y, box.width, 1, 0, box.outline);
            }
        }
        for (Label label : labels) {
            ctx.drawText(this.textRenderer, label.text, label.x, label.y, label.color, false);
        }
    }

    private void renderPaint(DrawContext ctx, Paint paint) {
        int textX = paint.x + 8;
        int textY = paint.y + (paint.height - 8) / 2;

        switch (paint.kind) {
            case TAB -> {
                if (paint.active) {
                    FemboyDraw.rounded(ctx, paint.x, paint.y, paint.width, paint.height, 7,
                            FemboyTheme.accent(0x24));
                    ctx.fill(paint.x, paint.y + 5, paint.x + 2, paint.y + paint.height - 5,
                            FemboyTheme.accent());
                }
                ctx.drawText(this.textRenderer, paint.title, textX, textY,
                        paint.active ? FemboyTheme.text() : FemboyTheme.muted(), false);
            }
            case MODULE -> {
                FemboyDraw.rounded(ctx, paint.x, paint.y, paint.width, paint.height, 8, 0x0AFFFFFF);
                if (paint.active) {
                    ctx.fill(paint.x, paint.y + 4, paint.x + 2, paint.y + paint.height - 4,
                            FemboyTheme.accent());
                }
                int dotY = paint.y + 9;
                ctx.fill(paint.x + 9, dotY, paint.x + 14, dotY + 5,
                        paint.active ? FemboyTheme.accent() : 0xFF4A3B50);
                ctx.drawText(this.textRenderer, fit(paint.title, paint.width - 52), paint.x + 20,
                        paint.y + 4, FemboyTheme.text(), false);
                if (paint.subtitle != null && !paint.subtitle.isBlank()) {
                    ctx.drawText(this.textRenderer, fit(paint.subtitle, paint.width - 52), paint.x + 20,
                            paint.y + 14, FemboyTheme.withAlpha(FemboyTheme.muted(), 0xB0), false);
                }
                String state = paint.active ? "ON" : "OFF";
                ctx.drawText(this.textRenderer, state,
                        paint.x + paint.width - 7 - this.textRenderer.getWidth(state), paint.y + 9,
                        paint.active ? FemboyTheme.accent() : FemboyTheme.muted(), false);
            }
            case CHEVRON -> {
                if (paint.active) {
                    FemboyDraw.rounded(ctx, paint.x, paint.y, paint.width, paint.height, 6,
                            FemboyTheme.accent(0x20));
                }
                ctx.drawText(this.textRenderer, ">", paint.x + 4,
                        paint.y + (paint.height - 8) / 2,
                        paint.active ? FemboyTheme.accent() : FemboyTheme.muted(), false);
            }
            case TOGGLE -> {
                if (paint.active) {
                    FemboyDraw.rounded(ctx, paint.x, paint.y, paint.width, paint.height, 6,
                            FemboyTheme.accent(0xE0));
                } else {
                    FemboyDraw.rounded(ctx, paint.x, paint.y, paint.width, paint.height, 6, 0x18FFFFFF);
                }
                int color = paint.active ? 0xFF241019 : FemboyTheme.muted();
                ctx.drawText(this.textRenderer, paint.title,
                        paint.x + (paint.width - this.textRenderer.getWidth(paint.title)) / 2,
                        paint.y + (paint.height - 8) / 2, color, false);
            }
            case ACTION -> {
                FemboyDraw.rounded(ctx, paint.x, paint.y, paint.width, paint.height, 6,
                        FemboyTheme.accent(0x3A));
                ctx.drawText(this.textRenderer, paint.title,
                        paint.x + (paint.width - this.textRenderer.getWidth(paint.title)) / 2,
                        paint.y + (paint.height - 8) / 2, FemboyTheme.accent(), false);
            }
            case MINUS, PLUS, CHOICE -> {
                FemboyDraw.rounded(ctx, paint.x, paint.y, paint.width, paint.height, 5, 0x18FFFFFF);
                ctx.drawText(this.textRenderer, paint.title,
                        paint.x + (paint.width - this.textRenderer.getWidth(paint.title)) / 2,
                        paint.y + (paint.height - 8) / 2, FemboyTheme.muted(), false);
            }
            case FOOTER, BACK -> {
                if (paint.active) {
                    FemboyDraw.rounded(ctx, paint.x, paint.y, paint.width, paint.height, 6,
                            FemboyTheme.accent(0xD8));
                } else {
                    FemboyDraw.rounded(ctx, paint.x, paint.y, paint.width, paint.height, 6, 0x14FFFFFF);
                }
                int color = paint.active ? 0xFF241019 : FemboyTheme.muted();
                ctx.drawText(this.textRenderer, paint.title,
                        paint.x + (paint.width - this.textRenderer.getWidth(paint.title)) / 2,
                        paint.y + (paint.height - 8) / 2, color, false);
            }
        }
    }

    private String fit(String value, int width) {
        if (value == null) return "";
        if (this.textRenderer.getWidth(value) <= width) return value;
        String ellipsis = "...";
        int limit = Math.max(0, width - this.textRenderer.getWidth(ellipsis));
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < value.length(); i++) {
            String next = out + String.valueOf(value.charAt(i));
            if (this.textRenderer.getWidth(next) > limit) break;
            out.append(value.charAt(i));
        }
        return out + ellipsis;
    }
}

