package dev.femboy.companion;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.text.Text;

import java.util.ArrayList;
import java.util.List;

public class FemboyMenuScreen extends Screen {
    private static final int GAP = 6;
    private static final int ROW_HEIGHT = 18;

    private final Screen parent;

    private int panelLeft;
    private int panelTop;
    private int panelWidth;
    private int panelHeight;
    private int contentTop;
    private int contentBottom;
    private int contentHeight;
    private int scroll;
    private int maxScroll;

    private final List<Header> headers = new ArrayList<>();
    private final List<CuteButton> buttons = new ArrayList<>();

    private static final class Header {
        final int y;
        final String text;

        Header(int y, String text) {
            this.y = y;
            this.text = text;
        }
    }

    private static final class CuteButton {
        final ButtonWidget widget;
        final int x;
        final int y;
        final int width;
        final int height;
        final boolean active;

        CuteButton(ButtonWidget widget, int x, int y, int width, int height, boolean active) {
            this.widget = widget;
            this.x = x;
            this.y = y;
            this.width = width;
            this.height = height;
            this.active = active;
        }
    }

    protected FemboyMenuScreen(Screen parent) {
        super(Text.literal("Femboy Client"));
        this.parent = parent;
    }

    @Override
    protected void init() {
        panelWidth = Math.min(520, Math.max(320, this.width - 30));
        panelHeight = Math.min(360, Math.max(240, this.height - 30));
        panelLeft = (this.width - panelWidth) / 2;
        panelTop = (this.height - panelHeight) / 2;
        contentTop = panelTop + 44;
        contentBottom = panelTop + panelHeight - 62;

        headers.clear();
        buttons.clear();

        buildModuleGrid();
        buildSettingsRow();
        buildFooterRow();
    }

    private void buildModuleGrid() {
        List<FemboySettings.Module> modules = FemboySettings.modules();
        int columns = panelWidth >= 460 ? 3 : 2;
        int inner = panelWidth - 24;
        int buttonWidth = (inner - GAP * (columns - 1)) / columns;

        List<Integer> moduleRows = new ArrayList<>();
        List<Integer> moduleColumns = new ArrayList<>();
        List<String> headerTexts = new ArrayList<>();
        List<Integer> headerRows = new ArrayList<>();

        int relative = 0;
        int index = 0;
        while (index < modules.size()) {
            String category = modules.get(index).category;
            headerTexts.add(category);
            headerRows.add(relative);
            relative += 18;

            int start = index;
            while (index < modules.size() && modules.get(index).category.equals(category)) index++;
            int count = index - start;

            for (int i = 0; i < count; i++) {
                moduleRows.add(relative);
                moduleColumns.add(i % columns);
                if ((i + 1) % columns == 0) relative += ROW_HEIGHT + GAP;
            }
            if (count % columns != 0) relative += ROW_HEIGHT + GAP;
            relative += 6;
        }

        contentHeight = Math.max(1, relative);
        maxScroll = Math.max(0, contentHeight - (contentBottom - contentTop));
        scroll = Math.max(0, Math.min(scroll, maxScroll));

        for (int i = 0; i < headerTexts.size(); i++) {
            int y = contentTop - scroll + headerRows.get(i);
            if (y + 10 >= contentTop && y + 10 <= contentBottom) {
                headers.add(new Header(y, headerTexts.get(i)));
            }
        }

        for (int i = 0; i < modules.size(); i++) {
            FemboySettings.Module module = modules.get(i);
            int y = contentTop - scroll + moduleRows.get(i);
            if (y < contentTop || y + ROW_HEIGHT > contentBottom) continue;

            int column = moduleColumns.get(i);
            int x = panelLeft + 12 + column * (buttonWidth + GAP);

            ButtonWidget button = ButtonWidget.builder(labelFor(module), b -> {
                FemboySettings.toggle(module.id, MinecraftClient.getInstance());
                b.setMessage(labelFor(module));
            }).dimensions(x, y, buttonWidth, ROW_HEIGHT).build();

            add(button, x, y, buttonWidth, ROW_HEIGHT, module.enabled);
        }
    }

