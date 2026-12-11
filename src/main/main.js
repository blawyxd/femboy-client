const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("path");
const fs = require("fs");

if (process.platform === "win32") {
  app.setAppUserModelId("dev.femboy.client");
}
const { launchMinecraft, cancelLaunch, ensureBundledCompanionMod, findBundledCompanionJar, ensureFabricApi } = require("./launcher");
const { searchMods, searchModpacks, getProjectVersions, getProject, downloadMod, installModpack, getInstalledMods } = require("./modrinth");
const { loadConfig, saveConfig, defaultConfig } = require("./config");
const { loginMicrosoft, clearAccount, getStoredAccount, sanitizeAccount } = require("./auth");
const { setupAutoUpdater } = require("./updater");

let mainWindow = null;
let activeLaunch = null;
let updater = null;

function getIconPath() {
  const name = process.platform === "win32" ? "icon.ico" : "icon.png";
  if (app.isPackaged) {
    const packaged = path.join(process.resourcesPath, "assets", name);
    if (fs.existsSync(packaged)) return packaged;
  }
  return path.join(__dirname, "..", "renderer", "assets", name);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    frame: false,
    transparent: false,
    backgroundColor: "#1a121a",
    title: "Femboy Client",
    icon: getIconPath(),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, "..", "renderer", "index.html"));
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

async function syncCompanionToAllInstances(cfg) {
  const profiles = (cfg?.profiles || []).filter((p) => ["fabric", "quilt"].includes(String(p.type || "").toLowerCase()));
  for (const p of profiles) {
    const dir = p.gameDir || cfg?.gameDir;
    if (!dir) continue;
    ensureBundledCompanionMod(dir, (msg) => send("launch:status", msg), p.version || "1.20.1");
    try {
      await ensureFabricApi(dir, p.version || "1.20.1", p.type || "fabric", (msg) => send("launch:status", msg));
    } catch (err) {
      send("launch:status", `Fabric API auto-install skipped for ${p.name}: ${err?.message || String(err)}`);
    }
  }
}

app.whenReady().then(() => {
  createWindow();
  updater = setupAutoUpdater(send);
  void syncCompanionToAllInstances(loadConfig()).catch(() => {});
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  updater?.dispose?.();
  updater = null;
});

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

