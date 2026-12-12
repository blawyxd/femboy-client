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

public class FemboyMenuScreen extends Screen {
    private static final int HEADER = 44;
    private static final int FOOTER = 50;
    private static final int SIDEBAR = 96;
    private static final int ROW = 20;
    private static final int GAP = 3;
    private static final int PAD = 10;

    private final Screen parent;

    private int panelLeft;
    private int panelTop;
    private int panelWidth;
    private int panelHeight;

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

    public FemboyMenuScreen(Screen parent) {
        super(Text.literal("Femboy Client"));
        this.parent = parent;
    }

    private static final class Paint {
        final ButtonWidget widget;
        final int x;
        final int y;
        final int width;
        final int height;
        final boolean active;
        final boolean alignLeft;

        Paint(ButtonWidget widget, int x, int y, int width, int height, boolean active, boolean alignLeft) {
            this.widget = widget;
            this.x = x;
            this.y = y;
            this.width = width;
            this.height = height;
            this.active = active;
            this.alignLeft = alignLeft;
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

        int maxWidth = Math.max(220, this.width - 16);
        int maxHeight = Math.max(180, this.height - 16);
        panelWidth = Math.min(740, maxWidth);
        panelHeight = Math.min(470, maxHeight);
        panelLeft = (this.width - panelWidth) / 2;
        panelTop = (this.height - panelHeight) / 2;

        contentLeft = panelLeft + SIDEBAR + 8;
        contentRight = panelLeft + panelWidth - PAD;
        contentTop = panelTop + HEADER + 8;
        contentBottom = panelTop + panelHeight - FOOTER;
        rowsTop = contentTop + 13;
        rowsBottom = contentBottom - 2;

        int contentWidth = contentRight - contentLeft;
        twoPane = contentWidth >= 400;
        listLeft = contentLeft;
        listWidth = twoPane ? (contentWidth - 10) / 2 : contentWidth;

        optionsX = twoPane ? listLeft + listWidth + 10 : contentLeft;
        optionsWidth = twoPane ? contentRight - optionsX : contentWidth;
        optionsTop = twoPane ? rowsTop : contentTop + 22;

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
        int x = panelLeft + 6;
        int width = SIDEBAR - 12;
        int available = Math.max(1, contentBottom - contentTop);
        int height = Math.min(ROW, Math.max(12, available / Math.max(1, categories.size()) - GAP));
        int y = contentTop;

        for (String name : categories) {
            ButtonWidget button = ButtonWidget.builder(Text.literal(name), b -> {
                category = name;
                selected = null;
                listScroll = 0;
                optScroll = 0;
                dirty = true;
            }).dimensions(x, y, width, height).build();
            addPaint(button, x, y, width, height, name.equals(category), false);
            y += height + GAP;
        }
    }

    private void buildModules() {
        if (!twoPane && selected != null) return;

        List<FemboySettings.Module> modules = FemboySettings.modulesIn(category);
        int contentHeight = modules.size() * (ROW + GAP) + 2;
        listMaxScroll = Math.max(0, contentHeight - (rowsBottom - rowsTop));
        listScroll = Math.max(0, Math.min(listScroll, listMaxScroll));

        labels.add(new Label("\u00A7d\u25B8 " + fit(category, listWidth - 6), listLeft, contentTop,
                FemboyTheme.accent()));

        for (int i = 0; i < modules.size(); i++) {
            FemboySettings.Module module = modules.get(i);
            int y = rowsTop - listScroll + i * (ROW + GAP);
            if (y < rowsTop || y + ROW > rowsBottom) continue;

            int toggleWidth = listWidth - 25;
            ButtonWidget toggle = ButtonWidget.builder(Text.literal(module.name), b -> {
                FemboySettings.toggle(module.id, MinecraftClient.getInstance());
                dirty = true;
            }).dimensions(listLeft, y, toggleWidth, ROW).build();
            toggle.setTooltip(Tooltip.of(Text.literal(module.description)));
            addPaint(toggle, listLeft, y, toggleWidth, ROW, module.enabled, true);

            int gearX = listLeft + toggleWidth + 4;
            ButtonWidget gear = ButtonWidget.builder(Text.literal(">"), b -> {
                selected = selected != null && selected.equals(module.id) ? null : module.id;
                optScroll = 0;
                dirty = true;
            }).dimensions(gearX, y, 21, ROW).build();
            addPaint(gear, gearX, y, 21, ROW,
                    selected != null && selected.equals(module.id), false);
        }

        if (twoPane && selected != null) {
            labels.add(new Label("\u00A7d\u203A " + fit(FemboySettings.module(selected).name,
                    optionsWidth - 8), optionsX, contentTop, FemboyTheme.accent()));
        }
    }

