package dev.oxreplay;

import net.fabricmc.api.ModInitializer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class OxreplayMod implements ModInitializer {
    public static final String MOD_ID = "oxreplay";
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    public static boolean isPojavLauncher() {
        return System.getProperty("pojav.path.minecraft") != null
                || System.getProperty("pojav.path.private") != null
                || String.valueOf(System.getProperty("os.name")).toLowerCase().contains("android")
                || String.valueOf(System.getProperty("java.vendor")).toLowerCase().contains("android");
    }

    @Override
    public void onInitialize() {
        LOGGER.info("Oxreplay {} initialized (PojavLauncher mode: {})", MOD_ID, isPojavLauncher());
    }
}
