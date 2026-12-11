const path = require("path");
const fs = require("fs");
const { spawnSync } = require("child_process");
const axios = require("axios");
const extract = require("extract-zip");
const { app } = require("electron");
const { Client } = require("minecraft-launcher-core");
const { getLaunchAuth } = require("./auth");
const { ensureLoaderInstalled } = require("./loader");

const MODRINTH_API = "https://api.modrinth.com/v2";
const UA = "killywilliy/femboy-client/0.1.0 (local launcher)";

const launcher = new Client();
let currentProcess = null;

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

async function downloadFile(url, destPath, onStatus) {
  ensureDir(path.dirname(destPath));
  const res = await axios.get(url, { responseType: "stream", timeout: 120000, maxRedirects: 5 });
  const total = Number(res.headers["content-length"] || 0);
  let downloaded = 0;
  await new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(destPath);
    res.data.on("data", (chunk) => {
      downloaded += chunk.length;
      if (total > 0) onStatus?.(`Downloading Java ${Math.round((downloaded / total) * 100)}%`);
    });
    res.data.on("error", reject);
    writer.on("error", reject);
    writer.on("finish", resolve);
    res.data.pipe(writer);
  });
  return destPath;
}

async function ensureJavaInstalled(onStatus, major = 21) {
  const base = path.join(process.env.APPDATA || process.env.USERPROFILE || ".", "FemboyClient", "runtime");
  const javaDir = path.join(base, `jre-${major}`);
  const marker = path.join(javaDir, "java-bin.txt");

  if (fs.existsSync(marker)) {
    const p = fs.readFileSync(marker, "utf-8").trim();
    const v = p ? getJavaMajorVersion(p) : null;
    if (p && fs.existsSync(p) && v && v >= major) return p;
  }

  ensureDir(base);
  const zipPath = path.join(base, `jre-${major}.zip`);
  const urlJre = `https://api.adoptium.net/v3/binary/latest/${major}/ga/windows/x64/jre/hotspot/normal/eclipse`;
  const urlJdk = `https://api.adoptium.net/v3/binary/latest/${major}/ga/windows/x64/jdk/hotspot/normal/eclipse`;
  onStatus?.(`Java ${major} not found. Downloading Java ${major} (Temurin)...`);
  try {
    await downloadFile(urlJre, zipPath, onStatus);
  } catch (_e) {
    onStatus?.(`JRE package unavailable, downloading JDK ${major}...`);
    await downloadFile(urlJdk, zipPath, onStatus);
  }

  onStatus?.(`Extracting Java ${major}...`);
  fs.rmSync(javaDir, { recursive: true, force: true });
  ensureDir(javaDir);
  await extract(zipPath, { dir: javaDir });

  // find java.exe inside extracted folder
  let found = null;
  const walk = (dir, depth = 0) => {
    if (found || depth > 5) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, depth + 1);
      else if (/^javaw?\.exe$/i.test(entry.name) && full.toLowerCase().includes("\\bin\\")) { found = full; return; }
    }
  };
  walk(javaDir, 0);

  try { fs.rmSync(zipPath, { force: true }); } catch (_e) {}
  const foundMajor = found ? getJavaMajorVersion(found) : null;
  if (!found || !foundMajor || foundMajor < major) throw new Error(`Java ${major} downloaded but could not be verified.`);
  fs.writeFileSync(marker, found, "utf-8");
  onStatus?.(`Java ready: ${found}`);
  return found;
}

function normalizeVersion(version) {
  const v = String(version || "1.20.4").trim();
  return v || "1.20.4";
}

function getJavaVersionOutput(javaPath) {
  try {
    const res = spawnSync(javaPath, ["-version"], { encoding: "utf-8", windowsHide: true, timeout: 8000 });
    return `${res.stdout || ""}\n${res.stderr || ""}`.trim();
  } catch (_e) {
    return "";
  }
}

function getJavaMajorVersion(javaPath) {
  const out = getJavaVersionOutput(javaPath);
  if (!out) return null;
  // examples: "1.8.0_402", "17.0.10", "21.0.2", "25"
  const m = out.match(/version\s+"([^"]+)"/i) || out.match(/openjdk\s+version\s+"([^"]+)"/i);
  const ver = m ? m[1] : (out.match(/\b(\d+(?:\.\d+)*)\b/) || [])[1];
  if (!ver) return null;
  const parts = ver.split(".");
  if (parts[0] === "1" && parts[1]) return Number(parts[1]); // legacy 1.8
  return Number(parts[0]);
}

