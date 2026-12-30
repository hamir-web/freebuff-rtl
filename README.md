# Freebuff Persian RTL

Automatic right-to-left layout for Persian (and other RTL) text inside **Freebuff Desktop**, with the Vazirmatn font embedded.

- Persian paragraphs, chat bubbles, lists, tables and sidebar labels are aligned right.
- Code, paths and English identifiers stay left-to-right inside Persian sentences.
- English UI text keeps its original left alignment and layout — containers are never mirrored; only Persian text elements get `dir="rtl"`.
- Sidebar: only the Persian title itself is right-aligned, the time marker stays on the right (LTR row), and the title's fade is mirrored to the left so Persian letters are not cut.
- Works for both the local app shell (`127.0.0.1`) and the hosted UI at `https://freebuff.com`.
- **Developer:** Hadi Mirdamadi — **Version:** 1.0.0 — **Website:** [hamirweb.ir](https://hamirweb.ir)

## How it works

Freebuff Desktop is an Electron app whose shell uses `app.asar` and whose UI is served locally (and/or hosted at `freebuff.com`). The installer:

1. Copies the runtime assets (`rtl-core.js`, `content.js`, `content.css`, `fonts.css`, `dump-dom.js`, `rtl-inject.cjs`) into Freebuff's user-data folder:
   - Windows: `%APPDATA%\Freebuff\freebuff-rtl\`
2. Adds one `require("./rtl-inject.cjs")` line to the top of `electron/main.cjs` inside `app.asar`, stores the hook next to it, and hooks `appOrigin` for the hosted window.
3. Keeps a backup of the untouched archive at `freebuff-rtl/backup/app.asar.original`.

At runtime `rtl-inject.cjs` listens for app windows, injects the stylesheet with `webContents.insertCSS(..., { cssOrigin: "user" })`, and runs `rtl-core.js` + `content.js`. No network request is made; everything runs locally.

### Direction rule

A text is laid out RTL when the number of Persian/Arabic letters is **greater than or equal to** the number of Latin letters, otherwise LTR. Direction is applied to the text element itself, never to a layout container. `pre`, `code`, `kbd`, `samp`, `math`, `.katex` and code editors (Monaco, CodeMirror, Ace) are skipped; inside a Persian block, code/math are forced back to `direction: ltr; unicode-bidi: isolate`.

### Safety

- Before the first patch, `app.asar` is copied to `<userData>/freebuff-rtl/backup/app.asar.original` (plus a timestamped backup on every re-install).
- The patched archive is built in a temporary folder, verified by re-reading its header, and swapped in. If any step fails, the installation is left untouched.
- No network calls, no telemetry, no storage: the script reads nothing and writes nothing on disk except the payload and backup. The two optional flag files (`reload.flag`, `dump.flag`) are only touched when someone creates them by hand.

## Install (Windows)

Requirements: Freebuff Desktop, Node.js 18+.

1. Close Freebuff.
2. Run `install.cmd` (or `node scripts/install.mjs install`).
3. Freebuff restarts with the patch applied.

After a Freebuff update, re-run `install.cmd` to re-apply the patch.

## Uninstall

Run `uninstall.cmd` (or `node scripts/install.mjs restore`) to restore the original `app.asar` from backup.

## Development

```bash
node --test test/rtl-core.test.mjs
```
