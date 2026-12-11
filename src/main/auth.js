const { Auth } = require("msmc");
const { loadConfig, saveConfig } = require("./config");

// Minecraft access tokens last ~24h. Renew a bit early so a launch never
// starts with a token that dies while the player is joining a server.
const REFRESH_MARGIN_MS = 2 * 60 * 60 * 1000;
let refreshInFlight = null;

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

// msmc keeps the MSA refresh token on the Xbox object (parent.msToken), not on
// the Minecraft object. Reading token.refresh_token always yielded "" before,
// which is why every stored session died with "invalid session" after a day.
function extractRefreshToken(xboxManager, token) {
  try {
    if (xboxManager && typeof xboxManager.save === "function") {
      const saved = xboxManager.save();
      if (saved) return saved;
    }
  } catch (_e) {}
  return token?.parent?.msToken?.refresh_token
    || token?.msToken?.refresh_token
    || token?.refresh_token
    || "";
}

function tokenExpiry(token, mclcAuth) {
  const exp = Number(token?.exp) || Number(mclcAuth?.meta?.exp) || 0;
  return exp > 0 ? exp : Date.now() + 23 * 60 * 60 * 1000;
}

function accountExpiry(account) {
  return Number(account?.expiresAt) || Number(account?.mclc?.meta?.exp) || 0;
}

// A JWT can be checked against Mojang before the game starts. This catches
// tokens that were revoked or invalidated early even when the expiry says they
// are still fine. Returns true/false, or null when the check is inconclusive.
async function validateAccessToken(accessToken) {
  const token = String(accessToken || "");
  if (!token || token.split(".").length !== 3) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch("https://api.minecraftservices.com/minecraft/profile", {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal
    });
    if (res.status === 401 || res.status === 403) return false;
    return res.ok ? true : null;
  } catch (_e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function buildAccount({ token, mclcAuth, refreshToken, fallbackName, fallbackUuid, fallbackXuid }) {
  const profile = token?.profile || {};
  return {
    type: "microsoft",
    name: profile.name || mclcAuth.name || fallbackName || "Player",
    uuid: profile.id || mclcAuth.uuid || fallbackUuid || "",
    access_token: mclcAuth.access_token || "",
    refresh_token: refreshToken || "",
    xuid: mclcAuth.meta?.xuid || fallbackXuid || "",
    expiresAt: tokenExpiry(token, mclcAuth),
    // Store the full mclc auth for launch; refreshed on demand.
    mclc: mclcAuth,
    updatedAt: Date.now()
  };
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
  if (token.profile?.demo) {
    throw new Error("That Microsoft account doesn't own Minecraft: Java Edition (or Game Pass isn't active).");
  }

  // token.mclc() returns object compatible with minecraft-launcher-core authorization
  const mclcAuth = token.mclc();
  const account = buildAccount({
    token,
    mclcAuth,
    refreshToken: extractRefreshToken(xboxManager, token)
  });

  storeAccount(account);
  onStatus?.(`Signed in as ${account.name}.`);
  return { ok: true, account: sanitizeAccount(account) };
}

async function doRefreshMicrosoft(onStatus) {
  const existing = getStoredAccount();
  if (!existing || existing.type !== "microsoft") {
    throw new Error("No Microsoft account to refresh.");
  }

  const refreshToken = existing.refresh_token;
  if (!refreshToken) {
    // Legacy sessions saved before refresh tokens were captured can keep
    // launching while their access token is still alive.
    if (existing.mclc && accountExpiry(existing) > Date.now()) {
      return { ok: true, account: sanitizeAccount(existing), mclc: existing.mclc };
    }
    throw new Error("This saved session has no refresh token.");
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
  if (token.profile?.demo) {
    throw new Error("That Microsoft account no longer owns Minecraft: Java Edition.");
  }
  const mclcAuth = token.mclc();
  const account = buildAccount({
    token,
    mclcAuth,
    // Microsoft rotates refresh tokens; keep the newest one.
    refreshToken: extractRefreshToken(xboxManager, token) || refreshToken,
    fallbackName: existing.name,
    fallbackUuid: existing.uuid,
    fallbackXuid: existing.xuid
  });
  storeAccount(account);
  return { ok: true, account: sanitizeAccount(account), mclc: account.mclc };
}

function refreshMicrosoft(onStatus) {
  // Parallel launches must not burn the same single-use refresh token twice.
  if (!refreshInFlight) {
    refreshInFlight = doRefreshMicrosoft(onStatus).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

function sanitizeAccount(account) {
  if (!account) return null;
  const expiresAt = accountExpiry(account) || null;
  return {
    type: account.type,
    name: account.name,
    uuid: account.uuid,
    updatedAt: account.updatedAt || null,
    expiresAt,
    sessionExpired: !!expiresAt && expiresAt <= Date.now(),
    canRefresh: !!account.refresh_token
  };
}

async function getLaunchAuth(config, onStatus) {
  const account = getStoredAccount();
  if (account && account.type === "microsoft") {
    const expiresAt = accountExpiry(account);
    const hasToken = !!account.mclc?.access_token;
    const fresh = hasToken && expiresAt > Date.now() + REFRESH_MARGIN_MS;
    let rejected = false;

    if (fresh) {
      const valid = await validateAccessToken(account.mclc.access_token);
      if (valid !== false) {
        onStatus?.("Using saved Microsoft session.");
        return account.mclc;
      }
      rejected = true;
      onStatus?.("Saved session was rejected by Microsoft; renewing...");
    }

    try {
      const refreshed = await refreshMicrosoft(onStatus);
      if (refreshed && refreshed.mclc) return refreshed.mclc;
    } catch (err) {
      // Only reuse the token if it is genuinely still valid; handing an
      // expired or revoked token to the game is what produces "Invalid session".
      if (!rejected && hasToken && expiresAt > Date.now()) {
        onStatus?.(`Session refresh failed (${err.message}); using current token.`);
        return account.mclc;
      }
      throw new Error(`Microsoft session expired and could not be renewed. Sign out, then sign in again. (${err.message})`);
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
