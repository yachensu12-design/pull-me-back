const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getWindowPosition: () => ipcRenderer.invoke('get-window-position'),
  setWindowPosition: (position) => ipcRenderer.invoke('set-window-position', position),
  readMessages: () => ipcRenderer.invoke('read-messages'),
  showNotification: (data) => ipcRenderer.invoke('show-notification', data),
  readSettings: () => ipcRenderer.invoke('read-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  readFavorites: () => ipcRenderer.invoke('read-favorites'),
  saveFavorites: (favorites) => ipcRenderer.invoke('save-favorites', favorites),
  setWindowOpacity: (opacity) => ipcRenderer.invoke('set-window-opacity', opacity),
  minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
  closeWindow: () => ipcRenderer.invoke('close-window'),
  setAutoStart: (enabled) => ipcRenderer.invoke('set-auto-start', enabled)
});
