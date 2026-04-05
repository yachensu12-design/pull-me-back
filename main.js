const { app, BrowserWindow, ipcMain, Notification, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;
let tray = null;
let isQuiting = false;

function showNotification(title, body) {
  if (Notification.isSupported()) {
    const notification = new Notification({
      title: title,
      body: body,
      silent: true,
      icon: path.join(__dirname, 'resources', 'icon.png')
    });

    notification.on('click', () => {
      if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();
      }
    });

    notification.show();
  }
}

function createTray() {
  // 创建一个 16x16 的橙色圆形图标 (BGRA 格式)
  const size = 16;
  const buffer = Buffer.alloc(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const centerX = size / 2;
      const centerY = size / 2;
      const dist = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);

      if (dist < size / 2 - 1) {
        // 橙色 BGRA: #B07A48 = R:176 G:122 B:72
        buffer[idx] = 72;      // B
        buffer[idx + 1] = 122; // G
        buffer[idx + 2] = 176; // R
        buffer[idx + 3] = 255; // A
      } else {
        buffer[idx] = 0;
        buffer[idx + 1] = 0;
        buffer[idx + 2] = 0;
        buffer[idx + 3] = 0;
      }
    }
  }

  const trayIcon = nativeImage.createFromBitmap(buffer, { width: size, height: size });
  tray = new Tray(trayIcon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示窗口',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        } else {
          createWindow();
        }
      }
    },
    {
      label: '退出',
      click: () => {
        isQuiting = true;
        app.quit();
      }
    }
  ]);

  tray.setToolTip('拉我一把');
  tray.setContextMenu(contextMenu);

  // 点击托盘图标显示/隐藏窗口
  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    } else {
      createWindow();
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 200,
    frame: false,
    alwaysOnTop: false,
    skipTaskbar: true,
    resizable: true,
    transparent: true,
    hasShadow: true,
    roundedCorners: true,
    minWidth: 320,
    minHeight: 150,
    thickFrame: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  // 启用窗口拖动
  mainWindow.setMovable(true);

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // 关闭按钮点击时隐藏到托盘而不是退出
  mainWindow.on('close', (event) => {
    if (!isQuiting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();
  createTray();
});

app.on('window-all-closed', () => {
  // 不退出，保持托盘运行
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

ipcMain.handle('get-window-position', () => {
  if (mainWindow) {
    const bounds = mainWindow.getBounds();
    return { x: bounds.x, y: bounds.y };
  }
  return { x: 100, y: 100 };
});

ipcMain.handle('set-window-position', (event, { x, y }) => {
  if (mainWindow) {
    mainWindow.setPosition(x, y);
  }
});

ipcMain.handle('read-messages', () => {
  try {
    const dataPath = path.join(__dirname, 'data', 'messages.json');
    const data = fs.readFileSync(dataPath, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('读取语句库失败:', error);
    return { messages: [] };
  }
});

ipcMain.handle('show-notification', (event, { title, body }) => {
  showNotification(title, body);
});

ipcMain.handle('read-settings', () => {
  try {
    const dataPath = path.join(__dirname, 'data', 'settings.json');
    const data = fs.readFileSync(dataPath, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('读取设置失败:', error);
    return {
      pushInterval: 60,
      opacity: 100,
      autoStart: false,
      notificationEnabled: true,
      quietHours: { enabled: false, start: '23:00', end: '08:00' }
    };
  }
});

ipcMain.handle('save-settings', (event, settings) => {
  try {
    const dataPath = path.join(__dirname, 'data', 'settings.json');
    fs.writeFileSync(dataPath, JSON.stringify(settings, null, 2), 'utf-8');
    return { success: true };
  } catch (error) {
    console.error('保存设置失败:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('read-favorites', () => {
  try {
    const dataPath = path.join(__dirname, 'data', 'favorites.json');
    const data = fs.readFileSync(dataPath, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('读取收藏失败:', error);
    return { favorites: [] };
  }
});

ipcMain.handle('save-favorites', (event, favorites) => {
  try {
    const dataPath = path.join(__dirname, 'data', 'favorites.json');
    fs.writeFileSync(dataPath, JSON.stringify(favorites, null, 2), 'utf-8');
    return { success: true };
  } catch (error) {
    console.error('保存收藏失败:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('set-window-opacity', (event, opacity) => {
  if (mainWindow) {
    mainWindow.setOpacity(opacity / 100);
  }
});

ipcMain.handle('minimize-window', () => {
  if (mainWindow) {
    mainWindow.minimize();
  }
});

ipcMain.handle('close-window', () => {
  if (mainWindow) {
    mainWindow.hide();
  }
});

ipcMain.handle('set-auto-start', (event, enabled) => {
  app.setLoginItemSettings({
    openAtLogin: enabled,
    path: app.getPath('exe')
  });
  return { success: true };
});
