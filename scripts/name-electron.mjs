// macOS takes the name in the Dock and menu bar from the app bundle. Run from the terminal, that is
// the downloaded Electron.app, so put our name in it. Runs after every install, because a new
// Electron version arrives under its own name.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import electronPath from 'electron'
import packageJson from '../package.json' with { type: 'json' }

if (process.platform === 'darwin') {
  // electronPath is Electron.app/Contents/MacOS/Electron
  const infoPlist = join(electronPath, '../../Info.plist')
  for (const key of ['CFBundleName', 'CFBundleDisplayName']) {
    execFileSync('plutil', ['-replace', key, '-string', packageJson.productName, infoPlist])
  }
}
