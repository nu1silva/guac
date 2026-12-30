# Guac local model

Real replies from a model running on your own computer, through [Ollama](https://ollama.com). This replaces the canned reply.

## Decided
- Ollama first. A cloud model may come later, so only one file in the main process knows about Ollama.
- The page stays blocked from the network. The main process talks to Ollama, and a small preload script passes messages and text between the two.

## Defaults
- **Choosing a model**: a menu at the left of the chat's top strip lists the installed models, and Guac remembers the choice. If only one is installed, it is used. If there are several and none is chosen yet, the menu says "Choose a model" and Send is disabled, because a guess could pick one that is tiny or too big for the computer.
- **Suggested model**: `gemma4:e2b-it-qat`, a 4.3 GB download that runs on a 16 GB Mac next to a browser and an editor, unless memory is already nearly full. Larger models can be picked in the menu.
- **Only local models**: Ollama can also list models that run in its cloud. Guac hides them, so chats stay on the computer. It also hides models that cannot chat.
- **Waiting**: "Waiting for gemma4:e2b-it-qat…" shows until the first word, because loading a model takes a while.
- **Thinking off**: models that think first leave a long silence. A simple question took 7 seconds to start answering with thinking on and 0.1 without. Any thinking text that still arrives is ignored.
- **Memory of the conversation**: Guac asks for a context of 8,192 tokens, twice what Ollama chose on a 16 GB Mac.
- **Instructions to the model**: its name is Guac, and it should answer in plain text, because Markdown is not displayed yet.
- **What is sent**: the whole conversation each time, without replies that have no text. Stopped and failed replies keep the part that arrived.
- **Address**: `http://127.0.0.1:11434`. The variable `GUAC_OLLAMA_URL` changes it, mainly for the tests.
- No new packages.

When something is wrong, the chat says what to do:

| Problem | Message |
| --- | --- |
| Ollama cannot be reached | Ollama isn't running. Open it, then try again. |
| No usable model is installed | Guac needs a model. In a terminal, run `ollama pull gemma4:e2b-it-qat`. |
| The chosen model was removed | That model is no longer installed. Choose another one. |
| Anything else, or a reply that breaks off | Something went wrong. |

The list of models refreshes when the window regains focus, so opening Ollama and coming back is enough.

## Checked first
Tried on Ollama 0.40.26, mostly because its documentation does not cover them:
- Closing the connection stops the reply. Ollama canceled it after about 200 of 4,000 tokens, so Stop needs nothing more than that.
- A conversation longer than the context gets no error. Ollama silently drops old text: 2,571 tokens became 481 with a context of 512.
- A missing model returns status 404. `think: false` is accepted by a model that cannot think, but `think: true` is refused with status 400.
- A request from another website is refused with status 403. Requests from Electron's own Node runtime are accepted.
- electron-vite's default preload format does not load in Guac's sandboxed window. CommonJS does.

Those checks used `gemma3:270m`. Step 1 repeated the first two with the suggested model.

## Steps
1. **Try real models** (done, on a 16 GB M4 Mac with two browsers and VS Code open):
   - `gemma4:12b` does not fit. macOS reached critical memory pressure while it was still loading, so it was stopped before it replied.
   - `gemma4:e2b-it-qat` fits with a context of 8,192, using about 2.5 GB with the context full. macOS showed at most a memory warning. A later try, with less memory free, reached critical pressure while loading and was stopped.
   - It loads in about 4 seconds, then writes about 57 tokens a second. A full context adds about 5 seconds before the first word.
   - Stopping works: Ollama canceled the reply at once and answered the next message in 0.1 seconds.
   - In a conversation longer than the context, it forgot a code given at the start and said it had no access to it. There was no error.
2. **Ollama client** (`src/main/ollama.ts`): `listModels()` reads `/api/tags`, leaving out entries that have a `remote_host` or whose `capabilities` lack `completion`. `streamChat(model, messages, signal)` reads `/api/chat`, one JSON object per line. An `error` line, or an end without `done: true`, counts as a failure even though the status is 200.
3. **Messages between page and main process** (`src/main/chat.ts`, `src/shared/chat.ts`): list models, start a reply, cancel a reply. Replies are numbered, because an abort signal cannot cross to the main process. Errors travel as plain codes, because Electron keeps only their text. Requests are accepted only from the main frame of Guac's window and are checked before use. Closing or reloading the window cancels its replies.
4. **Preload** (`src/preload/index.ts`): exposes those three functions as `window.guac` and nothing else from Electron. Set its output format to `cjs` in `electron.vite.config.ts`, and add the new folders to the type settings.
5. **Connect the chat** (`chat/reply.ts`, `chat/useChat.ts`): `streamReply(model, messages, signal)` calls the preload and yields text as before, so Stop and New chat work unchanged. A failed message also stores its error code. Retry uses the model selected at that moment.
6. **Interface** (`chat/ModelMenu.tsx`, `Chat.tsx`, `MessageList.tsx`, `styles.css`): the menu, the waiting line and the messages in the table. The choice is kept in the page's local storage.
7. **Tests** (`tests/fake-ollama.ts`): a small local server that behaves like Ollama. The canned reply and `/fail` move there from `reply.ts`, so the current chat tests keep working and CI needs no model.
8. **README**: how to install Ollama and a model, and that chats stay on the computer. Add this plan to the list.

The content security policy and page permissions do not change.

## Done when
- `pnpm typecheck` and `pnpm test` pass, with new tests for:
  - each row of the table, and recovery after Ollama starts
  - hidden cloud and non-chat models
  - the remembered choice after a restart
  - Stop, New chat and closing the window each closing the connection to Ollama
  - text split in the middle of a line or an accented character
  - `window.guac` exposing only the three functions
- The chat with its menu still fits in 319 px, the narrowest it gets.
- With real Ollama, I have sent a message, asked a follow-up, stopped a reply, retried after quitting Ollama, and checked light and dark in screenshots. This was done in the app with `gemma3:270m`, because memory was short. `gemma4:e2b-it-qat` has been tried through the Ollama client but not yet in the app.

## Known limits
- In a long conversation the model forgets the beginning, and nothing on screen says so.
- Replies may contain Markdown symbols, since small models often ignore the plain text instruction. `gemma3:270m` did.
- Closing the window still clears the conversation.
- `gemma4:12b` runs on a different engine inside Ollama (MLX). Stopping and long conversations have not been tried on it.

## Not in this version
- Cloud models, downloading models from inside Guac, starting Ollama automatically, Markdown, saved chats, attachments, tools, showing the model's thinking, and the Settings page.
