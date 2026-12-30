<p align="center"><img src="src/renderer/src/logo.svg" width="128" alt="Guac logo"></p>

# guac
The local personal Assistant

A desktop app built with Electron, React and TypeScript. It has a resizable sidebar on the left and a chat on the right. Replies come from a model that runs on your own computer through [Ollama](https://ollama.com), so your chats stay there. The conversation is gone once the window closes. It has only been run on macOS.

## Run it

You need Node.js 22.12 or later, [pnpm](https://pnpm.io) and [Ollama](https://ollama.com/download). With Ollama open, download a model once, then start Guac:

```sh
ollama pull gemma4:e2b-it-qat
pnpm install
pnpm dev
```

The first `pnpm install` also downloads Electron, so it takes longer. Each install names that copy of Electron "Guac", which is the name macOS shows in the Dock.

## Choose a model

The menu above the chat lists the models you have installed in Ollama, and Guac remembers your choice. It leaves out models that run in Ollama's cloud and models that cannot chat.

`gemma4:e2b-it-qat` is a 4.3 GB download and a good start on a Mac with 16 GB of memory. If the computer slows down while it loads, close other apps first. `gemma4:12b` was too big for such a Mac with browsers open.

In a long conversation the model forgets the beginning without saying so. New chat starts over.

If Ollama is not at `http://127.0.0.1:11434`, set `GUAC_OLLAMA_URL` to its address. Messages go to whatever address you set.

## Other commands

- `pnpm build` builds the app into `out/`.
- `pnpm preview` builds the app, then runs that build.
- `pnpm typecheck` checks the types.
- `pnpm test` builds the app, then tests it in real windows that open briefly on your screen. The tests bring their own stand-in for Ollama.

GitHub Actions runs the typecheck and the tests on every pull request.

## Layout

- `src/main`: the Electron main process, which creates the window and talks to the model. Only `ollama.ts` knows about Ollama.
- `src/preload`: the three functions the page can call, because the page itself has no network access.
- `src/shared`: the types and names both sides use to talk to each other.
- `src/renderer`: the React interface shown in the window. The chat is in `src/renderer/src/chat`.
- `src/renderer/src/logo.svg`: the logo, shown in the sidebar.
- `resources/icon.png`: the Dock icon, which is the same logo with the margin and shadow macOS icons have.
- `tests`: Playwright tests that drive the built app.
- `docs/social-preview.png`: the image for shared links to this repo. GitHub does not read it from here, so upload it under Settings > General > Social preview.
- `docs/plans`: plans for the [desktop shell](docs/plans/desktop-shell.md), the [chat interface](docs/plans/chat-interface.md) and the [local model](docs/plans/local-model.md).
