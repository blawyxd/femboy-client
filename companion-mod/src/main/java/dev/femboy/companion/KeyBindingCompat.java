package dev.femboy.companion;

import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import net.minecraft.util.Identifier;

import java.lang.reflect.Constructor;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;

/**
 * KeyBinding changed shape in 1.21.9+: the category argument went from a plain
 * translation-key String to a KeyBinding.Category object, and a trailing int was
 * added to the constructor. Looking the constructor up at runtime keeps one jar
 * source compiling and running across 1.21.1 -> 1.21.11 without a hard reference
 * to a class that does not exist on older versions.
 */
final class KeyBindingCompat {
    private static final String CATEGORY_ID = "femboy-companion";
    private static final String LEGACY_CATEGORY_KEY = "category.femboy-companion";

    private static Object cachedCategory;

    private KeyBindingCompat() {}

    static KeyBinding create(String translationKey, InputUtil.Type type, int code) {
        for (Constructor<?> ctor : KeyBinding.class.getDeclaredConstructors()) {
            Class<?>[] params = ctor.getParameterTypes();
            if (params.length < 4) continue;
            if (params[0] != String.class || params[1] != InputUtil.Type.class || params[2] != int.class) continue;

            try {
                ctor.setAccessible(true);

                if (params.length == 4 && params[3] == String.class) {
                    return (KeyBinding) ctor.newInstance(translationKey, type, code, LEGACY_CATEGORY_KEY);
                }

                Object category = category(params[3]);
                if (category == null) continue;

                if (params.length == 4) {
                    return (KeyBinding) ctor.newInstance(translationKey, type, code, category);
                }
                if (params.length == 5 && params[4] == int.class) {
                    return (KeyBinding) ctor.newInstance(translationKey, type, code, category, 0);
                }
            } catch (ReflectiveOperationException ignored) {
            }
        }
        throw new IllegalStateException("Unsupported KeyBinding constructor on this Minecraft version.");
    }

    /**
     * Category.create throws when the same identifier is registered twice, so the
     * object is built once and reused for every key binding in this mod.
     */
    private static synchronized Object category(Class<?> categoryType) {
        if (cachedCategory != null && cachedCategory.getClass() == categoryType) {
            return cachedCategory;
        }

        for (Method method : categoryType.getDeclaredMethods()) {
            if (!Modifier.isStatic(method.getModifiers())) continue;
            if (method.getReturnType() != categoryType) continue;
            Class<?>[] params = method.getParameterTypes();
            if (params.length != 1) continue;

            try {
                method.setAccessible(true);
                Object value = null;
                if (params[0] == Identifier.class) {
                    value = method.invoke(null, Identifier.of(CATEGORY_ID));
                } else if (params[0] == String.class) {
                    value = method.invoke(null, CATEGORY_ID);
                }
                if (value != null) {
                    cachedCategory = value;
                    return value;
                }
            } catch (ReflectiveOperationException ignored) {
            }
        }

        for (Constructor<?> ctor : categoryType.getDeclaredConstructors()) {
            Class<?>[] params = ctor.getParameterTypes();
            if (params.length != 1 || params[0] != Identifier.class) continue;
            try {
                ctor.setAccessible(true);
                cachedCategory = ctor.newInstance(Identifier.of(CATEGORY_ID));
                return cachedCategory;
            } catch (ReflectiveOperationException ignored) {
            }
        }

        return null;
    }
}
