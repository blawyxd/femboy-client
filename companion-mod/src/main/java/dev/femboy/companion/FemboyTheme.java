package dev.femboy.companion;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Palettes mirror the launcher's themes so the in-game menu feels like the same program.
 */
public final class FemboyTheme {
    public static final class Theme {
        public final String id;
        public final String name;
        public final int accent;
        public final int accent2;
        public final int panel;
        public final int panelTop;
        public final int text;
        public final int muted;

        Theme(String id, String name, int accent, int accent2, int panel, int panelTop) {
            this.id = id;
            this.name = name;
            this.accent = accent;
            this.accent2 = accent2;
            this.panel = panel;
            this.panelTop = panelTop;
            this.text = 0xFFF7EFF6;
            this.muted = 0xFFB9A9B8;
        }
    }

    private static final Map<String, Theme> THEMES = new LinkedHashMap<>();
    private static String currentId = "femboy";

    static {
        add("femboy", "Femboy", 0xFFF09BC8, 0xFFB692E6, 0xFF1D1722, 0xFF2C2033);
        add("rainbow", "Pride", 0xFFFF6B6B, 0xFFFFD36B, 0xFF171718, 0xFF26262A);
        add("lesbian", "Lesbian", 0xFFFF8A5B, 0xFFFF4F8B, 0xFF2A1018, 0xFF401822);
        add("gay", "Gay", 0xFF2EC7A6, 0xFF7BE7C7, 0xFF0E2724, 0xFF143B36);
        add("bisexual", "Bisexual", 0xFFFF4FA3, 0xFFA45BFF, 0xFF1B1226, 0xFF2A1940);
        add("pansexual", "Pansexual", 0xFFFF5FA2, 0xFFFFD85E, 0xFF241424, 0xFF3A2030);
        add("trans", "Trans", 0xFF6CC4FF, 0xFFFF8AC9, 0xFF121B26, 0xFF1D2B3A);
        add("nonbinary", "Non-Binary", 0xFFF2D35C, 0xFF9B7BFF, 0xFF1D1829, 0xFF2B2340);
        add("asexual", "Asexual", 0xFF9B59D0, 0xFFCFCFCF, 0xFF171319, 0xFF241E27);
        add("aromantic", "Aromantic", 0xFF57C97A, 0xFFB9F0C8, 0xFF121B16, 0xFF1B2A21);
        add("genderfluid", "Genderfluid", 0xFFFF6FB1, 0xFF8F6BFF, 0xFF181225, 0xFF261A3C);
        add("agender", "Agender", 0xFFB8E986, 0xFFD6D6D6, 0xFF171A17, 0xFF232823);
        add("intersex", "Intersex", 0xFFFFD24A, 0xFF7A4BD8, 0xFF201227, 0xFF321C3C);
        add("vaporwave", "Vaporwave", 0xFFFF71CE, 0xFF01CDFE, 0xFF1B1129, 0xFF2A1C42);
        add("midnight", "Midnight", 0xFF8EF0C8, 0xFFB39AFF, 0xFF121A19, 0xFF1B2624);
        add("tsundere", "Tsundere", 0xFFFF5D86, 0xFFFFB066, 0xFF1E1017, 0xFF2E1722);
    }

    private FemboyTheme() {}

    private static void add(String id, String name, int accent, int accent2, int panel, int panelTop) {
        THEMES.put(id, new Theme(id, name, accent, accent2, panel, panelTop));
    }

    public static Theme current() {
        Theme theme = THEMES.get(currentId);
        return theme != null ? theme : THEMES.get("femboy");
    }

    public static String currentId() {
        return current().id;
    }

    public static String currentName() {
        return current().name;
    }

    public static void set(String id) {
        if (THEMES.containsKey(id)) currentId = id;
    }

    public static String cycle(int direction) {
        String[] ids = THEMES.keySet().toArray(new String[0]);
        int index = 0;
        for (int i = 0; i < ids.length; i++) {
            if (ids[i].equals(currentId)) {
                index = i;
                break;
            }
        }
        index = (index + direction + ids.length) % ids.length;
        currentId = ids[index];
        return currentName();
    }

    public static int accent() {
        return current().accent;
    }

    public static int accent2() {
        return current().accent2;
    }

    public static int panel() {
        return current().panel;
    }

    public static int text() {
        return current().text;
    }

    public static int muted() {
        return current().muted;
    }

    public static int accent(int alpha) {
        return (alpha << 24) | (current().accent & 0xFFFFFF);
    }

    public static int accent2(int alpha) {
        return (alpha << 24) | (current().accent2 & 0xFFFFFF);
    }

    public static int panel(int alpha) {
        return (alpha << 24) | (current().panel & 0xFFFFFF);
    }

    public static int withAlpha(int color, int alpha) {
        return (alpha << 24) | (color & 0xFFFFFF);
    }

    public static int lerp(int a, int b, float t) {
        t = Math.max(0.0F, Math.min(1.0F, t));
        int ar = (a >> 16) & 0xFF;
        int ag = (a >> 8) & 0xFF;
        int ab = a & 0xFF;
        int aa = (a >>> 24) & 0xFF;
        int br = (b >> 16) & 0xFF;
        int bg = (b >> 8) & 0xFF;
        int bb = b & 0xFF;
        int ba = (b >>> 24) & 0xFF;
        int r = (int) (ar + (br - ar) * t);
        int g = (int) (ag + (bg - ag) * t);
        int bl = (int) (ab + (bb - ab) * t);
        int al = (int) (aa + (ba - aa) * t);
        return (al << 24) | (r << 16) | (g << 8) | bl;
    }
}
