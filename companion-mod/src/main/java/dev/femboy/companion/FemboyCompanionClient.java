package dev.femboy.companion;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import org.lwjgl.glfw.GLFW;

public class FemboyCompanionClient implements ClientModInitializer {
    public static final String MOD_ID = "femboy-companion";

    private static KeyBinding openMenuKey;
    private static KeyBinding zoomKey;
    private static KeyBinding freelookKey;
    private static KeyBinding snaplookKey;
    private static KeyBinding autoTextKey;

    @Override
    public void onInitializeClient() {
        openMenuKey = KeyBindingHelper.registerKeyBinding(KeyBindingCompat.create(
                "key.femboy-companion.open_menu",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_RIGHT_SHIFT
        ));
        zoomKey = KeyBindingHelper.registerKeyBinding(KeyBindingCompat.create(
                "key.femboy-companion.zoom",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_C
        ));
        freelookKey = KeyBindingHelper.registerKeyBinding(KeyBindingCompat.create(
                "key.femboy-companion.freelook",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_LEFT_ALT
        ));
        snaplookKey = KeyBindingHelper.registerKeyBinding(KeyBindingCompat.create(
                "key.femboy-companion.snaplook",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_V
        ));
        autoTextKey = KeyBindingHelper.registerKeyBinding(KeyBindingCompat.create(
                "key.femboy-companion.autotext",
                InputUtil.Type.KEYSYM,
                GLFW.GLFW_KEY_G
        ));

        ClientReceiveMessageEvents.GAME.register((message, overlay) ->
                FemboySettings.onGameMessage(message.getString()));
        ClientReceiveMessageEvents.CHAT.register((message, signed, sender, params, timestamp) ->
                FemboySettings.onChatMessage(message.getString()));

        ClientTickEvents.END_CLIENT_TICK.register(client -> {
            while (openMenuKey.wasPressed()) {
                if (client.player != null) {
                    client.setScreen(new FemboyMenuScreen(client.currentScreen));
                }
            }
            while (autoTextKey.wasPressed()) {
                sendAutoText(client);
            }
            FemboyHud.tick(client);
            FemboyOptions.apply(client);
        });

        FemboyHud.register();
    }

    private static void sendAutoText(MinecraftClient client) {
        if (client.player == null || client.getNetworkHandler() == null) return;
        if (!FemboySettings.on("autotext")) return;

        String message = FemboySettings.optStr("autotext", "message").trim();
        if (message.isEmpty()) return;

        try {
            if (message.startsWith("/")) {
                client.getNetworkHandler().sendChatCommand(message.substring(1));
            } else {
                client.getNetworkHandler().sendChatMessage(message);
            }
        } catch (Throwable ignored) {
        }
    }

    public static boolean isZoomKeyPressed() {
        return zoomKey != null && zoomKey.isPressed();
    }

    public static boolean isFreelookKeyPressed() {
        return freelookKey != null && freelookKey.isPressed();
    }

    public static boolean isSnaplookKeyPressed() {
        return snaplookKey != null && snaplookKey.isPressed();
    }
}
