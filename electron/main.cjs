'use strict';

const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('node:path');
const { autoUpdater } = require('electron-updater');

let mainWindow = null;

// Ensure single instance on Windows/macOS/Linux
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function sendUpdaterStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', payload);
  }
}

function configureAutoUpdater() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;

  autoUpdater.on('checking-for-update', () => {
    sendUpdaterStatus({ state: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    sendUpdaterStatus({ state: 'available', version: info.version });
  });

  autoUpdater.on('update-not-available', (info) => {
    sendUpdaterStatus({ state: 'not-available', version: info?.version });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendUpdaterStatus({
      state: 'downloading',
      percent: Math.round(progress.percent || 0),
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    sendUpdaterStatus({ state: 'downloaded', version: info.version });
  });

  autoUpdater.on('error', (err) => {
    sendUpdaterStatus({
      state: 'error',
      message: err ? String(err.message || err) : 'Error comprobando actualizaciones',
    });
  });
}

function createWindow() {
  const iconPath = path.join(__dirname, '../build/icon.png');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 620,
    title: 'esnupiflow — Organizador Universitario Inteligente',
    icon: iconPath,
    backgroundColor: '#FAF9FC',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) mainWindow.show();
  });

  // Open external links in system default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  const devUrl = process.env.ELECTRON_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('updater:check', async () => {
  if (!app.isPackaged) {
    return { state: 'dev' };
  }
  try {
    const result = await autoUpdater.checkForUpdates();
    return { state: 'checked', version: result?.updateInfo?.version };
  } catch (err) {
    return { state: 'error', message: String(err?.message || err) };
  }
});

ipcMain.handle('updater:install', () => {
  if (app.isPackaged) {
    autoUpdater.quitAndInstall(false, true);
  }
});

app.whenReady().then(() => {
  app.setAppUserModelId('com.rafad03.esnupiflow');
  createWindow();

  if (app.isPackaged) {
    configureAutoUpdater();
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {});
    }, 4000);
    setInterval(() => {
      autoUpdater.checkForUpdates().catch(() => {});
    }, 30 * 60 * 1000);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
