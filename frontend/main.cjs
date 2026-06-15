const { app, BrowserWindow, session } = require('electron');
const path = require('path');

let mainWindow;

// ─── Content-Security-Policy (Production only) ────────────────────────────────
//
// WHY is CSP only applied in PRODUCTION?
//
//   In development, Vite's dev server fundamentally requires:
//     - 'unsafe-eval'   → for HMR source map evaluation
//     - 'unsafe-inline' → for @vitejs/plugin-react's Fast Refresh preamble script
//   Any attempt to intercept and filter headers via onHeadersReceived in dev
//   mode risks interfering with Vite's module loading and causes a blank screen.
//
//   The Electron warning itself says: "This warning will not show up once the
//   app is packaged." → so the CSP warning in dev is expected and harmless.
//
//   In production (app.isPackaged = true): strict CSP, no eval, no inline.
//   The Electron security warning disappears permanently.
//
// ─────────────────────────────────────────────────────────────────────────────
const CSP_PROD =
  "default-src 'self' file:; " +
  "script-src 'self'; " +
  "style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data: http://localhost:8000; " +
  "font-src 'self' data:; " +
  "connect-src 'self' http://localhost:8000;";

function applyCSP() {
  // Skip CSP in development — Vite needs full script execution freedom.
  // The Electron warning is informational only and disappears once packaged.
  if (!app.isPackaged) return;

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [CSP_PROD],
      },
    });
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 1000,
    minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
    title: 'Clinix - Cabinet Médical',
  });

  if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  applyCSP();      // no-op in dev, strict CSP in production
  createWindow();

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
