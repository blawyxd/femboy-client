const fs = require("fs");
const path = require("path");
const axios = require("axios");

const UA = "killywilliy/femboy-client/0.1.0 (local launcher)";

async function fetchJson(url) {
  const res = await axios.get(url, { headers: { "User-Agent": UA }, timeout: 30000 });
  return res.data;
}

function ensureDir(p) { fs.mkdirSync(p, { recursive: true }); }

async function installFabricLike({ root, mcVersion, loaderType, onStatus }) {
  const metaBase = loaderType === "quilt"
    ? "https://meta.quiltmc.org/v3"
    : "https://meta.fabricmc.net/v2";

  onStatus?.(`Resolving ${loaderType} loader for ${mcVersion}...`);
  const loaders = await fetchJson(`${metaBase}/versions/loader/${encodeURIComponent(mcVersion)}`);
  if (!Array.isArray(loaders) || loaders.length === 0) {
    throw new Error(`No ${loaderType} loader found for Minecraft ${mcVersion}.`);
  }
  const loader = loaders[0].loader; // latest stable-ish first entry
  const loaderVersion = loader.version;
  const profileId = `${loaderType}-loader-${loaderVersion}-${mcVersion}`;

  const versionDir = path.join(root, "versions", profileId);
  const versionJsonPath = path.join(versionDir, `${profileId}.json`);
  ensureDir(versionDir);

  if (!fs.existsSync(versionJsonPath)) {
    onStatus?.(`Downloading ${loaderType} profile ${profileId}...`);
    const profileJson = await fetchJson(`${metaBase}/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(loaderVersion)}/profile/json`);
    fs.writeFileSync(versionJsonPath, JSON.stringify(profileJson, null, 2), "utf-8");
  } else {
    onStatus?.(`${loaderType} profile already installed.`);
  }

  return { profileId, loaderVersion };
}

async function ensureLoaderInstalled({ profile, root, onStatus }) {
  const type = (profile.type || "vanilla").toLowerCase();
  const mcVersion = profile.version;
  if (!mcVersion) throw new Error("Profile is missing Minecraft version.");

  if (type === "vanilla" || type === "none") {
    return { type: "vanilla", version: { number: mcVersion, type: "release" } };
  }

  if (type === "fabric" || type === "quilt") {
    const { profileId } = await installFabricLike({ root, mcVersion, loaderType: type, onStatus });
    // MCLC expects base number + custom profile id when version json exists in versions/<id>/<id>.json
    return {
      type,
      version: { number: mcVersion, type: "release", custom: profileId }
    };
  }

  if (type === "forge" || type === "neoforge") {
    // Basic: if a matching installed version folder exists, use it. Full auto-installer is heavier.
    const versionsDir = path.join(root, "versions");
    if (fs.existsSync(versionsDir)) {
      const entries = fs.readdirSync(versionsDir, { withFileTypes: true })
        .filter(d => d.isDirectory())
        .map(d => d.name)
        .filter(name => name.includes(mcVersion) && name.toLowerCase().includes(type));
      if (entries[0]) {
        onStatus?.(`Found installed ${type} profile: ${entries[0]}`);
        return { type, version: { number: mcVersion, type: "release", custom: entries[0] } };
      }
    }
    throw new Error(`${type} auto-install is not bundled yet. Install ${type} for ${mcVersion} into this instance, then launch again.`);
  }

  return { type: "vanilla", version: { number: mcVersion, type: "release" } };
}

module.exports = { ensureLoaderInstalled };