function javaWorks(javaPath) {
  const major = getJavaMajorVersion(javaPath);
  return Number.isFinite(major) && major > 0;
}

function requiredJavaMajorForMc(mcVersion) {
  const v = String(mcVersion || "").trim();
  const m = v.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (m) {
    const major = Number(m[1]);
    const minor = Number(m[2]);
    const patch = Number(m[3] || 0);
    if (major === 1) {
      if (minor > 20) return 21; // 1.21+
      if (minor === 20 && patch >= 5) return 21; // 1.20.5+
      if (minor >= 18) return 17; // 1.18 - 1.20.4
      if (minor === 17) return 16;
      return 8; // 1.16.5 and below (8 is safest)
    }
  }
  // New year-based scheme (26.x, 27.x...) - use Java 25+ for 26+
  const y = v.match(/^(\d+)(?:\.(\d+))?/);
  if (y) {
    const year = Number(y[1]);
    if (year >= 26) return 25;
  }
  return 21;
}

function resolveJavaPath(configured, onStatus, requiredMajor = 8) {
  const configuredPath = String(configured || "").trim();
  const ok = (p) => {
    const v = getJavaMajorVersion(p);
    return Number.isFinite(v) && v >= requiredMajor;
  };

  // 1) explicit configured path
  if (configuredPath && configuredPath !== "java") {
    if (fs.existsSync(configuredPath) && ok(configuredPath)) return configuredPath;
    if (ok(configuredPath)) return configuredPath;
  }

  // 2) plain "java" on PATH
  if (ok("java")) return "java";

  // 3) Windows "where java"
  try {
    const where = spawnSync("where", ["java"], { encoding: "utf-8", windowsHide: true, timeout: 8000 });
    const lines = String(where.stdout || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    for (const line of lines) {
      if (fs.existsSync(line) && ok(line)) return line;
    }
  } catch (_e) {}

  // 4) common install locations
  const candidates = [];
  const roots = [
    process.env["ProgramFiles"],
    process.env["ProgramFiles(x86)"],
    process.env["LOCALAPPDATA"] ? path.join(process.env["LOCALAPPDATA"], "Programs") : null,
    process.env["USERPROFILE"] ? path.join(process.env["USERPROFILE"], "scoop", "apps") : null,
    "C:\\Program Files",
    "C:\\Program Files (x86)"
  ].filter(Boolean);

  for (const root of roots) {
    for (const name of ["Eclipse Adoptium", "Microsoft", "Java", "Zulu", "BellSoft", "AdoptOpenJDK", "Temurin", "Amazon Corretto"]) {
      const base = path.join(root, name);
      try {
        if (!fs.existsSync(base)) continue;
        for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
          if (!entry.isDirectory()) continue;
          candidates.push(path.join(base, entry.name, "bin", "javaw.exe"));
          candidates.push(path.join(base, entry.name, "bin", "java.exe"));
        }
      } catch (_e) {}
    }
  }

  // Minecraft runtime locations
  const mcRuntimeRoots = [
    path.join(process.env["LOCALAPPDATA"] || "", "Packages", "Microsoft.4297127D64EC6_8wekyb3d8bbwe", "LocalCache", "Local", "runtime"),
    path.join(process.env["ProgramFiles(x86)"] || "", "Minecraft Launcher", "runtime"),
    path.join(process.env["APPDATA"] || "", ".minecraft", "runtime")
  ].filter(Boolean);

  for (const mcRuntime of mcRuntimeRoots) {
    try {
      if (!fs.existsSync(mcRuntime)) continue;
      const walk = (dir, depth = 0) => {
        if (depth > 4) return;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(full, depth + 1);
          else if (entry.isFile() && /^javaw?\.exe$/i.test(entry.name)) candidates.push(full);
        }
      };
      walk(mcRuntime, 0);
    } catch (_e) {}
  }

  // JAVA_HOME
  if (process.env["JAVA_HOME"]) {
    candidates.push(path.join(process.env["JAVA_HOME"], "bin", "javaw.exe"));
    candidates.push(path.join(process.env["JAVA_HOME"], "bin", "java.exe"));
  }

  // Our own managed runtimes
  const managed = path.join(process.env.APPDATA || process.env.USERPROFILE || ".", "FemboyClient", "runtime");
  try {
    if (fs.existsSync(managed)) {
      for (const entry of fs.readdirSync(managed, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        candidates.push(path.join(managed, entry.name, "bin", "javaw.exe"));
        candidates.push(path.join(managed, entry.name, "bin", "java.exe"));
      }
    }
  } catch (_e) {}

  for (const c of candidates) {
    if (fs.existsSync(c) && ok(c)) {
      onStatus?.(`Found Java: ${c}`);
      return c;
    }
  }

  return configuredPath || "java";
}

