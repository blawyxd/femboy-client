# Femboy Client 🎀

A cute, pink, femboy-themed Minecraft launcher built with Electron.

## Features
- Frameless pastel UI (pink/lilac theme)
- Profile management (vanilla/fabric/forge/quilt profiles)
- Minecraft launch via `minecraft-launcher-core`
- Modrinth mod search + one-click install into the selected profile's `mods` folder
- Java path, RAM, game directory, and window size settings
- Launch console with live status/progress

## Setup
```bash
npm install
npm run dev
```

## Build (Windows installer)
```bash
npm run dist
```

`npm run dist` wipes `dist/` first, so old installers never pile up.

## Release (installer + GitHub)
```bash
npm run release
```

Bumps the patch version, rebuilds clean, commits the version bump, pushes, and creates a GitHub release with the installer, portable exe, blockmap, and `latest.yml` for auto-update.

## Companion mod
`companion-mod/` holds the built-in in-game menu/HUD mod that the launcher drops into Fabric instances. It is built for 1.21.11 and compiled against Java 21 bytecode:

```bash
cd companion-mod
gradle build
cp build/libs/femboy-companion-0.5.0.jar build/libs/femboy-companion-mc1.21.11.jar
```

The jar lands in `build/libs/femboy-companion-mc1.21.11.jar`, which is the file `electron-builder` packs and the launcher copies into `mods/`. Loom 1.20 needs a Java 25 runtime for Gradle itself; the mod still targets Java 21 so the launcher's bundled JRE can run it.

## Notes
- This launcher uses offline/local username auth by default (`Authenticator.getAuth(username)`).
- Microsoft login can be added later via `msmc` (dependency already included).
- For Fabric/Forge/Quilt, install the matching loader version in your Minecraft directory/profile flow as needed.
- Modrinth installs drop the selected mod jar into `<gameDir>/mods`.

## Project layout
```text
src/
  main/
    main.js       # Electron main process + IPC
    preload.js    # Safe renderer bridge
    config.js     # Persistent config
    launcher.js   # Minecraft launch logic
    modrinth.js   # Modrinth search/download
  renderer/
    index.html    # UI layout
    styles.css    # Femboy theme
    app.js        # UI logic
```

Built with love. 💗