// Window controls
ipcMain.handle("window:minimize", () => mainWindow?.minimize());
ipcMain.handle("window:maximize", () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.handle("window:close", () => mainWindow?.close());

// Config
ipcMain.handle("config:get", async () => loadConfig());
ipcMain.handle("config:set", async (_e, patch) => {
  const current = loadConfig();
  const next = { ...current, ...patch };
  saveConfig(next);
  if (patch && (patch.profiles || patch.selectedProfileId || patch.instancesDir)) {
    void syncCompanionToAllInstances(next).catch(() => {});
  }
  return next;
});
ipcMain.handle("config:reset", async () => {
  saveConfig(defaultConfig());
  return defaultConfig();
});

// Files / folders (instance management)
ipcMain.handle("files:listDir", async (_e, dirPath) => {
  try {
    if (typeof dirPath !== "string" || !dirPath.trim()) return { ok: false, message: "No path.", items: [] };
    if (!fs.existsSync(dirPath)) return { ok: true, items: [] };
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    const items = entries.map((e) => ({
      name: e.name,
      isDir: e.isDirectory(),
      path: path.join(dirPath, e.name)
    })).sort((a, b) => (a.isDir === b.isDir ? a.name.localeCompare(b.name) : a.isDir ? -1 : 1));
    return { ok: true, items };
  } catch (err) {
    return { ok: false, message: err?.message || String(err), items: [] };
  }
});
ipcMain.handle("files:delete", async (_e, targetPath) => {
  try {
    if (typeof targetPath !== "string" || !targetPath.trim()) return { ok: false, message: "No path." };
    if (!fs.existsSync(targetPath)) return { ok: false, message: "File not found." };
    const stat = fs.statSync(targetPath);
    if (stat.isDirectory()) fs.rmSync(targetPath, { recursive: true, force: true });
    else fs.unlinkSync(targetPath);
    return { ok: true };
  } catch (err) {
    return { ok: false, message: err?.message || String(err) };
  }
});
ipcMain.handle("files:rename", async (_e, fromPath, toPath) => {
  try {
    if (typeof fromPath !== "string" || !fromPath.trim() || typeof toPath !== "string" || !toPath.trim()) {
      return { ok: false, message: "Invalid path." };
    }
    if (!fs.existsSync(fromPath)) return { ok: false, message: "File not found." };
    fs.mkdirSync(path.dirname(toPath), { recursive: true });
    fs.renameSync(fromPath, toPath);
    return { ok: true, path: toPath };
  } catch (err) {
    return { ok: false, message: err?.message || String(err) };
  }
});
ipcMain.handle("files:ensureDir", async (_e, dirPath) => {
  try {
    if (typeof dirPath !== "string" || !dirPath.trim()) return { ok: false, message: "No path." };
    fs.mkdirSync(dirPath, { recursive: true });
    return { ok: true, path: dirPath };
  } catch (err) {
    return { ok: false, message: err?.message || String(err) };
  }
});

// Dialogs / shell
ipcMain.handle("dialog:selectDir", async () => {
  const res = await dialog.showOpenDialog(mainWindow, { properties: ["openDirectory"] });
  if (res.canceled || !res.filePaths[0]) return null;
  return res.filePaths[0];
});
ipcMain.handle("dialog:selectFile", async (_e, filters) => {
  const res = await dialog.showOpenDialog(mainWindow, {
    properties: ["openFile"],
    filters: Array.isArray(filters) && filters.length ? filters : [{ name: "All Files", extensions: ["*"] }]
  });
  if (res.canceled || !res.filePaths[0]) return null;
  return res.filePaths[0];
});
ipcMain.handle("shell:openExternal", async (_e, url) => {
  if (typeof url === "string" && /^https?:\/\//i.test(url)) {
    await shell.openExternal(url);
  }
});
ipcMain.handle("shell:openPath", async (_e, targetPath) => {
  if (typeof targetPath === "string" && targetPath.trim()) {
    const err = await shell.openPath(targetPath);
    return { ok: !err, message: err || "" };
  }
  return { ok: false, message: "No path provided." };
});

// Modrinth
ipcMain.handle("mods:search", async (_e, args) => searchMods(args || {}));
ipcMain.handle("modpacks:search", async (_e, args) => searchModpacks(args || {}));
ipcMain.handle("mods:versions", async (_e, args) => getProjectVersions(args || {}));
ipcMain.handle("mods:project", async (_e, args) => getProject(args?.projectId || args?.slug || ""));
ipcMain.handle("mods:installed", async (_e, args) => {
  const cfg = loadConfig();
  const profile = (cfg.profiles || []).find((p) => p.id === args?.profileId)
    || (cfg.profiles || []).find((p) => p.id === cfg.selectedProfileId)
    || (cfg.profiles || [])[0];
  const gameDir = profile?.gameDir || cfg.gameDir;
  if (!gameDir) return { ok: false, entries: {} };
  return getInstalledMods({ gameDir });
});
ipcMain.handle("mods:install", async (_e, args) => {
  const cfg = loadConfig();
  const profile = (cfg.profiles || []).find((p) => p.id === args?.profileId) || (cfg.profiles || [])[0];
  const gameDir = profile?.gameDir || cfg.gameDir;
  return downloadMod({ ...args, gameDir }, (p) => send("mods:progress", p));
});
ipcMain.handle("modpacks:install", async (_e, args) => {
  const cfg = loadConfig();
  const profile = (cfg.profiles || []).find((p) => p.id === args?.profileId) || (cfg.profiles || [])[0];
  if (!profile) return { ok: false, message: "No profile selected." };
  const gameDir = profile.gameDir || cfg.gameDir;
  fs.mkdirSync(gameDir, { recursive: true });
  const res = await installModpack({ ...args, gameDir }, (p) => send("mods:progress", p));

  // If modpack declares minecraft/loader deps, update profile to match (nice UX)
  if (res?.ok && res.dependencies) {
    const deps = res.dependencies;
    if (deps.minecraft) profile.version = deps.minecraft;
    if (deps["fabric-loader"]) { profile.type = "fabric"; profile.modloader = "fabric"; }
    else if (deps["forge"]) { profile.type = "forge"; profile.modloader = "forge"; }
    else if (deps["neoforge"]) { profile.type = "neoforge"; profile.modloader = "neoforge"; }
    else if (deps["quilt-loader"]) { profile.type = "quilt"; profile.modloader = "quilt"; }
    saveConfig(cfg);
    send("config:updated", cfg);
  }
  return res;
});

ipcMain.handle("mods:installLocal", async (_e, { profileId, jarPath }) => {
  try {
    const cfg = loadConfig();
    const profile = (cfg.profiles || []).find((p) => p.id === profileId);
    if (!profile) return { ok: false, message: "Profile not found." };
    if (typeof jarPath !== "string" || !jarPath.trim()) return { ok: false, message: "No file selected." };
    if (!fs.existsSync(jarPath)) return { ok: false, message: "File not found." };
    const name = path.basename(jarPath);
    if (!/\.jar(\.disabled)?$/i.test(name)) return { ok: false, message: "Please select a .jar mod file." };
    const modsDir = path.join(profile.gameDir || cfg.gameDir, "mods");
    fs.mkdirSync(modsDir, { recursive: true });
    const dest = path.join(modsDir, name);
    fs.copyFileSync(jarPath, dest);
    return { ok: true, name, dest };
  } catch (err) {
    return { ok: false, message: err?.message || String(err) };
  }
});

// Auth
ipcMain.handle("auth:loginMicrosoft", async () => {
  try {
    const res = await loginMicrosoft((msg) => send("launch:status", msg));
    return res;
  } catch (err) {
    return { ok: false, message: err?.message || String(err) };
  }
});
ipcMain.handle("auth:logout", async () => {
  clearAccount();
  return { ok: true };
});
ipcMain.handle("auth:get", async () => {
  const acc = getStoredAccount();
  return { ok: true, account: sanitizeAccount(acc) };
});

// Companion mod
ipcMain.handle("companion:sync", async () => {
  try {
    const cfg = loadConfig();
    const profiles = (cfg?.profiles || []).filter((p) => ["fabric", "quilt"].includes(String(p.type || "").toLowerCase()));
    let count = 0;
    for (const p of profiles) {
      const dir = p.gameDir || cfg?.gameDir;
      if (!dir) continue;
      const res = ensureBundledCompanionMod(dir, (msg) => send("launch:status", msg), p.version || "1.20.1");
      try {
        await ensureFabricApi(dir, p.version || "1.20.1", p.type || "fabric", (msg) => send("launch:status", msg));
      } catch (err) {
        send("launch:status", `Fabric API auto-install skipped for ${p.name}: ${err?.message || String(err)}`);
      }
      if (res?.ok) count++;
    }
    return { ok: true, count, total: profiles.length };
  } catch (err) {
    return { ok: false, message: err?.message || String(err) };
  }
});

ipcMain.handle("companion:status", async () => {
  try {
    const dirs = [];
    if (app.isPackaged) dirs.push(path.join(process.resourcesPath, "companion-mod"));
    dirs.push(path.resolve(__dirname, "..", "..", "companion-mod", "build", "libs"));
    for (const dir of dirs) {
      try {
        if (!fs.existsSync(dir)) continue;
        const jar = fs.readdirSync(dir)
          .filter((name) => /^femboy-companion.*\.jar$/i.test(name))
          .map((name) => path.join(dir, name))
          .find((file) => fs.statSync(file).isFile());
        if (jar) return { ok: true, bundled: true, path: jar };
      } catch (_e) {}
    }
    return { ok: true, bundled: false, path: null };
  } catch (err) {
    return { ok: false, bundled: false, message: err?.message || String(err) };
  }
});

ipcMain.handle("companion:openFolder", async () => {
  const dirs = [];
  if (app.isPackaged) dirs.push(path.join(process.resourcesPath, "companion-mod"));
  dirs.push(path.resolve(__dirname, "..", "..", "companion-mod"));
  for (const dir of dirs) {
    try {
      if (!fs.existsSync(dir)) continue;
      const res = await shell.openPath(dir);
      return res ? { ok: false, message: res } : { ok: true, path: dir };
    } catch (_e) {}
  }
  return { ok: false, message: "Companion folder is not bundled in this build." };
});

// App info
ipcMain.handle("app:version", async () => app.getVersion());

// Updates
ipcMain.handle("update:check", async () => {
  if (!updater) return { ok: false, message: "Updater not ready." };
  return updater.checkNow();
});
ipcMain.handle("update:install", async () => {
  if (!updater) return { ok: false, message: "Updater not ready." };
  return updater.quitAndInstall();
});
ipcMain.handle("update:state", async () => {
  if (!updater) return { disabled: true, reason: "updater not ready", downloadedVersion: null, lastStatus: { status: "idle" } };
  return updater.getState();
});

// Launch
ipcMain.handle("launch:start", async (_e, profile) => {
  const cfg = loadConfig();
  activeLaunch = launchMinecraft({
    profile,
    config: cfg,
    onStatus: (msg) => send("launch:status", msg),
    onProgress: (p) => send("launch:progress", p),
    onClose: (code) => {
      activeLaunch = null;
      send("launch:close", { code });
    }
  });
  try {
    await activeLaunch;
    return { ok: true };
  } catch (err) {
    activeLaunch = null;
    const message = err && err.message ? err.message : String(err);
    send("launch:error", { message });
    return { ok: false, message };
  }
});

ipcMain.handle("launch:cancel", async () => {
  if (activeLaunch && typeof cancelLaunch === "function") {
    cancelLaunch();
  }
  activeLaunch = null;
  return { ok: true };
});