    private void buildSettingsRow() {
        int y = panelTop + panelHeight - 54;
        int x = panelLeft + 12;
        int inner = panelWidth - 24;

        int pauseWidth = Math.max(70, inner * 26 / 100);
        int fovMinusWidth = Math.max(45, inner * 11 / 100);
        int fovPlusWidth = Math.max(50, inner * 15 / 100);
        int stopwatchWidth = Math.max(65, inner * 24 / 100);
        int used = pauseWidth + fovMinusWidth + fovPlusWidth + stopwatchWidth + GAP * 4;
        int resetWidth = inner - used;
        if (resetWidth < 36) {
            stopwatchWidth = Math.max(58, stopwatchWidth - (36 - resetWidth));
            resetWidth = 36;
        }

        ButtonWidget pause = ButtonWidget.builder(
                Text.literal("Pause: " + (FemboySettings.pauseInMenu ? "\u00A7aON" : "\u00A77OFF")), b -> {
                    FemboySettings.pauseInMenu = !FemboySettings.pauseInMenu;
                    b.setMessage(Text.literal("Pause: " + (FemboySettings.pauseInMenu ? "\u00A7aON" : "\u00A77OFF")));
                }).dimensions(x, y, pauseWidth, ROW_HEIGHT).build();
        add(pause, x, y, pauseWidth, ROW_HEIGHT, FemboySettings.pauseInMenu);
        x += pauseWidth + GAP;

        ButtonWidget fovMinus = ButtonWidget.builder(Text.literal("FOV -"), b ->
                FemboySettings.changeFov(MinecraftClient.getInstance(), -5)
        ).dimensions(x, y, fovMinusWidth, ROW_HEIGHT).build();
        add(fovMinus, x, y, fovMinusWidth, ROW_HEIGHT, FemboySettings.on("fov"));
        x += fovMinusWidth + GAP;

        ButtonWidget fovPlus = ButtonWidget.builder(
                Text.literal("FOV \u00A7d" + FemboySettings.fovValue), b ->
                        FemboySettings.changeFov(MinecraftClient.getInstance(), 5)
        ).dimensions(x, y, fovPlusWidth, ROW_HEIGHT).build();
        add(fovPlus, x, y, fovPlusWidth, ROW_HEIGHT, FemboySettings.on("fov"));
        x += fovPlusWidth + GAP;

        ButtonWidget stopwatch = ButtonWidget.builder(
                Text.literal(FemboySettings.stopwatchRunning
                        ? "Stop " + FemboySettings.stopwatchLabel()
                        : "Start " + FemboySettings.stopwatchLabel()), b -> {
                    FemboySettings.toggleStopwatch();
                    b.setMessage(Text.literal(FemboySettings.stopwatchRunning
                            ? "Stop " + FemboySettings.stopwatchLabel()
                            : "Start " + FemboySettings.stopwatchLabel()));
                }).dimensions(x, y, stopwatchWidth, ROW_HEIGHT).build();
        add(stopwatch, x, y, stopwatchWidth, ROW_HEIGHT, FemboySettings.stopwatchRunning);
        x += stopwatchWidth + GAP;

        ButtonWidget reset = ButtonWidget.builder(Text.literal("Reset"), b ->
                FemboySettings.resetStopwatch()
        ).dimensions(x, y, resetWidth, ROW_HEIGHT).build();
        add(reset, x, y, resetWidth, ROW_HEIGHT, false);
    }

    private void buildFooterRow() {
        int y = panelTop + panelHeight - 28;
        int inner = panelWidth - 24;
        int buttonWidth = (inner - GAP * 2) / 3;
        int x = panelLeft + 12;

        ButtonWidget mods = ButtonWidget.builder(Text.literal("Mods Folder"), b -> {
            try {
                java.io.File folder = new java.io.File(MinecraftClient.getInstance().runDirectory, "mods");
                folder.mkdirs();
                UtilOpen.open(folder.toURI().toString());
            } catch (Throwable ignored) {
            }
        }).dimensions(x, y, buttonWidth, ROW_HEIGHT).build();
        add(mods, x, y, buttonWidth, ROW_HEIGHT, false);
        x += buttonWidth + GAP;

        ButtonWidget modrinth = ButtonWidget.builder(Text.literal("Open Modrinth"), b -> {
            try {
                UtilOpen.open("https://modrinth.com/mods");
            } catch (Throwable ignored) {
            }
        }).dimensions(x, y, buttonWidth, ROW_HEIGHT).build();
        add(modrinth, x, y, buttonWidth, ROW_HEIGHT, false);
        x += buttonWidth + GAP;

        int closeWidth = panelLeft + panelWidth - 12 - x;
        ButtonWidget close = ButtonWidget.builder(Text.literal("Close"), b -> close())
                .dimensions(x, y, closeWidth, ROW_HEIGHT).build();
        add(close, x, y, closeWidth, ROW_HEIGHT, false);
    }

    private void add(ButtonWidget button, int x, int y, int width, int height, boolean active) {
        this.addDrawableChild(button);
        this.buttons.add(new CuteButton(button, x, y, width, height, active));
    }

    private Text labelFor(FemboySettings.Module module) {
        return Text.literal(module.name + " " + (module.enabled ? "\u00A7aON" : "\u00A77OFF"));
    }

