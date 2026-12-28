# Guac desktop shell (v1)

An Electron window with a resizable sidebar on the left and an empty right side.

## Decided
- React + TypeScript, built with electron-vite; pnpm for packages (already installed).
- Sidebar has the app name and three placeholder nav items: Chats, Tasks, Settings.
- Sidebar is resizable, but not collapsible, and its width resets on each launch.
- Colors follow the macOS light or dark setting.
- No separate title bar: the sidebar runs to the top, with the macOS window buttons over it.
- macOS only, run from the terminal with `pnpm dev`. No installer.

## Steps
1. **Scaffold** by hand rather than from a template: `package.json`, `electron.vite.config.ts`, `tsconfig.json`, `.gitignore`.
2. **Main process** (`src/main/index.ts`): one 1200×800 window, minimum 720×480, with a hidden title bar and inset window buttons. Closing it keeps the app in the Dock; clicking the Dock icon reopens it.
3. **Security defaults**: context isolation and sandbox on, Node integration off, external navigation blocked, content security policy on the built page. No preload script until a feature needs one.
4. **Layout** (`src/renderer/src/App.tsx`): sidebar plus an empty main area that fills the remaining width.
5. **Sidebar** (`Sidebar.tsx`): "Guac" at the top, then Chats, Tasks and Settings. Clicking one highlights it; the right side stays blank. The top strip of the window stays clear of the window buttons and drags the window.
6. **Resize handle** (`ResizeHandle.tsx`): drag the edge between 180 and 400 px, starting at 240. Arrow keys work too.
7. **Styling**: plain CSS with variables for colors and spacing, in a light and a dark set. No UI library.
8. **README**: how to install and run.

## Added after the first build
- Page permissions (camera, microphone, location and the rest) are refused until a feature needs one.
- Separate type settings for the main process and the interface.
- Only the nav list scrolls, and the window background follows theme changes.
- Playwright tests that drive the built app, run by GitHub Actions on macOS for each pull request.

## Done when
- `pnpm dev` opens the window, and `pnpm build` and `pnpm typecheck` pass.
- Dragging stops at both limits, and the layout holds at the minimum window size.
- Light and dark both look right, and the window can be dragged by its top strip.
- I have launched the app and checked these with screenshots.

## Not in v1
- Assistant features, data storage, accounts, packaging, auto-update.

## Open, but not blocking v1
- Whether the assistant uses a local model, a cloud API, or both. Decide after the shell.
