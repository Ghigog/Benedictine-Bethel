// Benedictine Bethel desktop: one window onto the hosted app.
// Your data lives on the server; this app keeps only your sign-in cookie.
const { app, BrowserWindow, shell, Menu } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

function appUrl() {
  if (process.env.BETHEL_URL) return process.env.BETHEL_URL;
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, "shell.config.json"), "utf8")).url || "";
  } catch {
    return "";
  }
}

const URL_ = appUrl().replace(/\/+$/, "");
const ORIGIN = URL_ ? new URL(URL_).origin : "";
const STATE = () => path.join(app.getPath("userData"), "window.json");

function loadBounds() {
  try { return JSON.parse(fs.readFileSync(STATE(), "utf8")); } catch { return { width: 1280, height: 860 }; }
}

function showOffline(win) {
  win.loadFile(path.join(__dirname, "offline.html"), { query: { url: URL_ } });
}

function createWindow() {
  const win = new BrowserWindow({
    ...loadBounds(),
    minWidth: 380,
    minHeight: 560,
    title: "Benedictine Bethel",
    backgroundColor: "#f4f6f7",
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: true },
  });
  win.once("ready-to-show", () => win.show());
  win.on("close", () => {
    try { fs.writeFileSync(STATE(), JSON.stringify(win.getBounds())); } catch {}
  });

  // Links to other sites open in your browser, not in this window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(ORIGIN)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (ORIGIN && !url.startsWith(ORIGIN) && !url.startsWith("file:")) {
      e.preventDefault();
      shell.openExternal(url);
    }
  });
  win.webContents.on("did-fail-load", (_e, code, _desc, url, isMain) => {
    if (isMain && code !== -3 && !url.startsWith("file:")) showOffline(win);
  });

  if (URL_) win.loadURL(URL_);
  else showOffline(win);
}

app.whenReady().then(() => {
  if (process.platform === "darwin") {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { role: "appMenu" }, { role: "editMenu" },
      { label: "View", submenu: [{ role: "reload" }, { role: "togglefullscreen" }, { type: "separator" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }] },
      { label: "Go", submenu: [
        { label: "Back", accelerator: "Cmd+[", click: (_m, w) => w?.webContents.navigationHistory.goBack() },
        { label: "Forward", accelerator: "Cmd+]", click: (_m, w) => w?.webContents.navigationHistory.goForward() },
      ] },
      { role: "windowMenu" },
    ]));
  }
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
