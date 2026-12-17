package craft.mog.ironbound;

import net.fabricmc.api.ModInitializer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Ironbound 0.1.0 - MogCraft's first-party mining module for Minecraft 1.21.1
 * (Fabric). Tuning lives in {@code config/ironbound.json}, written by
 * MogLauncher's Ironbound page.
 */
public final class IronboundMod implements ModInitializer {
    public static final String MOD_ID = "ironbound";
    public static final Logger LOGGER = LoggerFactory.getLogger("Ironbound");

    @Override
    public void onInitialize() {
        VeinMiner.register();
        // Read once at startup so a broken file is reported early, not on the
        // first ore the player happens to mine.
        IronboundConfig.current();
        LOGGER.info("[Ironbound] Vein mining online - tuning comes from config/{}", IronboundConfig.FILE_NAME);
    }
}
