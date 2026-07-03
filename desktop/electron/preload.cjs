const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("zlm", {
  getPlatform: () => ipcRenderer.invoke("get-platform"),
  runScript: (script) => ipcRenderer.invoke("run-script", script),
  onScriptLog: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("script-log", listener);
    return () => ipcRenderer.removeListener("script-log", listener);
  },
});
