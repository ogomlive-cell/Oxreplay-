# Oxreplay — Minecraft 1.21.5 Fabric Mod (PojavLauncher Ready)

Lightweight replay recording mod designed for **Minecraft Java Edition 1.21.5 (Fabric)** and tested with low-RAM Android defaults for **PojavLauncher**.

## Auto-Build the Ready-to-Use `.jar` on GitHub
When this repository is synced to GitHub, the workflow `.github/workflows/build-oxreplay-jar.yml` automatically runs with JDK 21 and Gradle 8.12.1.

1. Open your GitHub repository → **Actions** tab.
2. Open the latest **Build Oxreplay Fabric 1.21.5 JAR** run.
3. Under **Artifacts**, download **`oxreplay-1.21.5-fabric-pojav`** and unzip to get `oxreplay-1.0.0.jar`.

## Install in PojavLauncher (Android)
1. Install **Fabric Loader 0.16.10+** for **Minecraft 1.21.5** using PojavLauncher's **Install Fabric** option.
2. Make sure PojavLauncher is using **Java 21** runtime (`jre21`).
3. Download **Fabric API** for `1.21.5`.
4. Put both `oxreplay-1.0.0.jar` and `fabric-api-*.jar` into:
   ```
   Android/data/net.kdt.pojavlaunch/files/.minecraft/mods/
   ```
   *(or your launcher's `.minecraft/mods/` folder).*
5. Launch Minecraft 1.21.5 Fabric.
6. In PojavLauncher custom controls, bind a button to key **`O`** to open **Oxreplay Studio** and Start / Pause / Resume / Stop recording.

## PojavLauncher Notes
- Automatically detects PojavLauncher/Android and enables **Low-RAM Mode** (`loadDistance <= 4`, `ringBufferMb = 16`, single disk-writer thread).
- Paths resolve safely inside Minecraft's `runDirectory` (`oxreplay/recordings/` and `oxreplay/exports/`).
- Direct MP4 encoding requires an FFmpeg executable (configured via `ffmpegPath` in `config/oxreplay.json`); if absent on Android, recording still works cleanly without crashing.
