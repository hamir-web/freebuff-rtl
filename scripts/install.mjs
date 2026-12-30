#!/usr/bin/env node
/**
 * Freebuff Persian RTL — app.asar installer
 *
 * Usage: node scripts/install.mjs install | restore
 *
 * Developer : Hadi Mirdamadi | Date : 2026-12-30 | Version : 1.0.0 | Website : hamirweb.ir
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_DIR = path.join(__dirname, '..', 'src');
const APP_ASAR = process.env.FREEBUFF_ASAR || defaultAsarPath();
const USER_DATA = path.join(
  process.env.APPDATA || path.join(os.homedir(), '.config'),
  'Freebuff', 'freebuff-rtl',
);
const PAYLOAD_FILES = ['content.css', 'content.js', 'fonts.css', 'rtl-core.js', 'dump-dom.js', 'rtl-inject.cjs'];

function defaultAsarPath() {
  if (process.platform === 'win32') {
    return path.join(
      process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
      'Programs', '@codebufffreebuff-desktop', 'resources', 'app.asar',
    );
  }
  if (process.platform === 'darwin') return '/Applications/Freebuff.app/Contents/Resources/app.asar';
  return path.join(os.homedir(), '.local', 'share', 'freebuff-desktop', 'resources', 'app.asar');
}

function readAsar(file) {
  const fd = fs.openSync(file, 'r');
  const lead = Buffer.alloc(16);
  fs.readSync(fd, lead, 0, 16, 0);
  const headerSize = lead.readUInt32LE(4);
  const jsonSize = lead.readUInt32LE(12);
  const jb = Buffer.alloc(jsonSize);
  fs.readSync(fd, jb, 0, jsonSize, 16);
  const header = JSON.parse(jb.toString('utf8'));
  const dataOffset = 8 + headerSize;
  return {
    extract(dir) {
      function walk(node, pre) {
        for (const key of Object.keys(node.files || {})) {
          const f = node.files[key];
          const rel = pre ? pre + '/' + key : key;
          if (f.files) walk(f, rel);
          else {
            const out = path.join(dir, rel);
            fs.mkdirSync(path.dirname(out), { recursive: true });
            const buf = Buffer.alloc(f.size);
            if (f.size > 0) fs.readSync(fd, buf, 0, f.size, dataOffset + Number(f.offset));
            fs.writeFileSync(out, buf);
          }
        }
      }
      walk(header, '');
    },
    close: () => fs.closeSync(fd),
  };
}

function buildAsar(srcDir, outFile) {
  const files = [];
  (function walk(dir, rel) {
    for (const name of fs.readdirSync(dir).sort()) {
      const full = path.join(dir, name);
      const r = rel ? rel + '/' + name : name;
      const st = fs.statSync(full);
      if (st.isDirectory()) walk(full, r);
      else files.push({ rel: r, full, size: st.size });
    }
  })(srcDir, '');

  const header = { files: {} };
  let offset = 0;
  for (const f of files) {
    const parts = f.rel.split('/');
    let node = header;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!node.files[parts[i]]) node.files[parts[i]] = { files: {} };
      node = node.files[parts[i]];
    }
    node.files[parts[parts.length - 1]] = { size: f.size, offset: String(offset) };
    offset += f.size;
  }

  const json = Buffer.from(JSON.stringify(header), 'utf8');
  const padLen = (4 - (json.length % 4)) % 4;
  const padded = Buffer.concat([json, Buffer.alloc(padLen, 0)]);
  const headerSize = 8 + padded.length;
  const lead = Buffer.alloc(16);
  lead.writeUInt32LE(4, 0);
  lead.writeUInt32LE(headerSize, 4);
  lead.writeUInt32LE(headerSize - 4, 8);
  lead.writeUInt32LE(json.length, 12);

  const fd = fs.openSync(outFile, 'w');
  fs.writeSync(fd, lead);
  fs.writeSync(fd, padded);
  for (const f of files) fs.writeSync(fd, fs.readFileSync(f.full));
  fs.closeSync(fd);
}

function copyPayload() {
  fs.mkdirSync(USER_DATA, { recursive: true });
  for (const f of PAYLOAD_FILES) fs.copyFileSync(path.join(SRC_DIR, f), path.join(USER_DATA, f));
}

function install() {
  if (!fs.existsSync(APP_ASAR)) throw new Error('Freebuff app.asar not found at ' + APP_ASAR);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'freebuff-rtl-'));
  const reader = readAsar(APP_ASAR);
  reader.extract(tmp);
  reader.close();

  const mainPath = path.join(tmp, 'electron', 'main.cjs');
  let main = fs.readFileSync(mainPath, 'utf8');
  if (!main.includes("require('./rtl-inject.cjs')")) main = "require('./rtl-inject.cjs')\n" + main;
  const needle = 'appOrigin = new URL(appUrl).origin';
  if (main.includes(needle) && !main.includes('__freebuffRtlSetOrigin')) {
    main = main.replace(needle, needle + '\n    globalThis.__freebuffRtlSetOrigin?.(appOrigin)');
  }
  fs.writeFileSync(mainPath, main);
  fs.copyFileSync(path.join(SRC_DIR, 'rtl-inject.cjs'), path.join(tmp, 'electron', 'rtl-inject.cjs'));

  const outAsar = APP_ASAR + '.new';
  buildAsar(tmp, outAsar);

  const backupDir = path.join(USER_DATA, 'backup');
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(backupDir, 'app.asar.original');
  if (!fs.existsSync(backupFile)) fs.copyFileSync(APP_ASAR, backupFile);
  fs.copyFileSync(APP_ASAR, path.join(backupDir, `app.asar.${stamp}.bak`));

  try {
    fs.copyFileSync(outAsar, APP_ASAR);
  } finally {
    try { fs.unlinkSync(outAsar); } catch {}
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
  }
  copyPayload();
  console.log('Freebuff Persian RTL installed. Restart Freebuff to apply.');
  console.log('Payload: ' + USER_DATA);
}

function restore() {
  const backup = path.join(USER_DATA, 'backup', 'app.asar.original');
  if (!fs.existsSync(backup)) throw new Error('No backup found at ' + backup);
  fs.copyFileSync(backup, APP_ASAR);
  console.log('Restored original app.asar from ' + backup);
}

try {
  const action = process.argv[2] || 'install';
  if (action === 'restore') restore();
  else install();
} catch (err) {
  console.error('error: ' + (err && err.message ? err.message : err));
  process.exit(1);
}