    private void buildOptions() {
        if (selected == null) {
            if (twoPane) {
                labels.add(new Label("\u00A77Pick a module, then press \u00A7d>", optionsX, rowsTop + 6,
                        FemboyTheme.muted()));
                labels.add(new Label("\u00A77to edit every setting it has.", optionsX, rowsTop + 18,
                        FemboyTheme.muted()));
            }
            return;
        }

        FemboySettings.Module module = FemboySettings.module(selected);
        if (module == null) return;

        int top = optionsTop;
        if (!twoPane) {
            ButtonWidget back = ButtonWidget.builder(Text.literal("< Modules"), b -> {
                selected = null;
                optScroll = 0;
                dirty = true;
            }).dimensions(contentLeft, contentTop, 80, 16).build();
            addPaint(back, contentLeft, contentTop, 80, 16, false, false);
        }

        List<FemboySettings.Opt> opts = module.opts;
        int contentHeight = 30 + opts.size() * 26 + 2;
        optMaxScroll = Math.max(0, contentHeight - (contentBottom - top));
        optScroll = Math.max(0, Math.min(optScroll, optMaxScroll));

        int y = top - optScroll;

        if (y + 30 >= top && y <= contentBottom) {
            labels.add(new Label("\u00A77" + fit(module.description, optionsWidth - 8),
                    optionsX, y + 3, FemboyTheme.muted()));
        }
        y += 30;

        for (FemboySettings.Opt opt : opts) {
            int rowY = y;
            y += 26;
            if (rowY + 22 < top || rowY > contentBottom) continue;

            labels.add(new Label(fit(opt.label, optionsWidth / 2), optionsX + 2, rowY + 7,
                    FemboyTheme.text()));

            int right = optionsX + optionsWidth - 4;
            switch (opt.type) {
                case TOGGLE -> {
                    int width = 48;
                    int x = right - width;
                    ButtonWidget toggle = ButtonWidget.builder(
                            Text.literal(opt.asBool() ? "ON" : "OFF"), b -> {
                                FemboySettings.setOpt(module.id, opt.key,
                                        Boolean.toString(!opt.asBool()), MinecraftClient.getInstance());
                                dirty = true;
                            }).dimensions(x, rowY + 2, width, 18).build();
                    addPaint(toggle, x, rowY + 2, width, 18, opt.asBool(), false);
                }
                case SLIDER -> {
                    int plusX = right - 18;
                    int minusX = plusX - 54 - 18;
                    ButtonWidget minus = ButtonWidget.builder(Text.literal("-"), b -> {
                        FemboySettings.bump(module.id, opt.key, -1, MinecraftClient.getInstance());
                        dirty = true;
                    }).dimensions(minusX, rowY + 2, 18, 18).build();
                    addPaint(minus, minusX, rowY + 2, 18, 18, false, false);

                    String value = opt.display();
                    int valueCenter = minusX + 18 + 27;
                    labels.add(new Label(value,
                            valueCenter - this.textRenderer.getWidth(value) / 2, rowY + 7,
                            FemboyTheme.current().accent2));

                    ButtonWidget plus = ButtonWidget.builder(Text.literal("+"), b -> {
                        FemboySettings.bump(module.id, opt.key, 1, MinecraftClient.getInstance());
                        dirty = true;
                    }).dimensions(plusX, rowY + 2, 18, 18).build();
                    addPaint(plus, plusX, rowY + 2, 18, 18, false, false);
                }
                case CHOICE -> {
                    int width = Math.min(96, Math.max(64, optionsWidth / 2));
                    int x = right - width;
                    ButtonWidget cycle = ButtonWidget.builder(Text.literal(opt.value), b -> {
                        FemboySettings.bump(module.id, opt.key, 1, MinecraftClient.getInstance());
                        dirty = true;
                    }).dimensions(x, rowY + 2, width, 18).build();
                    addPaint(cycle, x, rowY + 2, width, 18, true, false);
                }
                case TEXT -> {
                    int width = Math.min(132, Math.max(80, optionsWidth / 2));
                    TextFieldWidget field = new TextFieldWidget(this.textRenderer,
                            right - width, rowY + 2, width, 18, Text.literal(opt.label));
                    field.setMaxLength(160);
                    field.setText(opt.value);
                    field.setChangedListener(value ->
                            FemboySettings.setOpt(module.id, opt.key, value,
                                    MinecraftClient.getInstance()));
                    this.addDrawableChild(field);
                }
                case ACTION -> {
                    int width = 70;
                    int x = right - width;
                    ButtonWidget run = ButtonWidget.builder(Text.literal(opt.label), b -> {
                        FemboySettings.setOpt(module.id, opt.key, "run",
                                MinecraftClient.getInstance());
                        dirty = true;
                    }).dimensions(x, rowY + 2, width, 18).build();
                    addPaint(run, x, rowY + 2, width, 18, false, false);
                }
            }
        }

        if (opts.isEmpty()) {
            labels.add(new Label("\u00A77No settings. It just works.",
                    optionsX, y + 6, FemboyTheme.muted()));
        }
    }

