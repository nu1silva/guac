<p align="center"><img src="src/renderer/src/logo.svg" width="128" alt="Guac logo"></p>

# guac
The local personal Assistant

A desktop app built with Electron, React and TypeScript. So far it has a resizable sidebar on the left and a chat on the right. No model is connected yet: every message gets the same canned reply, and the conversation is gone once the window closes. It has only been run on macOS.

## Run it

You need Node.js 22.12 or later and [pnpm](https://pnpm.io).

```sh
pnpm install
pnpm dev
```

The first `pnpm install` also downloads Electron, so it takes longer. Each install names that copy of Electron "Guac", which is the name macOS shows in the Dock.

## Other commands

- `pnpm build` builds the app into `out/`.
- `pnpm preview` builds the app, then runs that build.
- `pnpm typecheck` checks the types.
- `pnpm test` builds the app, then tests it in real windows that open briefly on your screen.

GitHub Actions runs the typecheck and the tests on every pull request.

## Layout

- `src/main`: the Electron main process, which creates the window.
- `src/renderer`: the React interface shown in the window. The chat is in `src/renderer/src/chat`, where `reply.ts` is the place to connect a model.
- `src/renderer/src/logo.svg`: the logo, shown in the sidebar.
- `resources/icon.png`: the Dock icon, which is the same logo with the margin and shadow macOS icons have.
- `tests`: Playwright tests that drive the built app.
- `docs/social-preview.png`: the image for shared links to this repo. GitHub does not read it from here, so upload it under Settings > General > Social preview.
- `docs/plans`: plans for the [desktop shell](docs/plans/desktop-shell.md) and the [chat interface](docs/plans/chat-interface.md).