function companionJarNameForMc(mcVersion) {
  const v = normalizeVersion(mcVersion);
  const exact = {
    "26.3": "femboy-companion-mc26.3.jar",
    "26.2": "femboy-companion-mc26.2.jar",
    "26.1.2": "femboy-companion-mc26.1.2.jar",
    "1.21.11": "femboy-companion-mc1.21.11.jar",
    "1.21.10": "femboy-companion-mc1.21.10.jar",
    "1.21.1": "femboy-companion-mc1.21.1.jar",
    "1.8.9": "femboy-companion-mc1.8.9.jar"
  };
  if (exact[v]) return exact[v];
  if (v.startsWith("26.")) return "femboy-companion-mc26.1.2.jar";
  if (v.startsWith("1.21")) return "femboy-companion-mc1.21.1.jar";
  return null;
}

function findBundledCompanionJar(mcVersion) {
  const candidates = [];
  const versioned = companionJarNameForMc(mcVersion);
  try {
    if (app && app.isPackaged) {
      if (versioned) candidates.push(path.join(process.resourcesPath, "companion-mod", versioned));
      candidates.push(path.join(process.resourcesPath, "companion-mod", "femboy-companion.jar"));
      candidates.push(path.join(process.resourcesPath, "assets", "femboy-companion.jar"));
    }
  } catch (_e) {}

  // Dev / workspace locations
  const devRoot = path.resolve(__dirname, "..", "..");
  if (versioned) {
    candidates.push(path.join(devRoot, "companion-mod", "build", "libs", versioned));
    candidates.push(path.join(devRoot, "src", "renderer", "assets", versioned));
  }
  candidates.push(path.join(devRoot, "companion-mod", "build", "libs", "femboy-companion.jar"));
  candidates.push(path.join(devRoot, "src", "renderer", "assets", "femboy-companion.jar"));

  // Fallback: any non-sources jar in build/libs
  try {
    const libs = path.join(devRoot, "companion-mod", "build", "libs");
    if (fs.existsSync(libs)) {
      for (const name of fs.readdirSync(libs)) {
        if (/^femboy-companion.*\.jar$/i.test(name) && !/sources/i.test(name)) {
          candidates.push(path.join(libs, name));
        }
      }
    }
  } catch (_e) {}

  for (const p of candidates) {
    try { if (p && fs.existsSync(p) && fs.statSync(p).isFile()) return p; } catch (_e) {}
  }
  return null;
}

function hasModJar(modsDir, patterns) {
  try {
    if (!fs.existsSync(modsDir)) return false;
    const names = fs.readdirSync(modsDir);
    return names.some((n) => patterns.some((re) => re.test(n)));
  } catch (_e) {
    return false;
  }
}

async function downloadToFile(url, destPath) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const res = await axios.get(url, { responseType: "stream", timeout: 120000, headers: { "User-Agent": UA } });
  await new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(destPath);
    res.data.on("error", reject);
    writer.on("error", reject);
    writer.on("finish", resolve);
    res.data.pipe(writer);
  });
}