    private void buildFooter() {
        int left = panelLeft + PAD;
        int width = panelWidth - PAD * 2;
        int rowOne = panelTop + panelHeight - FOOTER + 2;
        int rowTwo = panelTop + panelHeight - 24;

        int themeWidth = (width - GAP * 2) * 42 / 100;
        int pauseWidth = (width - GAP * 2) * 30 / 100;
        int waypointWidth = width - GAP * 2 - themeWidth - pauseWidth;

        ButtonWidget theme = ButtonWidget.builder(
                Text.literal("Theme: " + FemboyTheme.currentName()), b -> {
                    FemboyTheme.cycle(1);
                    FemboySettings.setTheme(MinecraftClient.getInstance(), FemboyTheme.currentId());
                    dirty = true;
                }).dimensions(left, rowOne, themeWidth, 18).build();
        addPaint(theme, left, rowOne, themeWidth, 18, true, false);

        ButtonWidget pause = ButtonWidget.builder(
                Text.literal("Pause: " + (FemboySettings.pauseInMenu ? "ON" : "OFF")), b -> {
                    FemboySettings.pauseInMenu = !FemboySettings.pauseInMenu;
                    FemboySettings.save();
                    dirty = true;
                }).dimensions(left + themeWidth + GAP, rowOne, pauseWidth, 18).build();
        addPaint(pause, left + themeWidth + GAP, rowOne, pauseWidth, 18,
                FemboySettings.pauseInMenu, false);

        int waypointX = left + themeWidth + pauseWidth + GAP * 2;
        ButtonWidget waypoint = ButtonWidget.builder(Text.literal("Set Waypoint"), b -> {
            FemboySettings.addWaypoint(MinecraftClient.getInstance());
            dirty = true;
        }).dimensions(waypointX, rowOne, waypointWidth, 18).build();
        addPaint(waypoint, waypointX, rowOne, waypointWidth, 18, false, false);

        int third = (width - GAP * 2) / 3;
        ButtonWidget hud = ButtonWidget.builder(Text.literal("HUD Layout"), b ->
                MinecraftClient.getInstance().setScreen(new FemboyHudEditorScreen(this))
        ).dimensions(left, rowTwo, third, 18).build();
        addPaint(hud, left, rowTwo, third, 18, false, false);

        ButtonWidget mods = ButtonWidget.builder(Text.literal("Mods Folder"), b -> {
            try {
                java.io.File folder = new java.io.File(MinecraftClient.getInstance().runDirectory, "mods");
                folder.mkdirs();
                Util.getOperatingSystem().open(folder.toURI());
            } catch (Throwable ignored) {
            }
        }).dimensions(left + third + GAP, rowTwo, third, 18).build();
        addPaint(mods, left + third + GAP, rowTwo, third, 18, false, false);

        ButtonWidget close = ButtonWidget.builder(Text.literal("Close"), b -> close())
                .dimensions(left + (third + GAP) * 2, rowTwo, width - (third + GAP) * 2, 18).build();
        addPaint(close, left + (third + GAP) * 2, rowTwo, width - (third + GAP) * 2, 18, false, false);
    }

    private void addPaint(ButtonWidget widget, int x, int y, int width, int height,
                          boolean active, boolean alignLeft) {
        this.addDrawableChild(widget);
        paints.add(new Paint(widget, x, y, width, height, active, alignLeft));
    }

    // ------------------------------------------------------------------ input

