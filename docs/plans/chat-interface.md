# Guac chat interface

A working chat in the empty right side of the window. Replies come from a stand-in, not a model.

## Decided
- A canned reply streams in word by word. The model is chosen later and plugs in at one place.
- One conversation, not saved. A New chat button clears it.

## Defaults
- Your messages sit in a tinted bubble on the right. Replies are plain text across the column, which is at most 720 px wide and centered.
- Enter sends, Shift+Enter adds a line. Enter that confirms an input-method suggestion (Japanese, Chinese and so on) does not send.
- While a reply streams, Send becomes Stop. You can type the next message but not send it yet.
- A stopped reply keeps the text it had. A failed one shows an error and a Retry button.
- The view follows a streaming reply only if you are already at the bottom, so scrolling up to read is not interrupted.
- Replies show as plain text with line breaks. Markdown waits for the model, because it adds a dependency.
- No new packages.

## Steps
1. **Navigation** (`App.tsx`, `Sidebar.tsx`): move the selected item from the sidebar up to `App`, which shows the chat for Chats. Tasks and Settings stay blank.
2. **Stand-in** (`chat/reply.ts`): one function, `streamReply(messages, signal)`, that yields pieces of text and stops when the signal aborts. Sending `/fail` makes it fail once, so both the error and a successful retry can be tried and tested.
3. **Chat state** (`chat/useChat.ts`): the messages, the unsent draft, and send, stop, retry and new chat. `App` calls it, so the conversation and draft survive a visit to Tasks. New chat also cancels a reply in progress, and late text from it is dropped. It keeps the unsent draft.
4. **Message list** (`chat/MessageList.tsx`): messages, the empty state, the error row and the scroll behavior. Message text can be selected and copied, which the shell currently turns off everywhere.
5. **Composer** (`chat/Composer.tsx`): a text box that grows with its content up to about 8 lines, then scrolls. It has focus at launch and after New chat.
6. **Chat view** (`chat/Chat.tsx`): puts the two together, with New chat at the right of the top strip. The rest of the strip still drags the window.
7. **Styling** (`styles.css`): the existing color variables in light and dark, plus one new color for errors.
8. **Tests**: move the app-launch setup out of `shell.spec.ts` into a shared file, update the test that expects an empty right side, and add `chat.spec.ts`.
9. **README**: describe the chat and say that replies are canned.

New files go in `src/renderer/src/chat/`. The main process, permissions and content security policy do not change.

## Done when
- `pnpm typecheck` and `pnpm test` pass, with tests for: send, Shift+Enter, blank messages refused, stop, fail and retry, new chat during a reply, switching to Tasks and back, and scrolling up during a reply.
- The chat fits at the minimum window size with the sidebar at its widest, which leaves it 319 px.
- Light and dark both look right in screenshots of the running app.

## Known limit
- Closing the window clears the conversation, even though the app stays in the Dock. Reloading the window does too. Saving chats would fix both.

## Not in this version
- A real model, saved chats, a chat list, Markdown, attachments, editing sent messages, Tasks and Settings.

## For the model later
- The page is blocked from the network and should stay that way. A real model would run through the main process with a small preload script, and `streamReply` would call that instead.
