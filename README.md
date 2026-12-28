# guac
The local personal Assistant

A desktop app built with Electron, React and TypeScript. This first version is only the shell: a resizable sidebar on the left and an empty area on the right. It has only been run on macOS.

## Run it

You need Node.js 22.12 or later and [pnpm](https://pnpm.io).

```sh
pnpm install
pnpm dev
```

The first `pnpm install` also downloads Electron, so it takes longer.

## Other commands

- `pnpm build` builds the app into `out/`.
- `pnpm preview` builds the app, then runs that build.
- `pnpm typecheck` checks the types.
- `pnpm test` builds the app, then tests it in real windows that open briefly on your screen.

GitHub Actions runs the typecheck and the tests on every pull request.

## Layout

- `src/main`: the Electron main process, which creates the window.
- `src/renderer`: the React interface shown in the window.
- `tests`: Playwright tests that drive the built app.
- `docs/plans`: plans, starting with the [desktop shell](docs/plans/desktop-shell.md).