    @Override
    public boolean mouseScrolled(double mouseX, double mouseY, double horizontal, double vertical) {
        if (vertical == 0.0) return super.mouseScrolled(mouseX, mouseY, horizontal, vertical);

        int step = (int) Math.round(vertical * 22.0);

        if (inside(mouseX, mouseY, listLeft, rowsTop, listWidth, rowsBottom - rowsTop)
                && listMaxScroll > 0) {
            listScroll = clamp(listScroll - step, 0, listMaxScroll);
            dirty = true;
            return true;
        }
        if (selected != null
                && inside(mouseX, mouseY, optionsX, optionsTop, optionsWidth, contentBottom - optionsTop)
                && optMaxScroll > 0) {
            optScroll = clamp(optScroll - step, 0, optMaxScroll);
            dirty = true;
            return true;
        }
        return super.mouseScrolled(mouseX, mouseY, horizontal, vertical);
    }

    private static boolean inside(double mouseX, double mouseY, int x, int y, int width, int height) {
        return mouseX >= x && mouseX < x + width && mouseY >= y && mouseY < y + height;
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    @Override
    public void close() {
        FemboySettings.flush();
        MinecraftClient.getInstance().setScreen(parent);
    }

    @Override
    public boolean shouldPause() {
        return FemboySettings.pauseInMenu;
    }

    @Override
    public void renderBackground(DrawContext context, int mouseX, int mouseY, float delta) {
        // Vanilla blur only runs once per frame; the menu paints its own dim instead.
    }

    // ------------------------------------------------------------------ render

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        FemboySettings.load(MinecraftClient.getInstance());
        if (dirty) {
            dirty = false;
            this.clearAndInit();
        }

        int right = panelLeft + panelWidth;
        long now = System.currentTimeMillis();
        float pulse = (float) ((Math.sin(now / 620.0) + 1.0) / 2.0);

        int bgTop = FemboyTheme.lerp(FemboyTheme.current().panelTop, 0xFF07050A, 0.55F);
        int bgBottom = FemboyTheme.lerp(FemboyTheme.panel(), 0xFF050409, 0.65F);
        context.fillGradient(0, 0, this.width, this.height, bgTop, bgBottom);
        context.fillGradient(0, 0, this.width, 3, FemboyTheme.accent(0xCC), FemboyTheme.accent2(0x22));
        context.fillGradient(0, this.height - 3, this.width, this.height,
                FemboyTheme.accent2(0x22), FemboyTheme.accent(0xCC));

        FemboyDraw.rounded(context, panelLeft - 1, panelTop - 1, panelWidth + 2, panelHeight + 2,
                15, FemboyTheme.accent(0x40 + (int) (pulse * 0x40)));
        FemboyDraw.rounded(context, panelLeft, panelTop, panelWidth, panelHeight, 14,
                FemboyTheme.panel(0xF6));
        FemboyDraw.roundedOutline(context, panelLeft, panelTop, panelWidth, panelHeight, 14,
                FemboyTheme.accent(0x66));

        FemboyDraw.roundedGradient(context, panelLeft, panelTop, panelWidth, HEADER, 14,
                FemboyTheme.current().panelTop, FemboyTheme.panel(0xF6));
        context.fill(panelLeft + 14, panelTop + HEADER - 1, right - 14, panelTop + HEADER,
                FemboyTheme.accent(0x99));
        int shimmerWidth = 60;
        int shimmerX = panelLeft + 14 + (int) ((panelWidth - 28 - shimmerWidth) * pulse);
        context.fillGradient(shimmerX, panelTop + HEADER - 1, shimmerX + shimmerWidth,
                panelTop + HEADER, FemboyTheme.accent(0x00), FemboyTheme.accent2(0xFF));

        this.label(context, "\u00A7d\u00A7lFemboy Client",
                panelLeft + 14, panelTop + 8, FemboyTheme.text());

        String subtitle = "\u00A77v" + FemboySettings.VERSION + "  \u00A78|  \u00A77"
                + FemboyTheme.currentName() + " theme  \u00A78|  \u00A77Right Shift menu"
                + "  \u00A78|  \u00A77C zoom";
        this.label(context, subtitle, panelLeft + 14, panelTop + 24,
                FemboyTheme.muted());

        drawHearts(context, right - 62, panelTop + 10, now);

        FemboyDraw.rounded(context, panelLeft + 4, contentTop - 6, SIDEBAR,
                contentBottom - contentTop + 8, 10,
                FemboyTheme.withAlpha(FemboyTheme.current().panelTop, 0x55));

        if (twoPane) {
            panelBase(context, listLeft, rowsTop, listWidth, rowsBottom - rowsTop);
            panelBase(context, optionsX, rowsTop, optionsWidth, rowsBottom - rowsTop);
        } else if (selected == null) {
            panelBase(context, listLeft, rowsTop, listWidth, rowsBottom - rowsTop);
        } else {
            panelBase(context, optionsX, rowsTop, optionsWidth, rowsBottom - rowsTop);
        }

        for (Label label : labels) {
            this.label(context, label.text, label.x, label.y, label.color);
        }

        super.render(context, mouseX, mouseY, delta);

        for (Paint paint : paints) {
            drawPaint(context, paint);
        }

        if (twoPane || selected == null) {
            drawScrollbar(context, listLeft + listWidth - 3, rowsTop, rowsBottom - rowsTop,
                    listScroll, listMaxScroll);
        }
        if (selected != null) {
            drawScrollbar(context, optionsX + optionsWidth - 3, optionsTop,
                    contentBottom - optionsTop, optScroll, optMaxScroll);
        }
    }

