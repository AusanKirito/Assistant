import { BrowserWindow, screen, nativeImage } from 'electron';
import path from 'path';

let mainWindow: BrowserWindow | null = null;
let ballWindow: BrowserWindow | null = null;

export function createWindow(): BrowserWindow {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
    hideBall();
    return mainWindow;
  }

  const { width: screenWidth } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width: 420,
    height: 640,
    x: screenWidth - 440,
    y: 60,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    minWidth: 360,
    minHeight: 400,
    maxWidth: 800,
    maxHeight: 1000,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
    icon: nativeImage.createFromPath(path.join(__dirname, '../../resources/icon.png')),
  });

  if (process.env.NODE_ENV === 'development' || process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('close', () => {
    mainWindow?.hide();
  });

  return mainWindow;
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow;
}

// ── Floating Ball ──

function createBallWindow(): BrowserWindow {
  if (ballWindow) return ballWindow;

  const { width: screenWidth, height: screenHeight } = screen.getPrimaryDisplay().workAreaSize;

  ballWindow = new BrowserWindow({
    width: 56,
    height: 56,
    x: screenWidth - 80,
    y: Math.floor(screenHeight / 2),
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'ball-preload.js'),
    },
  });

  ballWindow.loadFile(path.join(__dirname, 'ball.html'));

  ballWindow.webContents.on('dom-ready', () => {
    ballWindow?.webContents.executeJavaScript('window.ballAPI?.onReady()');
  });

  ballWindow.on('close', () => {
    ballWindow = null;
  });

  return ballWindow;
}

export function showBall() {
  const win = getMainWindow();
  if (win && win.isVisible()) {
    win.hide();
  }
  const ball = createBallWindow();
  ball.show();
}

function hideBall() {
  if (ballWindow && !ballWindow.isDestroyed()) {
    ballWindow.hide();
  }
}

export function toggleWindow() {
  if (ballWindow && ballWindow.isVisible()) {
    hideBall();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    } else {
      createWindow();
    }
    return;
  }

  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isVisible()) {
    mainWindow.hide();
  } else {
    mainWindow.show();
    mainWindow.focus();
  }
}

export function destroyWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.destroy();
  }
  mainWindow = null;
}
