const axios = require("axios");
const fs = require("fs");
const path = require("path");
const extract = require("extract-zip");

const MODRINTH_API = "https://api.modrinth.com/v2";
const UA = "killywilliy/femboy-client/0.1.0 (local launcher)";

async function searchProjects({ query = "", loader = "", version = "", projectType = "mod", limit = 24, offset = 0, index = "" }) {
  const facets = [[`project_type:${projectType}`]];
  if (loader) facets.push([`categories:${loader}`]);
  if (version) facets.push([`versions:${version}`]);

  const params = {
    query: query || "",
    limit: Math.max(1, Math.min(100, Number(limit) || 24)),
    offset: Math.max(0, Number(offset) || 0),
    facets: JSON.stringify(facets)
  };
  if (index) params.index = index;

  const res = await axios.get(`${MODRINTH_API}/search`, {
    params,
    headers: { "User-Agent": UA },
    timeout: 20000
  });

  return res.data;
}

async function searchMods(args = {}) {
  return searchProjects({ ...args, projectType: "mod" });
}

async function searchModpacks(args = {}) {
  return searchProjects({ ...args, projectType: "modpack" });
}

async function getProject(projectIdOrSlug) {
  if (!projectIdOrSlug) throw new Error("Missing projectId");
  const res = await axios.get(`${MODRINTH_API}/project/${encodeURIComponent(projectIdOrSlug)}`, {
    headers: { "User-Agent": UA },
    timeout: 20000
  });
  return res.data;
}

async function getProjectVersions({ projectId, loader = "", gameVersion = "" }) {
  if (!projectId) throw new Error("Missing projectId");
  const params = {};
  if (loader) params.loaders = JSON.stringify([loader]);
  if (gameVersion) params.game_versions = JSON.stringify([gameVersion]);

  const res = await axios.get(`${MODRINTH_API}/project/${encodeURIComponent(projectId)}/version`, {
    params,
    headers: { "User-Agent": UA },
    timeout: 20000
  });
  return res.data;
}

function pickBestVersion(versions, { loader = "", gameVersion = "" }) {
  if (!Array.isArray(versions) || versions.length === 0) return null;
  const filtered = versions.filter((v) => {
    const loaderOk = loader ? (Array.isArray(v.loaders) && v.loaders.includes(loader)) : true;
    const gameOk = gameVersion ? (Array.isArray(v.game_versions) && v.game_versions.includes(gameVersion)) : true;
    return loaderOk && gameOk;
  });
  const pool = filtered.length ? filtered : versions;
  pool.sort((a, b) => {
    const rank = (t) => (t === "release" ? 0 : t === "beta" ? 1 : 2);
    const ra = rank(a.version_type);
    const rb = rank(b.version_type);
    if (ra !== rb) return ra - rb;
    return new Date(b.date_published) - new Date(a.date_published);
  });
  return pool[0];
}

async function downloadFile(url, destPath, onProgress, labelName) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const res = await axios.get(url, {
    responseType: "stream",
    headers: { "User-Agent": UA },
    timeout: 120000
  });
  const total = Number(res.headers["content-length"] || 0);
  let downloaded = 0;
  await new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(destPath);
    res.data.on("data", (chunk) => {
      downloaded += chunk.length;
      if (total > 0) {
        onProgress?.({
          percent: (downloaded / total) * 100,
          downloaded,
          total,
          label: `Downloading ${labelName || path.basename(destPath)} ${Math.round((downloaded / total) * 100)}%`
        });
      }
    });
    res.data.on("error", reject);
    writer.on("error", reject);
    writer.on("finish", resolve);
    res.data.pipe(writer);
  });
  return destPath;
}

async function downloadMod({ projectId, slug, gameVersion = "", loader = "", gameDir, versionId = "" }, onProgress) {
  if (!projectId) throw new Error("Missing projectId");
  if (!gameDir) throw new Error("Missing gameDir");

  const versions = await getProjectVersions({ projectId, loader, gameVersion });
  let best = null;
  if (versionId) {
    best = (versions || []).find((v) => v.id === versionId) || null;
  }
  if (!best) best = pickBestVersion(versions, { loader, gameVersion });
  if (!best) return { ok: false, message: "No compatible version found." };

  const file = (best.files || []).find((f) => f.primary) || (best.files || [])[0];
  if (!file || !file.url) return { ok: false, message: "No downloadable file found." };

  const modsDir = path.join(gameDir, "mods");
  fs.mkdirSync(modsDir, { recursive: true });
  const dest = path.join(modsDir, file.filename);

  onProgress?.({ percent: 0, label: `Starting download: ${file.filename}` });
  await downloadFile(file.url, dest, onProgress, file.filename);
  removeDuplicateModJars(dest, onProgress);
  onProgress?.({ percent: 100, label: `Installed ${file.filename}` });

  return {
    ok: true,
    fileName: file.filename,
    path: dest,
    version: best.version_number,
    projectId,
    slug: slug || null
  };
}

