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
