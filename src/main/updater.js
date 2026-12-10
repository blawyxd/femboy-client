const { autoUpdater } = require("electron-updater");

function setupAutoUpdater(send) {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  const forward = (status, extra = {}) => send("update:status", { status, ...extra });

  autoUpdater.on("checking-for-update", () => forward("checking"));
  autoUpdater.on("update-available", (info) => forward("available", { version: info?.version || null }));
  autoUpdater.on("update-not-available", () => forward("up-to-date"));
  autoUpdater.on("download-progress", (p) => forward("downloading", {
    percent: Math.round(p?.percent || 0),
    transferred: p?.transferred || 0,
    total: p?.total || 0
  }));
  autoUpdater.on("update-downloaded", (info) => forward("downloaded", { version: info?.version || null }));
  autoUpdater.on("error", (err) => forward("error", { message: err?.message || String(err) }));

  // Fire and forget; failures are surfaced via event.
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch((err) => {
      forward("error", { message: err?.message || String(err) });
    });
  }, 3000);

  return {
    checkNow() {
      return autoUpdater.checkForUpdates();
    },
    quitAndInstall() {
      autoUpdater.quitAndInstall();
    }
  };
}

module.exports = { setupAutoUpdater };
