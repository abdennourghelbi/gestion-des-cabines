const { contextBridge, ipcRenderer } = require('electron');

try {
  // We use synchronous IPC to get the server URL instantly before React renders
  const serverUrl = ipcRenderer.sendSync('get-server-url');

  contextBridge.exposeInMainWorld('electronAPI', {
    getServerUrl: () => serverUrl
  });
} catch (error) {
  console.error("Preload crash: ", error);
}
