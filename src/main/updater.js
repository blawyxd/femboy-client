const { app } = require("electron");
const { autoUpdater } = require("electron-updater");

const STARTUP_DELAY_MS = 4000;
const CHECK_INTERVAL_MS = 30 * 60 * 1000;

// electron-builder's portable runtime sets this; portable exes cannot self-update.
function isPortableBuild() {
  return Boolean(process.env.PORTABLE_EXECUTABLE_DIR);
}

function setupAutoUpdater(send) {
  const forward = (status, extra = {}) => send("update:status", { status, ...extra });

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.autoRunAppAfterInstall = true;
  autoUpdater.allowPrerelease = false;

  autoUpdater.logger = {
    info: (m) => forward("log", { message: String(m) }),
    warn: (m) => forward("log", { message: String(m) }),
    error: (m) => forward("log", { message: String(m) }),
    debug: () => {}
  };

  let disposed = false;
  let downloadedVersion = null;
  let inFlight = null;
  let startupTimer = null;
  let timer = null;
  let lastStatus = { status: "idle" };

  const emit = (status, extra = {}) => {
    lastStatus = { status, ...extra };
    forward(status, extra);
  };

  const listeners = {
    "checking-for-update": () => emit("checking"),
    "update-available": (info) => emit("available", { version: info?.version || null }),
    "update-not-available": () => emit("up-to-date"),
    "download-progress": (p) => emit("downloading", {
      percent: Math.round(p?.percent || 0),
      transferred: p?.transferred || 0,
      total: p?.total || 0
    }),
    "update-downloaded": (info) => {
      downloadedVersion = info?.version || null;
      emit("downloaded", { version: downloadedVersion });
    },
    "error": (err) => emit("error", { message: err?.message || String(err) })
  };
  for (const [event, handler] of Object.entries(listeners)) autoUpdater.on(event, handler);

  const disabledReason = !app.isPackaged
    ? "dev build"
    : isPortableBuild()
      ? "portable build"
      : null;

  function check(reason = "manual") {
    if (disposed) {
      return Promise.resolve({ ok: false, message: "Updater disposed." });
    }
    if (disabledReason) {
      emit("disabled", { reason: disabledReason });
      return Promise.resolve({
        ok: false,
        disabled: true,
        reason: disabledReason,
        message: `Auto-update disabled (${disabledReason}).`
      });
    }
    if (inFlight) return inFlight;

    inFlight = Promise.resolve()
      .then(() => autoUpdater.checkForUpdates())
      .then((result) => ({ ok: true, version: result?.updateInfo?.version || null }))
      .catch((err) => {
        emit("error", { message: err?.message || String(err) });
        return { ok: false, message: err?.message || String(err) };
      })
      .finally(() => {
        inFlight = null;
      });

    return inFlight;
  }

  if (disabledReason) {
    emit("disabled", { reason: disabledReason });
  } else {
    startupTimer = setTimeout(() => {
      startupTimer = null;
      void check("startup");
    }, STARTUP_DELAY_MS);
    if (typeof startupTimer.unref === "function") startupTimer.unref();

    timer = setInterval(() => void check("interval"), CHECK_INTERVAL_MS);
    if (typeof timer.unref === "function") timer.unref();
  }

  return {
    checkNow: () => check("manual"),
    getState() {
      return {
        disabled: Boolean(disabledReason),
        reason: disabledReason,
        downloadedVersion,
        lastStatus
      };
    },
    // Silent install, relaunch when done: "open it, and it's updated".
    quitAndInstall() {
      if (disabledReason) {
        return { ok: false, disabled: true, reason: disabledReason };
      }
      if (!downloadedVersion) {
        return { ok: false, message: "No update has been downloaded yet." };
      }
      try {
        autoUpdater.quitAndInstall(true, true);
        return { ok: true };
      } catch (err) {
        emit("error", { message: err?.message || String(err) });
        return { ok: false, message: err?.message || String(err) };
      }
    },
    dispose() {
      disposed = true;
      if (startupTimer) clearTimeout(startupTimer);
      if (timer) clearInterval(timer);
      startupTimer = null;
      timer = null;
      for (const [event, handler] of Object.entries(listeners)) {
        autoUpdater.removeListener(event, handler);
      }
    }
  };
}

module.exports = { setupAutoUpdater };