    private void label(DrawContext context, String text, int x, int y, int color) {
        context.drawText(this.textRenderer, text, x, y, color, false);
    }

    private void panelBase(DrawContext context, int x, int y, int width, int height) {
        FemboyDraw.rounded(context, x, y, width, height, 8, 0x30000000);
        FemboyDraw.roundedOutline(context, x, y, width, height, 8,
                FemboyTheme.accent(0x22));
    }

    private void drawHearts(DrawContext context, int x, int y, long now) {
        for (int i = 0; i < 3; i++) {
            float bob = (float) Math.sin(now / 700.0 + i * 1.3) * 3.0F;
            int color = FemboyTheme.withAlpha(i == 1 ? FemboyTheme.current().accent2
                    : FemboyTheme.current().accent, 0x88 + i * 0x30);
            this.label(context, "\u2665", x + i * 14, y + (int) bob, color);
        }
    }

    private void drawPaint(DrawContext context, Paint paint) {
        String message = fit(paint.widget.getMessage().getString(), paint.width - 10);
        boolean hovered = paint.widget.isHovered();
        int accent = FemboyTheme.current().accent;

        int background;
        int border;
        if (paint.active) {
            background = hovered ? FemboyTheme.lerp(accent, 0xFFFFFFFF, 0.3F) : accent;
            border = FemboyTheme.withAlpha(0xFFFFFFFF, 0xAA);
        } else {
            background = hovered ? FemboyTheme.current().panelTop : FemboyTheme.panel(0xFF);
            border = hovered ? FemboyTheme.accent(0x99) : FemboyTheme.accent(0x33);
        }

        FemboyDraw.rounded(context, paint.x, paint.y, paint.width, paint.height, 6, border);
        FemboyDraw.rounded(context, paint.x + 1, paint.y + 1, paint.width - 2, paint.height - 2,
                5, background);

        int textColor = paint.active ? 0xFF1A1020 : FemboyTheme.text();
        int textX = paint.alignLeft
                ? paint.x + 6
                : paint.x + (paint.width - this.textRenderer.getWidth(message)) / 2;
        int textY = paint.y + (paint.height - 8) / 2 + 1;
        this.label(context, message, textX, textY, textColor);
    }

    private void drawScrollbar(DrawContext context, int x, int y, int height, int scroll, int max) {
        if (max <= 0 || height <= 0) return;
        int thumb = Math.max(16, height * height / (height + max));
        int travel = height - thumb;
        int top = y + (int) ((long) travel * scroll / Math.max(1, max));
        FemboyDraw.rounded(context, x, y, 2, height, 1, FemboyTheme.accent(0x22));
        FemboyDraw.rounded(context, x, top, 2, thumb, 1, FemboyTheme.accent(0xCC));
    }

    private String fit(String value, int width) {
        if (this.textRenderer.getWidth(value) <= width) return value;
        String ellipsis = "...";
        int limit = Math.max(0, width - this.textRenderer.getWidth(ellipsis));
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < value.length(); i++) {
            String next = out.toString() + value.charAt(i);
            if (this.textRenderer.getWidth(next) > limit) break;
            out.append(value.charAt(i));
        }
        return out + ellipsis;
    }
}
