const path = require("path");
const fs = require("fs");
const { spawnSync } = require("child_process");
const { Client } = require("minecraft-launcher-core");
const { getLaunchAuth } = require("./auth");
const { ensureLoaderInstalled } = require("./loader");

const launcher = new Client();
let currentProcess = null;

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function normalizeVersion(version) {
  const v = String(version || "1.20.4").trim();
  return v || "1.20.4";
}

function javaWorks(javaPath) {
  try {
    const res = spawnSync(javaPath, ["-version"], { encoding: "utf-8", windowsHide: true });
    return res.status === 0 || !!(res.stderr || res.stdout);
  } catch (_e) {
    return false;
  }
}

function resolveJavaPath(configured) {
  const configuredPath = String(configured || "").trim();
  if (configuredPath && configuredPath !== "java" && fs.existsSync(configuredPath)) return configuredPath;
  if (configuredPath && javaWorks(configuredPath)) return configuredPath;

  const candidates = [];
  const roots = [
    process.env["ProgramFiles"],
    process.env["ProgramFiles(x86)"],
    process.env["LOCALAPPDATA"] ? path.join(process.env["LOCALAPPDATA"], "Programs") : null,
    "C:\\Program Files",
    "C:\\Program Files (x86)"
  ].filter(Boolean);

  for (const root of roots) {
    for (const name of ["Eclipse Adoptium", "Microsoft", "Java", "Zulu", "BellSoft"]) {
      const base = path.join(root, name);
      try {
        if (!fs.existsSync(base)) continue;
        for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
          if (!entry.isDirectory()) continue;
          candidates.push(path.join(base, entry.name, "bin", "java.exe"));
        }
      } catch (_e) {}
    }
  }

  // Common Minecraft runtime locations
  const mcRuntime = path.join(process.env["LOCALAPPDATA"] || "", "Packages", "Microsoft.4297127D64EC6_8wekyb3d8bbwe", "LocalCache", "Local", "runtime");
  try {
    if (fs.existsSync(mcRuntime)) {
      for (const entry of fs.readdirSync(mcRuntime, { withFileTypes: true })) {
        if (entry.isDirectory()) candidates.push(path.join(mcRuntime, entry.name, "bin", "java.exe"));
      }
    }
  } catch (_e) {}

  for (const c of candidates) {
    if (fs.existsSync(c) && javaWorks(c)) return c;
  }

  // last resort: "java" on PATH
  if (javaWorks("java")) return "java";
  return configuredPath || "java";
}

async function launchMinecraft({ profile, config, onStatus, onProgress, onClose }) {
  if (!profile) throw new Error("No profile selected.");

  const root = profile.gameDir || config.gameDir || path.join(process.env.APPDATA || "", ".minecraft");
  ensureDir(root);
  ensureDir(path.join(root, "mods"));

  const versionNumber = normalizeVersion(profile.version);
  const memoryMax = config.maxRam || "4G";
  const memoryMin = config.minRam || "2G";
  const javaPath = resolveJavaPath(config.javaPath || "java");

  if (javaPath === "java" && !javaWorks("java")) {
    throw new Error("Java was not found. Install Java 17+ (or set Java Path in Settings).");
  }
  if (javaPath !== "java" && !fs.existsSync(javaPath)) {
    throw new Error(`Java path not found: ${javaPath}`);
  }

  onStatus?.("Checking account...");
  const authorization = await getLaunchAuth(config, onStatus);

  const loaderResult = await ensureLoaderInstalled({ profile: { ...profile, version: versionNumber }, root, onStatus });

  const opts = {
    authorization,
    root,
    version: loaderResult.version,
    memory: {
      max: memoryMax,
      min: memoryMin
    },
    javaPath,
    window: {
      width: Number(config.windowWidth) || 1280,
      height: Number(config.windowHeight) || 720
    },
    quickPlay: undefined
  };

  onStatus?.(`Preparing ${profile.name} (${versionNumber})...`);
  onStatus?.(`Java: ${javaPath}`);
  onStatus?.(`Game dir: ${root}`);

  launcher.removeAllListeners("debug");
  launcher.removeAllListeners("data");
  launcher.removeAllListeners("progress");
  launcher.removeAllListeners("close");

  launcher.on("debug", (e) => onStatus?.(`[debug] ${e}`));
  launcher.on("data", (e) => onStatus?.(String(e).trim()));
  launcher.on("progress", (e) => {
    if (!e) return;
    const total = Number(e.total) || 0;
    const current = Number(e.task) || 0;
    const percent = total > 0 ? (current / total) * 100 : 0;
    const label = e.type ? `${e.type} ${Math.round(percent)}%` : `Progress ${Math.round(percent)}%`;
    onProgress?.({ percent, total, current, label, type: e.type });
  });

  const launchPromise = launcher.launch(opts);

  // minecraft-launcher-core resolves when launched; capture child process via events
  // Some versions emit 'data' only; we also hook close.
  launcher.on("close", (code) => {
    onStatus?.("Minecraft process closed.");
    onClose?.(code);
  });

  return launchPromise;
}

function cancelLaunch() {
  // minecraft-launcher-core doesn't expose a stable cancel API for downloads/child process here.
  // Best-effort: kill current process if we ever capture it.
  if (currentProcess && !currentProcess.killed) {
    try { currentProcess.kill(); } catch (_e) {}
  }
}

module.exports = { launchMinecraft, cancelLaunch };
