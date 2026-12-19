// ============================================================
//  MOTOR TOLO 3D — Aplicación nativa de Windows (Electron)
//  Creado por DevPaul
// ============================================================
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

const APP_NAME = 'MOTOR TOLO 3D';

app.setName(APP_NAME);
if (process.platform === 'win32') app.setAppUserModelId('com.devpaul.motortolo');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-features', 'Translate,CalculateNativeWinOcclusion,BackForwardCache,MediaRouter');
// Forzar la GPU dedicada (en Windows con Nvidia/AMD + integrada, Chromium a
// veces elige la integrada y el juego se traba). En una RTX se usa la RTX.
app.commandLine.appendSwitch('ignore-gpu-blocklist');
if (process.platform === 'win32') {
  app.commandLine.appendSwitch('force_high_performance_gpu');
  app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
  app.commandLine.appendSwitch('use-angle', 'd3d11');
} else {
  app.commandLine.appendSwitch('enable-gpu-rasterization');
}

let mainWindow = null;
let lastRecover = 0;
function recoverWindow() {
  const now = Date.now();
  if (!mainWindow || now - lastRecover < 8000) return;
  lastRecover = now;
  try { mainWindow.reload(); } catch (e) { /* noop */ }
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  function createWindow() {
    Menu.setApplicationMenu(null);
    mainWindow = new BrowserWindow({
      width: 1600,
      height: 900,
      minWidth: 1024,
      minHeight: 576,
      fullscreen: true,
      backgroundColor: '#070a13',
      title: APP_NAME,
      icon: path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
      autoHideMenuBar: true,
      show: false,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false,
        spellcheck: false,
        enableWebSQL: false,
        navigateOnDragDrop: false,
        paintWhenInitiallyHidden: false,
        devTools: false,
      },
    });

    mainWindow.setMenuBarVisibility(false);
    mainWindow.once('ready-to-show', () => {
      mainWindow.show();
      mainWindow.focus();
    });

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:/i.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    });
    mainWindow.webContents.on('will-navigate', (event, url) => {
      if (!url.startsWith('file://')) event.preventDefault();
    });

    mainWindow.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      if (input.key === 'F11') {
        mainWindow.setFullScreen(!mainWindow.isFullScreen());
        event.preventDefault();
      }
    });

    // Si el renderer se cuelga o se cae, recuperar la ventana automáticamente
    // (evita que en algunas PCs con GPU integrada la app quede trabada).
    mainWindow.on('unresponsive', recoverWindow);
    mainWindow.webContents.on('render-process-gone', recoverWindow);
    mainWindow.webContents.on('crashed', recoverWindow);

    mainWindow.on('closed', () => {
      mainWindow = null;
    });

    mainWindow.loadFile(path.join(__dirname, 'www', 'index.html'));
  }

  app.whenReady().then(createWindow);

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  // Recuperar también si el proceso de GPU se reinicia o falla.
  app.on('child-process-gone', (event, details) => {
    if (details && details.type === 'GPU' && details.reason !== 'clean-exit') {
      setTimeout(recoverWindow, 400);
    }
  });
}
