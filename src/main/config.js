const fs = require("fs");
const os = require("os");
const path = require("path");
const { app } = require("electron");

function configPath() {
  return path.join(app.getPath("userData"), "config.json");
}

function instancesRoot() {
  // Store alongside Modrinth-style app data area
  return path.join(app.getPath("appData"), "FemboyClient", "profiles");
}

const TYPE_LABELS = {
  vanilla: "Vanilla",
  fabric: "Fabric",
  forge: "Forge",
  neoforge: "NeoForge",
  quilt: "Quilt"
};

function profileTypeLabel(type) {
  const key = String(type || "vanilla").toLowerCase();
  return TYPE_LABELS[key] || key.charAt(0).toUpperCase() + key.slice(1);
}

function profileDisplayName(type, version) {
  return `${profileTypeLabel(type)} ${version || "1.20.4"}`;
}

function profileSlug(name) {
  const slug = String(name || "")
    .normalize("NFKD")
    .replace(/[^\w\s-]+/g, "-")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!slug || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(slug)) {
    return slug ? `${slug}-instance` : "instance";
  }
  return slug;
}

function isPlaceholderName(name) {
  const value = String(name == null ? "" : name).trim();
  return !value || /^(Profile\s+)?\d+$/i.test(value);
}

function defaultProfiles() {
  const root = instancesRoot();
  const version = "1.20.1";
  return [
    {
      id: "profile-1",
      name: profileDisplayName("vanilla", version),
      version,
      type: "vanilla",
      modloader: "none",
      icon: "FC",
      gameDir: path.join(root, "profile-1")
    }
  ];
}

function defaultMinecraftDir() {
  if (process.platform === "win32") return path.join(app.getPath("appData"), ".minecraft");
  // macOS: ~/Library/Application Support/minecraft (no dot)
  // Linux:   ~/.minecraft (no dot)
  if (process.platform === "darwin") return path.join(app.getPath("appData"), "minecraft");
  return path.join(os.homedir(), ".minecraft");
}

function defaultConfig() {
  const mcDir = defaultMinecraftDir();
  return {
    gameDir: mcDir, // legacy/default base
    instancesDir: instancesRoot(),
    javaPath: "java",
    minRam: "2G",
    maxRam: "4G",
    windowWidth: 1280,
    windowHeight: 720,
    closeOnLaunch: false,
    theme: "femboy",
    profiles: defaultProfiles(),
    selectedProfileId: "profile-1",
    username: "Player",
    account: null
  };
}

function migrateConfig(cfg) {
  const base = cfg.instancesDir || instancesRoot();
  cfg.instancesDir = base;
  if (!Array.isArray(cfg.profiles)) cfg.profiles = defaultProfiles();
  const usedNames = new Set();
  cfg.profiles = cfg.profiles.map((p, i) => {
    const id = p.id || `profile-${i + 1}`;
    const version = p.version || "1.20.4";
    const type = p.type || "vanilla";
    const placeholder = isPlaceholderName(p.name);
    let name = placeholder ? profileDisplayName(type, version) : String(p.name).trim();

    if (placeholder) {
      const baseName = name;
      let suffix = 2;
      while (usedNames.has(name.toLowerCase())) name = `${baseName} (${suffix++})`;
    }
    usedNames.add(name.toLowerCase());

    let gameDir = p.gameDir || path.join(base, id);
    const baseResolved = path.resolve(base);
    const gameResolved = path.resolve(gameDir);
    const gameFolder = path.basename(gameResolved);
    const managedInstance = path.dirname(gameResolved).toLowerCase() === baseResolved.toLowerCase();
    if (managedInstance && /^profile-\d+$/i.test(gameFolder) && fs.existsSync(gameResolved)) {
      const target = path.join(base, profileSlug(name));
      if (target.toLowerCase() !== gameResolved.toLowerCase() && !fs.existsSync(target)) {
        try {
          fs.renameSync(gameResolved, target);
          gameDir = target;
        } catch (_err) {
          /* keep the old folder if Windows has it locked */
        }
      }
    }

    return {
      id,
      name,
      version,
      type,
      modloader: p.modloader || (type !== "vanilla" ? type : "none"),
      icon: p.icon || "",
      gameDir
    };
  });
  if (!cfg.selectedProfileId && cfg.profiles[0]) cfg.selectedProfileId = cfg.profiles[0].id;
  return cfg;
}

function readConfigFile(file) {
  const raw = fs.readFileSync(file, "utf-8");
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Config root is not an object.");
  }
  return parsed;
}

function loadConfig() {
  const p = configPath();
  if (!fs.existsSync(p)) {
    const cfg = migrateConfig(defaultConfig());
    saveConfig(cfg);
    return cfg;
  }

  let parsed = null;
  let usedBackup = false;
  try {
    parsed = readConfigFile(p);
  } catch (err) {
    // A crash mid-write or a hand-edit can corrupt config.json. Keep the
    // broken file for inspection and fall back to the last good write instead
    // of silently wiping profiles and the stored account.
    try {
      fs.copyFileSync(p, `${p}.corrupt-${Date.now()}.json`);
    } catch (_e) {}
    try {
      if (fs.existsSync(`${p}.bak`)) {
        parsed = readConfigFile(`${p}.bak`);
        usedBackup = true;
      }
    } catch (_e) {}
    if (!parsed) {
      const cfg = migrateConfig(defaultConfig());
      saveConfig(cfg);
      return cfg;
    }
  }

  const merged = { ...defaultConfig(), ...parsed };
  const cfg = migrateConfig(merged);
  const changed = usedBackup || JSON.stringify(cfg) !== JSON.stringify(parsed);
  if (changed) saveConfig(cfg);
  return cfg;
}

function saveConfig(cfg) {
  const p = configPath();
  const dir = path.dirname(p);
  fs.mkdirSync(dir, { recursive: true });

  const json = JSON.stringify(cfg, null, 2);
  const tmp = path.join(dir, `.config-${process.pid}-${Date.now()}.tmp`);
  fs.writeFileSync(tmp, json, "utf-8");

  try {
    if (fs.existsSync(p)) fs.copyFileSync(p, `${p}.bak`);
  } catch (_e) {
    // A failed backup must not block the real write.
  }

  try {
    fs.renameSync(tmp, p);
  } catch (err) {
    try { fs.rmSync(tmp, { force: true }); } catch (_e) {}
    throw err;
  }
}

module.exports = { loadConfig, saveConfig, defaultConfig, configPath, instancesRoot, defaultMinecraftDir };

