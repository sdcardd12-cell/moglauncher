package craft.mog.ironbound;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.fabricmc.loader.api.FabricLoader;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Mirrors {@code IronboundConfig} in the launcher ({@code shared/ipc-types.ts},
 * {@code src-tauri/src/services/mining.rs}). MogLauncher writes the file from
 * the Ironbound page; the mod reads it from the game's {@code config} folder
 * and clamps every value to the same ranges the page exposes, so a hand-edited
 * file can never make the mod do something wild.
 */
public final class IronboundConfig {
    public static final String FILE_NAME = "ironbound.json";

    public static final IronboundConfig DEFAULTS =
        new IronboundConfig(true, 24, 1, 1, 15, 4, true);

    public final boolean veinMining;
    public final int maxVeinSize;
    public final int durabilityPerBlock;
    public final int deepslateBonusDurability;
    public final int extraIronChance;
    public final int magnetRadius;
    public final boolean sneakDisables;

    private IronboundConfig(
        boolean veinMining,
        int maxVeinSize,
        int durabilityPerBlock,
        int deepslateBonusDurability,
        int extraIronChance,
        int magnetRadius,
        boolean sneakDisables
    ) {
        this.veinMining = veinMining;
        this.maxVeinSize = clamp(maxVeinSize, 2, 64);
        this.durabilityPerBlock = clamp(durabilityPerBlock, 0, 4);
        this.deepslateBonusDurability = clamp(deepslateBonusDurability, 0, 4);
        this.extraIronChance = clamp(extraIronChance, 0, 100);
        this.magnetRadius = clamp(magnetRadius, 0, 8);
        this.sneakDisables = sneakDisables;
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    private static volatile long cachedModified = Long.MIN_VALUE;
    private static volatile IronboundConfig cached = DEFAULTS;

    /** Current tuning, re-read whenever the launcher (or the player) edits the file. */
    public static IronboundConfig current() {
        Path path = FabricLoader.getInstance().getConfigDir().resolve(FILE_NAME);
        try {
            if (!Files.isRegularFile(path)) {
                cachedModified = Long.MIN_VALUE;
                cached = DEFAULTS;
                return cached;
            }
            long modified = Files.getLastModifiedTime(path).toMillis();
            IronboundConfig snapshot = cached;
            if (modified != cachedModified) {
                snapshot = parse(Files.readString(path, StandardCharsets.UTF_8));
                cached = snapshot;
                cachedModified = modified;
            }
            return snapshot;
        } catch (Exception e) {
            IronboundMod.LOGGER.warn("[Ironbound] Could not read {} - using defaults", path, e);
            return DEFAULTS;
        }
    }

    /** Visible for tests: parses the same camelCase JSON the launcher writes. */
    static IronboundConfig parse(String json) {
        try {
            JsonElement root = JsonParser.parseString(json);
            if (root == null || !root.isJsonObject()) return DEFAULTS;
            JsonObject obj = root.getAsJsonObject();
            return new IronboundConfig(
                readBool(obj, "veinMining", DEFAULTS.veinMining),
                readInt(obj, "maxVeinSize", DEFAULTS.maxVeinSize),
                readInt(obj, "durabilityPerBlock", DEFAULTS.durabilityPerBlock),
                readInt(obj, "deepslateBonusDurability", DEFAULTS.deepslateBonusDurability),
                readInt(obj, "extraIronChance", DEFAULTS.extraIronChance),
                readInt(obj, "magnetRadius", DEFAULTS.magnetRadius),
                readBool(obj, "sneakDisables", DEFAULTS.sneakDisables)
            );
        } catch (Exception e) {
            return DEFAULTS;
        }
    }

    private static boolean readBool(JsonObject obj, String key, boolean fallback) {
        JsonElement el = obj.get(key);
        return el != null && el.isJsonPrimitive() ? el.getAsBoolean() : fallback;
    }

    private static int readInt(JsonObject obj, String key, int fallback) {
        JsonElement el = obj.get(key);
        if (el == null || !el.isJsonPrimitive()) return fallback;
        try {
            return el.getAsInt();
        } catch (Exception e) {
            return fallback;
        }
    }
}
