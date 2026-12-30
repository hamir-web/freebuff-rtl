/**
 * Freebuff Persian RTL — Electron injection hook
 *
 * Required at the top of Freebuff's main process (`electron/main.cjs`). Every
 * app window receives the stylesheet and the DOM script as soon as its DOM is
 * ready. Two tiny flag files let the RTL assets be reloaded live without
 * restarting Freebuff:
 *   reload.flag -> reload the app window (picks up new CSS/JS)
 *   dump.flag   -> run dump-dom.js and write the result to dom-dump.txt
 *
 * Developer : Hadi Mirdamadi
 * Date      : 2026-12-30
 * Version   : 1.0.0
 * Website   : hamirweb.ir
 */

const { app } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const PAYLOAD_FILES = {
  css: "content.css",
  fonts: "fonts.css",
  core: "rtl-core.js",
  content: "content.js",
  dumpScript: "dump-dom.js",
  dumpFlag: "dump.flag",
  dumpOutput: "dom-dump.txt",
  reloadFlag: "reload.flag",
  log: "inject.log",
};

let payloadDir = null;
let appOrigin = null;

globalThis.__freebuffRtlSetOrigin = function (origin) {
  appOrigin = origin;
};

function directory() {
  if (payloadDir) return payloadDir;
  try {
    payloadDir = path.join(app.getPath("userData"), "freebuff-rtl");
  } catch {
    payloadDir = path.join(process.env.APPDATA || "", "Freebuff", "freebuff-rtl");
  }
  return payloadDir;
}

function payloadPath(name) {
  return path.join(directory(), PAYLOAD_FILES[name]);
}

function log(message) {
  try {
    fs.appendFileSync(payloadPath("log"), "[" + new Date().toISOString() + "] " + message + "\n");
  } catch {}
}

let cachedPayload = null;
let cachedAt = 0;

function readPayload() {
  const now = Date.now();
  if (cachedPayload && now - cachedAt < 5000) return cachedPayload;

  try {
    let css = fs.readFileSync(payloadPath("css"), "utf8");
    if (fs.existsSync(payloadPath("fonts"))) {
      css += "\n" + fs.readFileSync(payloadPath("fonts"), "utf8");
    }

    const core = fs.readFileSync(payloadPath("core"), "utf8");
    const content = fs.readFileSync(payloadPath("content"), "utf8");
    cachedPayload = { css, js: core + "\n;\n" + content };
    cachedAt = now;
  } catch (error) {
    log("payload unavailable: " + (error && error.message));
    cachedPayload = null;
  }

  return cachedPayload;
}

function isAppUrl(rawUrl) {
  if (!rawUrl) return false;

  try {
    const url = new URL(rawUrl);
    if (url.protocol === "https:" && (url.hostname === "freebuff.com" || url.hostname.endsWith(".freebuff.com"))) {
      return true;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    if (appOrigin) return url.origin === appOrigin;
    return url.hostname === "127.0.0.1" || url.hostname === "localhost";
  } catch {
    return false;
  }
}

async function injectInto(webContents) {
  const url = webContents.getURL();
  if (!isAppUrl(url)) return;

  const payload = readPayload();
  if (!payload) return;

  try {
    await webContents.insertCSS(payload.css, { cssOrigin: "user" });
    await webContents.executeJavaScript(payload.js, true);
    log("injected main frame " + url.slice(0, 120));
  } catch (error) {
    log("main frame injection failed: " + (error && error.message));
  }

  try {
    const frames = webContents.mainFrame ? webContents.mainFrame.framesInSubtree : [];
    for (const frame of frames) {
      if (!frame || frame === webContents.mainFrame || !isAppUrl(frame.url)) continue;
      await frame.executeJavaScript(payload.js, true).catch(() => {});
    }
  } catch {}
}

const windows = new Set();

app.on("web-contents-created", (_event, webContents) => {
  windows.add(webContents);
  webContents.on("destroyed", () => windows.delete(webContents));
  webContents.on("dom-ready", () => {
    injectInto(webContents).catch((error) => log("injection failed: " + (error && error.message)));
  });
});

function appWindows() {
  const list = [];
  for (const webContents of windows) {
    try {
      if (!webContents.isDestroyed() && isAppUrl(webContents.getURL())) list.push(webContents);
    } catch {}
  }
  return list;
}

const watcher = setInterval(async () => {
  try {
    if (fs.existsSync(payloadPath("reloadFlag"))) {
      appWindows().forEach((webContents) => {
        try {
          webContents.reload();
        } catch {}
      });
      fs.rmSync(payloadPath("reloadFlag"), { force: true });
      log("reloaded app windows");
    }

    if (fs.existsSync(payloadPath("dumpFlag"))) {
      const script = fs.readFileSync(payloadPath("dumpScript"), "utf8");
      const results = [];
      for (const webContents of windows) {
        try {
          if (webContents.isDestroyed()) continue;
          const result = await webContents.executeJavaScript(script, true);
          results.push({ url: webContents.getURL(), title: webContents.getTitle(), type: webContents.getType(), result });
        } catch (error) {
          results.push({ url: webContents.getURL(), error: String(error && error.message) });
        }
      }
      fs.writeFileSync(payloadPath("dumpOutput"), JSON.stringify(results, null, 2), "utf8");
      log("dom dump written from " + results.length + " window(s)");
      fs.rmSync(payloadPath("dumpFlag"), { force: true });
    }
  } catch (error) {
    log("watcher error: " + (error && error.message));
  }
}, 1500);

if (watcher && typeof watcher.unref === "function") watcher.unref();