function safeJoin(base, rel) {
  const target = path.resolve(base, rel);
  const baseResolved = path.resolve(base);
  if (!target.startsWith(baseResolved)) throw new Error("Unsafe path in modpack.");
  return target;
}

function modBaseName(filename) {
  const name = String(filename || "").replace(/\.jar(\.disabled)?$/i, "");
  // cut at common version/build separators to get a stable mod identity-ish prefix
  const cut = name.split(/(?=-\d)|(?=\+)|(?=_mc)|(?=-mc)|(?=-fabric)|(?=-forge)|(?=-neoforge)|(?=-quilt)/i)[0];
  return (cut || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function removeDuplicateModJars(destPath, onProgress) {
  try {
    const dir = path.dirname(destPath);
    const base = path.basename(destPath);
    if (!/\.jar(\.disabled)?$/i.test(base)) return;
    if (path.basename(dir).toLowerCase() !== "mods") return;
    const incomingBase = modBaseName(base);
    if (!incomingBase || incomingBase.length < 4) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      if (!/\.jar(\.disabled)?$/i.test(entry.name)) continue;
      if (entry.name.toLowerCase() === base.toLowerCase()) continue;
      const otherBase = modBaseName(entry.name);
      if (otherBase === incomingBase) {
        fs.rmSync(path.join(dir, entry.name), { force: true });
        onProgress?.({ label: `Removed old duplicate: ${entry.name}` });
      }
    }
  } catch (_e) {}
}

async function installModpack({ projectId, slug, gameVersion = "", loader = "", gameDir }, onProgress) {
  if (!projectId) throw new Error("Missing projectId");
  if (!gameDir) throw new Error("Missing gameDir");

  onProgress?.({ label: "Fetching modpack versions..." });
  const versions = await getProjectVersions({ projectId, loader, gameVersion });
  const best = pickBestVersion(versions, { loader, gameVersion });
  if (!best) return { ok: false, message: "No compatible modpack version found." };

  const file = (best.files || []).find((f) => String(f.filename || "").endsWith(".mrpack")) || (best.files || []).find((f) => f.primary) || (best.files || [])[0];
  if (!file || !file.url) return { ok: false, message: "No downloadable modpack file found." };

  const tmpDir = path.join(gameDir, ".tmp-modpack");
  fs.mkdirSync(tmpDir, { recursive: true });
  const mrpackPath = path.join(tmpDir, file.filename || `${slug || "modpack"}.mrpack`);

  onProgress?.({ label: `Downloading modpack ${file.filename}...` });
  await downloadFile(file.url, mrpackPath, onProgress, file.filename);

  const extractDir = path.join(tmpDir, "extracted");
  fs.rmSync(extractDir, { recursive: true, force: true });
  fs.mkdirSync(extractDir, { recursive: true });
  onProgress?.({ label: "Extracting modpack..." });
  await extract(mrpackPath, { dir: extractDir });

  const indexPath = path.join(extractDir, "modrinth.index.json");
  let index = null;
  if (fs.existsSync(indexPath)) {
    index = JSON.parse(fs.readFileSync(indexPath, "utf-8"));
  }

  // Download files from index
  if (index && Array.isArray(index.files)) {
    const total = index.files.length;
    let done = 0;
    for (const entry of index.files) {
      const rel = entry.path || entry?.downloads?.[0]?.split("/").pop();
      if (!rel) continue;
      // Only install client/server-common files; skip server-only env
      const env = entry.env || {};
      if (env.client === "unsupported") { done++; continue; }
      const url = Array.isArray(entry.downloads) && entry.downloads[0];
      if (!url) { done++; continue; }
      const dest = safeJoin(gameDir, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      done++;
      onProgress?.({ label: `Downloading modpack file ${done}/${total}: ${path.basename(rel)}`, percent: (done / total) * 100 });
      try {
        await downloadFile(url, dest, null, path.basename(rel));
        removeDuplicateModJars(dest, onProgress);
      } catch (err) {
        onProgress?.({ label: `Skipped ${path.basename(rel)}: ${err.message}` });
      }
    }
  }

  // Copy overrides
  for (const folder of ["overrides", "client-overrides"]) {
    const src = path.join(extractDir, folder);
    if (!fs.existsSync(src)) continue;
    onProgress?.({ label: `Applying ${folder}...` });
    copyDir(src, gameDir);
  }

  // Cleanup temp
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_e) {}

  // Return modpack metadata (useful for setting profile version/loader)
  const deps = (index && index.dependencies) || {};
  return {
    ok: true,
    name: index?.name || slug || "Modpack",
    version: best.version_number,
    dependencies: deps,
    projectId,
    slug: slug || null
  };
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else {
      fs.mkdirSync(path.dirname(d), { recursive: true });
      fs.copyFileSync(s, d);
    }
  }
}

module.exports = { searchMods, searchModpacks, getProjectVersions, getProject, downloadMod, installModpack };





