package dev.femboy.companion;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.Click;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.text.Text;

/**
 * Drag the two HUD groups around the screen. Offsets are stored in
 * femboy-companion.properties so a layout survives restarts and worlds.
 */
public class FemboyHudEditorScreen extends Screen {
    private static final int INFO_WIDTH = 150;
    private static final int INFO_HEIGHT = 66;
    private static final int CARD_WIDTH = 170;
    private static final int CARD_HEIGHT = 66;

    private final Screen parent;

    private int infoX;
    private int infoY;
    private int cardsX;
    private int cardsY;

    private int drag = 0; // 0 none, 1 info, 2 cards
    private double grabX;
    private double grabY;

    public FemboyHudEditorScreen(Screen parent) {
        super(Text.literal("HUD Layout"));
        this.parent = parent;
        this.infoX = FemboySettings.hudInfoX();
        this.infoY = FemboySettings.hudInfoY();
        this.cardsX = FemboySettings.hudCardsX();
        this.cardsY = FemboySettings.hudCardsY();
    }

    @Override
    public void renderBackground(DrawContext context, int mouseX, int mouseY, float delta) {
        // one blur per frame is reserved by the parent screen
    }

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        MinecraftClient client = MinecraftClient.getInstance();
        long now = System.currentTimeMillis();
        float pulse = (float) ((Math.sin(now / 520.0) + 1.0) / 2.0);

        int bgTop = FemboyTheme.lerp(FemboyTheme.current().panelTop, 0xFF07050A, 0.55F);
        int bgBottom = FemboyTheme.lerp(FemboyTheme.panel(), 0xFF050409, 0.65F);
        context.fillGradient(0, 0, this.width, this.height, bgTop, bgBottom);
        context.fillGradient(0, 0, this.width, 3, FemboyTheme.accent(0xCC), FemboyTheme.accent2(0x22));

        FemboyDraw.textCentered(context, client.textRenderer, "\u00A7d\u00A7lHUD Layout",
                this.width / 2, 14, FemboyTheme.text());
        FemboyDraw.textCentered(context, client.textRenderer,
                "Drag the boxes. Esc or Done saves.", this.width / 2, 30, FemboyTheme.muted());

        int infoLeft = 6 + infoX;
        int infoTop = 6 + infoY;
        int cardsLeft = this.width - 6 - CARD_WIDTH + cardsX;
        int cardsTop = 6 + cardsY;

        box(context, client, infoLeft, infoTop, INFO_WIDTH, INFO_HEIGHT, "Info panel", drag == 1, pulse);
        box(context, client, cardsLeft, cardsTop, CARD_WIDTH, CARD_HEIGHT, "Cards / right column", drag == 2, pulse);

        int buttonY = this.height - 34;
        int resetWidth = 110;
        int doneWidth = 110;
        int gap = 10;
        int total = resetWidth + doneWidth + gap;
        int startX = this.width / 2 - total / 2;

        boolean resetHover = FemboyDraw.inside(mouseX, mouseY, startX, buttonY, resetWidth, 20);
        FemboyDraw.rounded(context, startX, buttonY, resetWidth, 20, 8,
                resetHover ? FemboyTheme.accent(0x55) : FemboyTheme.panel(0xAA));
        FemboyDraw.textCentered(context, client.textRenderer, "Reset", startX + resetWidth / 2,
                buttonY + 6, FemboyTheme.text());

        int doneX = startX + resetWidth + gap;
        boolean doneHover = FemboyDraw.inside(mouseX, mouseY, doneX, buttonY, doneWidth, 20);
        FemboyDraw.rounded(context, doneX, buttonY, doneWidth, 20, 8,
                doneHover ? FemboyTheme.accent(0xFF) : FemboyTheme.accent(0xCC));
        FemboyDraw.textCentered(context, client.textRenderer, "Done", doneX + doneWidth / 2,
                buttonY + 6, 0xFF1A1020);

        super.render(context, mouseX, mouseY, delta);
    }

    private void box(DrawContext context, MinecraftClient client, int x, int y, int width, int height,
                     String label, boolean active, float pulse) {
        int border = active ? FemboyTheme.accent(0xFF) : FemboyTheme.accent(0x66 + (int) (pulse * 0x55));
        FemboyDraw.rounded(context, x, y, width, height, 10, FemboyTheme.withAlpha(FemboyTheme.panel(), 0x88));
        FemboyDraw.roundedOutline(context, x, y, width, height, 10, border);
        FemboyDraw.text(context, client.textRenderer, label, x + 8, y + 8, FemboyTheme.text());
        FemboyDraw.text(context, client.textRenderer, "\u00A77drag to move", x + 8, y + 22, FemboyTheme.muted());
    }

    @Override
    public boolean mouseClicked(Click click, boolean doubled) {
        double mouseX = click.x();
        double mouseY = click.y();
        if (click.button() != 0) return super.mouseClicked(click, doubled);

        int buttonY = this.height - 34;
        int resetWidth = 110;
        int doneWidth = 110;
        int gap = 10;
        int total = resetWidth + doneWidth + gap;
        int startX = this.width / 2 - total / 2;

        if (FemboyDraw.inside(mouseX, mouseY, startX, buttonY, resetWidth, 20)) {
            FemboySettings.resetHudOffsets();
            infoX = 0;
            infoY = 0;
            cardsX = 0;
            cardsY = 0;
            return true;
        }
        if (FemboyDraw.inside(mouseX, mouseY, startX + resetWidth + gap, buttonY, doneWidth, 20)) {
            saveAndClose();
            return true;
        }

        int infoLeft = 6 + infoX;
        int infoTop = 6 + infoY;
        if (FemboyDraw.inside(mouseX, mouseY, infoLeft, infoTop, INFO_WIDTH, INFO_HEIGHT)) {
            drag = 1;
            grabX = mouseX - infoLeft;
            grabY = mouseY - infoTop;
            return true;
        }

        int cardsLeft = this.width - 6 - CARD_WIDTH + cardsX;
        int cardsTop = 6 + cardsY;
        if (FemboyDraw.inside(mouseX, mouseY, cardsLeft, cardsTop, CARD_WIDTH, CARD_HEIGHT)) {
            drag = 2;
            grabX = mouseX - cardsLeft;
            grabY = mouseY - cardsTop;
            return true;
        }
        return super.mouseClicked(click, doubled);
    }

    @Override
    public boolean mouseDragged(Click click, double deltaX, double deltaY) {
        double mouseX = click.x();
        double mouseY = click.y();
        if (drag == 1) {
            infoX = (int) Math.round(mouseX - grabX) - 6;
            infoY = (int) Math.round(mouseY - grabY) - 6;
            return true;
        }
        if (drag == 2) {
            cardsX = (int) Math.round(mouseX - grabX) - (this.width - 6 - CARD_WIDTH);
            cardsY = (int) Math.round(mouseY - grabY) - 6;
            return true;
        }
        return super.mouseDragged(click, deltaX, deltaY);
    }

    @Override
    public boolean mouseReleased(Click click) {
        if (drag != 0) {
            drag = 0;
            FemboySettings.setHudOffsets(infoX, infoY, cardsX, cardsY);
            return true;
        }
        return super.mouseReleased(click);
    }

    private void saveAndClose() {
        FemboySettings.setHudOffsets(infoX, infoY, cardsX, cardsY);
        MinecraftClient.getInstance().setScreen(parent);
    }

    @Override
    public void close() {
        saveAndClose();
    }

    @Override
    public boolean shouldPause() {
        return false;
    }
}
