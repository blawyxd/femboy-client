const { Auth } = require("msmc");
const { loadConfig, saveConfig } = require("./config");

function getStoredAccount() {
  const cfg = loadConfig();
  return cfg.account || null;
}

function clearAccount() {
  const cfg = loadConfig();
  cfg.account = null;
  saveConfig(cfg);
  return { ok: true };
}

function storeAccount(account) {
  const cfg = loadConfig();
  cfg.account = account;
  // Keep username in sync for display/offline fallback
  if (account && account.name) cfg.username = account.name;
  saveConfig(cfg);
  return cfg.account;
}

/**
 * Microsoft login via msmc (Electron popup).
 * Returns a launcher-compatible minecraft auth object and stores account metadata.
 */
async function loginMicrosoft(onStatus) {
  onStatus?.("Opening Microsoft sign-in...");
  const authManager = new Auth("select_account");

  // msmc supports electron popup flow
  const xboxManager = await authManager.launch("electron");
  if (!xboxManager || xboxManager.error) {
    const msg = xboxManager?.message || xboxManager?.error || "Microsoft login failed.";
    throw new Error(msg);
  }

  onStatus?.("Getting Minecraft profile...");
  const token = await xboxManager.getMinecraft();
  if (!token || token.error) {
    const msg = token?.message || token?.error || "Failed to get Minecraft token.";
    throw new Error(msg);
  }

  // token.mclc() returns object compatible with minecraft-launcher-core authorization
  const mclcAuth = token.mclc();
  const profile = token.profile || {};

  const account = {
    type: "microsoft",
    name: profile.name || mclcAuth.name || "Player",
    uuid: profile.id || mclcAuth.uuid || "",
    access_token: mclcAuth.access_token || "",
    refresh_token: token.refresh_token || token.msToken?.refresh_token || "",
    xuid: mclcAuth.meta?.xuid || "",
    // Store the full mclc auth for launch; msmc tokens can expire but refresh flow can be added later.
    mclc: mclcAuth,
    updatedAt: Date.now()
  };

  storeAccount(account);
  onStatus?.(`Signed in as ${account.name}.`);
  return { ok: true, account: sanitizeAccount(account) };
}

async function refreshMicrosoft(onStatus) {
  const existing = getStoredAccount();
  if (!existing || existing.type !== "microsoft") {
    throw new Error("No Microsoft account to refresh.");
  }

  // If we have a refresh token, try msmc refresh flow.
  const refreshToken = existing.refresh_token;
  if (!refreshToken) {
    // fallback: return stored mclc if present
    if (existing.mclc) return { ok: true, account: sanitizeAccount(existing), mclc: existing.mclc };
    throw new Error("Missing refresh token. Please sign in again.");
  }

  onStatus?.("Refreshing Microsoft session...");
  const authManager = new Auth("select_account");
  const xboxManager = await authManager.refresh(refreshToken);
  if (!xboxManager || xboxManager.error) {
    throw new Error(xboxManager?.message || xboxManager?.error || "Refresh failed. Please sign in again.");
  }
  const token = await xboxManager.getMinecraft();
  if (!token || token.error) {
    throw new Error(token?.message || token?.error || "Failed to refresh Minecraft token.");
  }
  const mclcAuth = token.mclc();
  const profile = token.profile || {};
  const account = {
    type: "microsoft",
    name: profile.name || mclcAuth.name || existing.name || "Player",
    uuid: profile.id || mclcAuth.uuid || existing.uuid || "",
    access_token: mclcAuth.access_token || "",
    refresh_token: token.refresh_token || refreshToken,
    xuid: mclcAuth.meta?.xuid || existing.xuid || "",
    mclc: mclcAuth,
    updatedAt: Date.now()
  };
  storeAccount(account);
  return { ok: true, account: sanitizeAccount(account), mclc: account.mclc };
}

function sanitizeAccount(account) {
  if (!account) return null;
  return {
    type: account.type,
    name: account.name,
    uuid: account.uuid,
    updatedAt: account.updatedAt || null
  };
}

async function getLaunchAuth(config, onStatus) {
  const account = getStoredAccount();
  if (account && account.type === "microsoft") {
    try {
      const refreshed = await refreshMicrosoft(onStatus);
      if (refreshed && refreshed.mclc) return refreshed.mclc;
    } catch (err) {
      onStatus?.(`Microsoft refresh failed (${err.message}). Using saved session if possible.`);
      if (account.mclc) return account.mclc;
      throw err;
    }
  }
  // Offline fallback
  const { Authenticator } = require("minecraft-launcher-core");
  const username = (config.username || "Femboy").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 16) || "Femboy";
  onStatus?.(`Using offline mode as ${username}.`);
  return Authenticator.getAuth(username);
}

module.exports = {
  loginMicrosoft,
  refreshMicrosoft,
  getStoredAccount,
  clearAccount,
  sanitizeAccount,
  getLaunchAuth
};
