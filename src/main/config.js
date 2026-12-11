const fs = require("fs");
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

function defaultConfig() {
  const mcDir = path.join(app.getPath("appData"), ".minecraft");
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

function loadConfig() {
  try {
    const p = configPath();
    if (!fs.existsSync(p)) {
      const cfg = migrateConfig(defaultConfig());
      saveConfig(cfg);
      return cfg;
    }
    const raw = fs.readFileSync(p, "utf-8");
    const parsed = JSON.parse(raw);
    const merged = { ...defaultConfig(), ...parsed };
    const cfg = migrateConfig(merged);
    saveConfig(cfg);
    return cfg;
  } catch (_err) {
    const cfg = migrateConfig(defaultConfig());
    saveConfig(cfg);
    return cfg;
  }
}

function saveConfig(cfg) {
  const p = configPath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(cfg, null, 2), "utf-8");
}

module.exports = { loadConfig, saveConfig, defaultConfig, configPath, instancesRoot };

