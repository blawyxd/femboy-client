package dev.femboy.companion;

import net.minecraft.util.Util;
import java.net.URI;

public final class UtilOpen {
    private UtilOpen() {}
    public static void open(String url) {
        try {
            Util.getOperatingSystem().open(new URI(url));
        } catch (Throwable ignored) {
        }
    }
}
