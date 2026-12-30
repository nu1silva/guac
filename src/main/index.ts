import { join } from 'node:path'
import { app, BrowserWindow, nativeTheme, session } from 'electron'
import icon from '../../resources/icon.png?asset'
import { connectChat } from './chat'

// Matches --surface in styles.css, so the window doesn't flash while the page paints or resizes.
const backgroundColor = () => (nativeTheme.shouldUseDarkColors ? '#1c1d1b' : '#ffffff')

function createWindow(): void {
  const window = new BrowserWindow({
    title: 'Guac',
    width: 1200,
    height: 800,
    minWidth: 720,
    minHeight: 480,
    show: false,
    titleBarStyle: 'hiddenInset',
    backgroundColor: backgroundColor(),
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  })

  window.once('ready-to-show', () => window.show())
  connectChat(window.webContents)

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

// Electron grants every permission unless told otherwise. Allow them here one by one as features need them.
function denyPermissions(): void {
  session.defaultSession.setPermissionCheckHandler(() => false)
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
}

void app.whenReady().then(() => {
  denyPermissions()
  // Run from the terminal, the Dock would show Electron's own icon. A packaged app brings its own.
  if (!app.isPackaged) app.dock?.setIcon(icon)
  createWindow()

  nativeTheme.on('updated', () => {
    for (const window of BrowserWindow.getAllWindows()) window.setBackgroundColor(backgroundColor())
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Without this listener Electron quits when the last window closes.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
