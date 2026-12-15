# Femboy Client — autonomous repair log

Resumable notes for the launcher + companion-mod overhaul. Newest work on top.

## Website + visual parity

### Website (Cloudflare Pages) — `site/`
- Static, no build step: `index.html`, `styles.css`, `app.js`, `assets/`, `404.html`, `_headers`, `robots.txt`, `sitemap.xml`, `wrangler.jsonc`.
- Shares the launcher's 16 palettes; chips recolour the page live and persist in `localStorage`.
- Version and download sizes come from the GitHub releases API; all links/values fall back to the latest release on failure (`v0.1.29`).
- Verified with the in-app browser: Lighthouse 100 accessibility / 100 best practices / 100 SEO, no console errors, checked at 390 / 768 / 1000 / 1366 px.
- Polish pass: pointer-reactive 3D tilt, number pop-in, shimmer wordmark, spring toast with hover pause, theme snapshot applied before first paint, press feedback, smooth FAQ `::details-content` height, animated mobile nav, spring easing.
- Live at `https://femboyclient.uatimuu.workers.dev` on the latest Cloudflare Pages (now part of Cloudflare Workers). Future deploys: `npm run deploy`.
- v0.1.30 site assets uploaded successfully, but activation is blocked by Cloudflare API 500 `[code: 10013]` on `/workers/scripts/femboyclient/deployments` while Sites and Services is degraded. Live site still shows v0.1.29; rerun `npm run deploy` after Cloudflare recovers.

### Companion menu — `FemboyMenuScreen` (0.5.3)
- Rebuilt to match the website preview: gradient panel + accent hairline, `femboy companion` header with theme chip, 104 px category rail, module rows (status dot, name/description, ON/OFF, chevron), options pane with toggle/slider/choice/text/action, flat footer (Theme, Pause, HUD Layout, Mods, Back, Close).
- Fixed brightness mapping: the slider now writes Minecraft's `0..1` gamma range instead of `16.0`, which caused per-frame option errors; restore path clamps too.
- Input stays on invisible `ButtonWidget`s under custom paint; wheel scrolling per column; single-pane fallback below 380 px content width.
- Footer Pause flips `FemboySettings.pauseInMenu` and saves.

### Launcher typography
- Bundled Geist / Sora / Geist Mono woff2 in `src/renderer/assets/fonts` (offline, no CDN).
- `styles.css` parity block: Sora display headings, Geist body, Geist Mono micro-labels, accent gradient hairline under the titlebar.

## Release state

- Latest published build: `v0.1.31`
- Companion jar: `companion-mod/build/libs/femboy-companion-0.5.3.jar` (Fabric 1.21.11)
- Companion version: `0.5.3`

## Fixed in this pass

### Main process

- `src/main/config.js`
  - Cross-platform default Minecraft folder (`defaultMinecraftDir`).
  - Atomic config save (temp + rename) with `.bak` recovery and corrupt-file backup.
  - No rewrite when the serialized config is unchanged.
- `src/main/main.js`
  - `publicConfig` / `safeConfigPatch`: Microsoft tokens and raw mclc auth never reach the renderer; `account` is ignored in `config:set`.
  - `allowedRoots` / `requireAllowedPath`: every `files:*` and `shell:openPath` call is sandboxed to instance folders, userData and the bundled companion folder.
  - `modrinthHandler` try/catch wrappers; `mods:install` / `modpacks:install` reject unknown profile ids instead of silently installing into the first profile.
  - Launch failure detection from `minecraft-launcher-core` (child `null`), re-entrancy guard, `launch:cancel` reports `killed`, `closeOnLaunch` implemented.
  - `syncCompanionToAllInstances` de-duplicated with a shared in-flight promise.
- `src/main/modrinth.js`
  - `safeJoin` via `path.relative` (prefix-collision bug fixed).
  - Filenames forced through `path.basename`; jar extension validated.
  - Downloads stream to `.part`, SHA-512/SHA-1 verification, then rename.
  - Modpack index parse guarded; `.tmp-modpack` cleaned in `finally`.
  - Duplicate-jar cleanup only touches files tracked in `.femboy-installed.json`.
- `src/main/launcher.js`
  - Adoptium download URL by platform/arch; `.part` download.
  - Java discovery: `where`/`which`, Windows/macOS/Linux candidate roots, `JAVA_HOME`, managed runtimes, `bin` dir detected with `path.basename`.
  - JRE extracted into a staging folder and only swapped in after version verification.
  - `javaw.exe` preferred on Windows; child process captured; cancel uses `taskkill /pid /f /t` on Windows.
  - Bundled companion jar map covers every built Minecraft version.
- `src/main/updater.js`
  - Named listener set, removed on `dispose()`.

### Renderer

- Home "Edit Instance" passes the id (was an object); instance modal reopen safe.
- Version select keeps a profile version that is not in the curated catalog.
- Cross-platform `joinPath` replaces hardcoded `\\` joins (mods folder, new instances, folder opens).
- Search race guards (`modsSeq` / `packsSeq`); pager state corrected.
- Install rows: timer can no longer hide a row owned by a newer install.
- Builtin installs propagate failure; pack runner reports failed counts; `paintBuiltinBadges` repaints installed state.
- `installMod` / `installPack` return success and guard missing IPC.
- Settings save/reset wrapped in try/catch; gameDir changes update `instancesDir`; hint added.
- Delete instance asks for confirmation and refreshes installed/mods UI.
- Modal backdrop click + Escape close; initial focus; account pill keyboard accessible.
- Log capped at 400 lines; scrollbars themed instead of hidden; theme dropdown positioned correctly; duplicate avatar CSS removed; ARIA labels on search filters.

### Companion mod

- Removed vanilla text shadow across HUD (`FemboyDraw` helpers).
- Fake modules/options removed; `glint` restored; descriptions corrected.
- Stopwatch start/stop/reset actions wired; waypoint clear action.
- Zoom restores cleanly when the module is turned off.
- HUD layout editor (`FemboyHudEditorScreen`) drags info/right columns, offsets persisted.
- Menu footer adds a HUD Layout button; theme cycling still mirrors launcher palettes.
- `shouldPause` follows the Pause toggle (default off).

## Verified

- `node --check` clean on all main/preload/renderer files.
- Electron module load harness: config/modrinth/loader/auth/launcher/updater all load.
- Renderer harness: 4 tabs render, only expected "no handler" errors without main.
- Companion `gradle build` passes (0.5.3, remapped against 1.21.11). Gradle now emits the versioned `femboy-companion-mc1.21.11.jar`, so the launcher no longer syncs a stale build.
- Packaged main process starts with no console errors.

## Remaining / known approximations

- Several Lunar-style features are honest approximations: motion blur, saturation/tint, fog distance, 2D items, cutout leaves, item physics, no view bob, scrollable tooltips, GUI scale, replay, session timer, freelook orbit.
- Live Microsoft launch not re-tested this pass (token expiry handling exercised via harness only).
- Non-Windows paths implemented but untested on real macOS/Linux.

## Resume checklist

1. `npm run dist` then smoke-test the packaged app (install, launch, cancel, updater state).
2. Bump companion jar into `dist/win-unpacked/resources/companion-mod` and the live Fabric profile after any companion edit.
3. `npm run release` (bumps patch, cleans `dist/`, builds, commits, pushes, creates the GitHub release).
