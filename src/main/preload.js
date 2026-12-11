const { contextBridge, ipcRenderer } = require("electron");

function on(channel, handler) {
  const listener = (_event, payload) => handler(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld("femboy", {
  window: {
    minimize: () => ipcRenderer.invoke("window:minimize"),
    maximize: () => ipcRenderer.invoke("window:maximize"),
    close: () => ipcRenderer.invoke("window:close")
  },
  config: {
    get: () => ipcRenderer.invoke("config:get"),
    set: (patch) => ipcRenderer.invoke("config:set", patch),
    reset: () => ipcRenderer.invoke("config:reset"),
    onUpdated: (handler) => on("config:updated", handler)
  },
  dialog: {
    selectDir: () => ipcRenderer.invoke("dialog:selectDir"),
    selectFile: (filters) => ipcRenderer.invoke("dialog:selectFile", filters)
  },
  shell: {
    openExternal: (url) => ipcRenderer.invoke("shell:openExternal", url),
    openPath: (targetPath) => ipcRenderer.invoke("shell:openPath", targetPath)
  },
  files: {
    listDir: (dirPath) => ipcRenderer.invoke("files:listDir", dirPath),
    delete: (targetPath) => ipcRenderer.invoke("files:delete", targetPath),
    ensureDir: (dirPath) => ipcRenderer.invoke("files:ensureDir", dirPath),
    rename: (fromPath, toPath) => ipcRenderer.invoke("files:rename", fromPath, toPath)
  },
  mods: {
    search: (args) => ipcRenderer.invoke("mods:search", args),
    searchPacks: (args) => ipcRenderer.invoke("modpacks:search", args),
    versions: (args) => ipcRenderer.invoke("mods:versions", args),
    project: (args) => ipcRenderer.invoke("mods:project", args),
    install: (args) => ipcRenderer.invoke("mods:install", args),
    installed: (args) => ipcRenderer.invoke("mods:installed", args),
    installPack: (args) => ipcRenderer.invoke("modpacks:install", args),
    installLocal: (args) => ipcRenderer.invoke("mods:installLocal", args),
    onProgress: (handler) => on("mods:progress", handler)
  },
  auth: {
    loginMicrosoft: () => ipcRenderer.invoke("auth:loginMicrosoft"),
    logout: () => ipcRenderer.invoke("auth:logout"),
    get: () => ipcRenderer.invoke("auth:get")
  },
  updates: {
    check: () => ipcRenderer.invoke("update:check"),
    install: () => ipcRenderer.invoke("update:install"),
    state: () => ipcRenderer.invoke("update:state"),
    onStatus: (handler) => on("update:status", handler)
  },
  companion: {
    sync: () => ipcRenderer.invoke("companion:sync"),
    openFolder: () => ipcRenderer.invoke("companion:openFolder"),
    status: () => ipcRenderer.invoke("companion:status")
  },
  app: {
    version: () => ipcRenderer.invoke("app:version")
  },
  launch: {
    start: (profile) => ipcRenderer.invoke("launch:start", profile),
    cancel: () => ipcRenderer.invoke("launch:cancel"),
    onStatus: (handler) => on("launch:status", handler),
    onProgress: (handler) => on("launch:progress", handler),
    onClose: (handler) => on("launch:close", handler),
    onError: (handler) => on("launch:error", handler)
  }
});