    @Override
    public void close() {
        MinecraftClient client = MinecraftClient.getInstance();
        client.setScreen(parent);
    }

    @Override
    public boolean shouldPause() {
        return FemboySettings.pauseInMenu;
    }

    @Override
    public void renderBackground(DrawContext context, int mouseX, int mouseY, float delta) {
        // Own dim instead of the vanilla one: the vanilla path applies a blur that can
        // only run once per frame and stutters while the world keeps rendering.
    }

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        FemboySettings.load(MinecraftClient.getInstance());

        context.fill(0, 0, this.width, this.height, 0x66100810);

        int right = panelLeft + panelWidth;
        int bottom = panelTop + panelHeight;
        long now = System.currentTimeMillis();
        float pulse = (float) ((Math.sin(now / 700.0) + 1.0) / 2.0);
        int accentAlpha = 0x66 + (int) (pulse * 0x66);

        // drop shadow + body
        context.fill(panelLeft + 4, panelTop + 5, right + 4, bottom + 5, 0x55000000);
        context.fill(panelLeft - 1, panelTop - 1, right + 1, bottom + 1, (accentAlpha << 24) | 0x00F09BC8);
        context.fill(panelLeft, panelTop, right, bottom, 0xF2120E16);

        // header gradient
        context.fillGradient(panelLeft, panelTop, right, panelTop + 38, 0xFF3A1F42, 0xFF1D1224);
        context.fill(panelLeft, panelTop + 38, right, panelTop + 39, 0xFFF09BC8);

        context.drawCenteredTextWithShadow(this.textRenderer,
                Text.literal("\u00A7d\u00A7lFemboy Client"), this.width / 2, panelTop + 8, 0xFFF6C9E3);
        context.drawCenteredTextWithShadow(this.textRenderer,
                Text.literal("\u00A77v" + FemboySettings.VERSION
                        + "  \u00A78|  \u00A77Right Shift = menu  \u00A78|  \u00A77C = zoom"
                        + "  \u00A78|  \u00A77Pause " + (FemboySettings.pauseInMenu ? "\u00A7aON" : "\u00A7cOFF")),
                this.width / 2, panelTop + 23, 0xFFCCB9C8);

        for (Header header : headers) {
            context.drawTextWithShadow(this.textRenderer,
                    Text.literal("\u00A7d\u25B8 \u00A7l" + header.text), panelLeft + 12, header.y, 0xFFF2A8D3);
        }

        super.render(context, mouseX, mouseY, delta);

        for (CuteButton button : buttons) {
            boolean hovered = button.widget.isHovered();
            int background;
            int border;
            if (button.active) {
                background = hovered ? 0xF44A2A58 : 0xE63A2046;
                border = hovered ? 0xFFFDE3F1 : 0xFFF09BC8;
            } else {
                background = hovered ? 0xE62A1B2C : 0xCC1B1219;
                border = hovered ? 0x99F09BC8 : 0x44F09BC8;
            }

            context.fill(button.x, button.y, button.x + button.width, button.y + button.height, border);
            context.fill(button.x + 1, button.y + 1,
                    button.x + button.width - 1, button.y + button.height - 1, background);

            String message = button.widget.getMessage().getString();
            int textWidth = this.textRenderer.getWidth(message);
            int textX = button.x + (button.width - textWidth) / 2;
            int textY = button.y + (button.height - 8) / 2;
            context.drawTextWithShadow(this.textRenderer, message, textX, textY, 0xFFFFFFFF);
        }

        drawScrollbar(context);
    }

    private void drawScrollbar(DrawContext context) {
        if (maxScroll <= 0) return;

        int trackX = panelLeft + panelWidth - 7;
        int trackTop = contentTop;
        int trackBottom = contentBottom;
        int trackHeight = trackBottom - trackTop;
        int thumbHeight = Math.max(20, trackHeight * (contentBottom - contentTop) / contentHeight);
        int travel = trackHeight - thumbHeight;
        int thumbTop = trackTop + (int) ((long) travel * scroll / Math.max(1, maxScroll));

        context.fill(trackX, trackTop, trackX + 2, trackBottom, 0x33000000);
        context.fill(trackX, thumbTop, trackX + 2, thumbTop + thumbHeight, 0xCCF09BC8);
    }

    @Override
    public boolean mouseScrolled(double mouseX, double mouseY, double horizontalAmount, double verticalAmount) {
        if (verticalAmount != 0.0 && maxScroll > 0) {
            int step = (int) Math.round(verticalAmount * 20.0);
            scroll = Math.max(0, Math.min(scroll - step, maxScroll));
            this.clearAndInit();
            return true;
        }
        return super.mouseScrolled(mouseX, mouseY, horizontalAmount, verticalAmount);
    }
}
