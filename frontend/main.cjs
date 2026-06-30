const { app, BrowserWindow, session, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;
let resolvedServerUrl = 'http://localhost:8000'; // Default fallback

// ─── SAFE CONFIG LOADER ──────────────────────────────────────────────────────
function loadServerConfig() {
  try {
    // app.getPath('exe') always resolves to the real installed .exe location —
    // even after an NSIS install — while process.execPath can resolve to the
    // Electron binary buried inside the ASAR archive and miss config.json.
    const exeDir = app.isPackaged
      ? path.dirname(app.getPath('exe'))
      : __dirname;

    const configPath    = path.join(exeDir, 'config.json');
    const altConfigPath = path.join(process.cwd(), 'config.json');

    let targetConfigPath = null;

    if (fs.existsSync(configPath)) {
      targetConfigPath = configPath;
    } else if (fs.existsSync(altConfigPath)) {
      targetConfigPath = altConfigPath;
    }

    if (targetConfigPath) {
      const configData = fs.readFileSync(targetConfigPath, 'utf-8');
      const config = JSON.parse(configData);
      if (config.SERVER_URL) {
        resolvedServerUrl = config.SERVER_URL;
      }
    } else {
      if (app.isPackaged) {
        dialog.showErrorBox(
          "Fichier de configuration introuvable",
          `Le fichier config.json n'a pas été trouvé à côté de l'exécutable.\n\nChemin attendu :\n${configPath}\n\nL'application tentera de se connecter à localhost par défaut.`
        );
      }
    }
  } catch (error) {
    dialog.showErrorBox(
      "Erreur Critique : Lecture de config.json",
      `Une erreur est survenue lors de la lecture ou de l'analyse du fichier config.json.\n\nDétails techniques :\n${error.toString()}`
    );
  }
}

// IPC Handler to serve the URL to the renderer synchronously
ipcMain.on('get-server-url', (event) => {
  event.returnValue = resolvedServerUrl;
});

// IPC Handler to trigger native print dialog from sandboxed renderer
ipcMain.on('print-page', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) {
    win.webContents.print({ silent: false, printBackground: true }, (success, errorType) => {
      if (!success) console.error('Print failed:', errorType);
    });
  }
});

// ─── Content-Security-Policy (Production only) ────────────────────────────────
const CSP_PROD =
  "default-src 'self' file:; " +
  "script-src 'self'; " +
  "style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data: http://localhost:8000; " +
  "font-src 'self' data:; " +
  "connect-src 'self' *;"; // * is used temporarily for debugging so CORS won't block the LAN IP

function applyCSP() {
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

// ─── WINDOW CREATION ─────────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 1000,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: false, // Bypass CORS when loading from file://
      allowRunningInsecureContent: true, // Allow http:// requests over file://
    },
    title: 'Clinix - Cabinet Médical',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'public', 'appicon.ico'),
  });

  // Remove the default application menu completely
  Menu.setApplicationMenu(null);

  // Open DevTools in development only — closed in production
  if (!app.isPackaged) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }

  // Load the app
  try {
    if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
      mainWindow.loadURL('http://localhost:5176').catch(err => {
        dialog.showErrorBox("Failed to load Dev URL", err.toString());
      });
    } else {
      // electron-builder's "files": ["dist/**/*"] copies dist WITH its directory
      // structure into the ASAR, so index.html lives at app.asar/dist/index.html
      const prodPath = path.join(__dirname, 'dist', 'index.html');
      mainWindow.loadFile(prodPath).catch(err => {
        dialog.showErrorBox("Failed to load Local File", `Attempted path: ${prodPath}\n\nError: ${err.toString()}`);
      });
    }
  } catch (err) {
    dialog.showErrorBox("Uncaught Window Error", err.toString());
  }

  // Monitor crashed events
  mainWindow.webContents.on('crashed', (e) => {
    dialog.showErrorBox("WebContents Crashed", "The renderer process has crashed.");
  });
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    dialog.showErrorBox("Load Failed", `Failed to load: ${validatedURL}\nError: ${errorDescription} (${errorCode})`);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Allow child window popups for printing
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    return { action: 'allow' };
  });
}

app.whenReady().then(() => {
  loadServerConfig(); // Safely load the config before creating the window
  applyCSP();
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