async function ensureFabricApi(gameDir, mcVersion, loader, onStatus) {
  const modsDir = path.join(gameDir, "mods");
  ensureDir(modsDir);
  const loaderName = String(loader || "fabric").toLowerCase();
  // Quilt can use qsl/qfapi but fabric-api often works; keep it simple and only auto-add for fabric.
  if (loaderName !== "fabric") return { ok: false, reason: "not-fabric" };

  if (hasModJar(modsDir, [/^fabric-api[-.].*\.jar$/i, /^fabric-api.*\.jar$/i])) {
    return { ok: true, already: true };
  }

  onStatus?.(`Installing Fabric API for ${mcVersion}...`);
  const versionsRes = await axios.get(`${MODRINTH_API}/project/fabric-api/version`, {
    params: {
      loaders: JSON.stringify(["fabric"]),
      game_versions: JSON.stringify([mcVersion])
    },
    headers: { "User-Agent": UA },
    timeout: 20000
  });
  const versions = Array.isArray(versionsRes.data) ? versionsRes.data : [];
  if (!versions.length) throw new Error(`No Fabric API version found for ${mcVersion}.`);

  // prefer release, newest
  versions.sort((a, b) => {
    const rank = (t) => (t === "release" ? 0 : t === "beta" ? 1 : 2);
    const ra = rank(a.version_type); const rb = rank(b.version_type);
    if (ra !== rb) return ra - rb;
    return new Date(b.date_published) - new Date(a.date_published);
  });
  const best = versions[0];
  const file = (best.files || []).find((f) => f.primary) || (best.files || [])[0];
  if (!file?.url || !file?.filename) throw new Error("Fabric API download file missing.");

  const dest = path.join(modsDir, file.filename);
  await downloadToFile(file.url, dest);
  onStatus?.(`Installed Fabric API: ${file.filename}`);
  return { ok: true, file: file.filename };
}

function ensureBundledCompanionMod(gameDir, onStatus, mcVersion) {
  try {
    const jar = findBundledCompanionJar(mcVersion);
    if (!jar) return { ok: false, reason: "not-found" };
    const modsDir = path.join(gameDir, "mods");
    ensureDir(modsDir);
    const dest = path.join(modsDir, "femboy-companion.jar");

    // Remove older versioned copies we may have dropped before
    try {
      for (const name of fs.readdirSync(modsDir)) {
        if (/^femboy-companion.*\.jar$/i.test(name) && name.toLowerCase() !== "femboy-companion.jar") {
          // keep only canonical name; remove stale duplicates
          const full = path.join(modsDir, name);
          // if it's the same file path, skip
          if (full !== dest) {
            try { fs.rmSync(full, { force: true }); } catch (_e) {}
          }
        }
      }
    } catch (_e) {}

    const srcStat = fs.statSync(jar);
    let shouldCopy = true;
    if (fs.existsSync(dest)) {
      const dstStat = fs.statSync(dest);
      // copy when size differs or source is newer
      shouldCopy = dstStat.size !== srcStat.size || srcStat.mtimeMs > dstStat.mtimeMs;
    }
    if (shouldCopy) {
      fs.copyFileSync(jar, dest);
      onStatus?.(`Installed Femboy Companion mod -> ${dest}`);
    } else {
      onStatus?.("Femboy Companion mod already up to date.");
    }
    return { ok: true, path: dest, source: jar };
  } catch (err) {
    onStatus?.(`Femboy Companion auto-install skipped: ${err?.message || String(err)}`);
    return { ok: false, reason: err?.message || String(err) };
  }
}

async function launchMinecraft({ profile, config, onStatus, onProgress, onClose }) {
  if (!profile) throw new Error("No profile selected.");

  const root = profile.gameDir || config.gameDir || path.join(process.env.APPDATA || "", ".minecraft");
  ensureDir(root);
  ensureDir(path.join(root, "mods"));

  const versionNumber = normalizeVersion(profile.version);
  const loaderType = String(profile.type || "vanilla").toLowerCase();
  if (loaderType === "fabric" || loaderType === "quilt") {
    ensureBundledCompanionMod(root, onStatus, versionNumber);
    try {
      await ensureFabricApi(root, versionNumber, loaderType, onStatus);
    } catch (err) {
      onStatus?.(`Fabric API auto-install skipped: ${err?.message || String(err)}`);
    }
  } else {
    onStatus?.("Femboy Companion mod auto-install skipped (Fabric/Quilt instance required).");
  }
  const memoryMax = config.maxRam || "4G";
  const memoryMin = config.minRam || "2G";
  const requiredJava = requiredJavaMajorForMc(versionNumber);
  onStatus?.(`Looking for Java ${requiredJava}+...`);
  let javaPath = resolveJavaPath(config.javaPath || "java", onStatus, requiredJava);
  const foundMajor = getJavaMajorVersion(javaPath);
  if (!foundMajor || foundMajor < requiredJava) {
    javaPath = await ensureJavaInstalled(onStatus, requiredJava);
  }
  const finalMajor = getJavaMajorVersion(javaPath);
  onStatus?.(`Using Java ${finalMajor || "?"}: ${javaPath}`);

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

module.exports = { launchMinecraft, cancelLaunch, ensureBundledCompanionMod, findBundledCompanionJar, ensureFabricApi };






