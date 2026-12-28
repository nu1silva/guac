import { join } from 'node:path'
import { app, BrowserWindow, nativeTheme } from 'electron'

function createWindow(): void {
  const window = new BrowserWindow({
    title: 'Guac',
    width: 1200,
    height: 800,
    minWidth: 720,
    minHeight: 480,
    show: false,
    titleBarStyle: 'hiddenInset',
    // Matches --surface in styles.css, so the window doesn't flash before the page paints.
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1c1d1b' : '#ffffff',
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  })

  window.once('ready-to-show', () => window.show())

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => {
    // Reloading the current page is allowed; hot reload depends on it.
    if (event.url !== window.webContents.getURL()) event.preventDefault()
  })

  const devServerUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devServerUrl) {
    void window.loadURL(devServerUrl)
  } else {
    void window.loadFile(join(import.meta.dirname, '../renderer/index.html'))
  }
}

void app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Without this listener Electron quits when the last window closes.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
