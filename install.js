#!/usr/bin/env node
/**
 * dsh-delete-session-plugin installer.
 *
 * Adds a "Delete session" item to the three-dot menu of every session in the
 * DeepSeek Harness sidebar. It works by replacing five compiled bundle files
 * inside an installed `@deepseek-ai/dsh` (0.1.0-rc.6) package tree with the
 * pre-patched copies shipped under `./patched`.
 *
 * Usage:
 *   node install.js                  # auto-detect the DSH install, back up, patch
 *   node install.js --root <dir>     # patch a specific @deepseek-ai directory
 *   node install.js --revert         # restore the backups taken on install
 *   node install.js --check          # only report whether targets are patched
 *
 * After a successful install you MUST:
 *   1. restart the `dsh` host process, and
 *   2. refresh the web page at http://127.0.0.1:3080.
 */

"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");

/** Files shipped under ./patched, expressed relative to the @deepseek-ai dir. */
const FILES = [
  "dsh-workspace/lib/index.js",
  "dsh-host-apiproxy/lib/index.js",
  "dsh-client-connection/lib/client.js",
  "dsh-client-runtime/lib/client.js",
  "dsh-client-ui-workspace/lib/client.js",
];

const BACKUP_DIR = ".dsh-delete-session-backup";

function log(msg) {
  process.stdout.write(msg + "\n");
}

function warn(msg) {
  process.stderr.write("! " + msg + "\n");
}

/** The directory that contains the shipped patched copies. */
function patchedRoot() {
  return path.join(__dirname, "patched", "@deepseek-ai");
}

/**
 * Resolve the `@deepseek-ai` directory to patch.
 * @param {string|undefined} explicit - value of --root, if supplied.
 * @returns {string} absolute path of the @deepseek-ai directory.
 */
function resolveDeepseekRoot(explicit) {
  const candidates = [];

  if (explicit) {
    candidates.push(explicit, path.join(explicit, "@deepseek-ai"), path.join(explicit, "node_modules", "@deepseek-ai"));
  }

  // npx cache locations (Windows and Unix).
  const home = os.homedir();
  const npxRoots = [
    path.join(home, "AppData", "Local", "npm-cache", "_npx"),
    path.join(home, "AppData", "Roaming", "npm-cache", "_npx"),
    path.join(home, ".npm", "_npx"),
  ];
  for (const npxRoot of npxRoots) {
    let entries = [];
    try {
      entries = fs.readdirSync(npxRoot);
    } catch {
      continue;
    }
    for (const entry of entries) {
      candidates.push(path.join(npxRoot, entry, "node_modules", "@deepseek-ai"));
    }
  }

  // Local node_modules, walking up from the current working directory.
  let dir = process.cwd();
  for (;;) {
    candidates.push(path.join(dir, "node_modules", "@deepseek-ai"));
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }

  // Prefer candidates where the five target files actually exist.
  for (const candidate of candidates) {
    if (looksLikeInstall(candidate)) return candidate;
  }
  return null;
}

function looksLikeInstall(root) {
  return FILES.every((rel) => fs.existsSync(path.join(root, rel)));
}

function listInstalls() {
  const home = os.homedir();
  const npxRoots = [
    path.join(home, "AppData", "Local", "npm-cache", "_npx"),
    path.join(home, "AppData", "Roaming", "npm-cache", "_npx"),
    path.join(home, ".npm", "_npx"),
  ];
  const out = [];
  for (const npxRoot of npxRoots) {
    let entries = [];
    try {
      entries = fs.readdirSync(npxRoot);
    } catch {
      continue;
    }
    for (const entry of entries) {
      const root = path.join(npxRoot, entry, "node_modules", "@deepseek-ai");
      if (looksLikeInstall(root)) out.push(root);
    }
  }
  return out;
}

/** Back up one target file before overwriting it. */
function backupOne(root, rel) {
  const target = path.join(root, rel);
  const backup = path.join(root, BACKUP_DIR, rel);
  fs.mkdirSync(path.dirname(backup), { recursive: true });
  fs.copyFileSync(target, backup);
  return backup;
}

function install(root) {
  const patchRoot = patchedRoot();
  for (const rel of FILES) {
    const target = path.join(root, rel);
    const source = path.join(patchRoot, rel);
    if (!fs.existsSync(source)) {
      warn(`missing patch file: ${source}`);
      continue;
    }
    if (!fs.existsSync(target)) {
      warn(`target not found, skipping: ${target}`);
      continue;
    }
    backupOne(root, rel);
    fs.copyFileSync(source, target);
    log(`patched ${rel}`);
  }
}

function revert(root) {
  let restored = 0;
  for (const rel of FILES) {
    const target = path.join(root, rel);
    const backup = path.join(root, BACKUP_DIR, rel);
    if (fs.existsSync(backup)) {
      fs.copyFileSync(backup, target);
      log(`restored ${rel}`);
      restored++;
    } else {
      warn(`no backup for ${rel}`);
    }
  }
  return restored;
}

function isPatched(root) {
  const patchRoot = patchedRoot();
  const results = FILES.map((rel) => {
    const target = path.join(root, rel);
    const source = path.join(patchRoot, rel);
    if (!fs.existsSync(target)) return { rel, state: "missing-target" };
    if (!fs.existsSync(source)) return { rel, state: "missing-patch" };
    const same = fs.readFileSync(target).equals(fs.readFileSync(source));
    return { rel, state: same ? "patched" : "unpatched" };
  });
  return results;
}

function parseArgs(argv) {
  const args = { root: undefined, revert: false, check: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--root" || a === "-r") {
      args.root = argv[++i];
    } else if (a === "--revert" || a === "-u") {
      args.revert = true;
    } else if (a === "--check") {
      args.check = true;
    } else if (a === "--help" || a === "-h") {
      args.help = true;
    }
  }
  return args;
}

function printHelp() {
  log(
    [
      "dsh-delete-session-plugin installer",
      "",
      "  node install.js [--root <dir>]   install (back up + patch)",
      "  node install.js --check          report patch state",
      "  node install.js --revert         restore backups",
      "  node install.js --help           show this help",
      "",
    ].join("\n"),
  );
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const root = resolveDeepseekRoot(args.root);
  if (root === null) {
    warn("could not locate an @deepseek-ai/dsh install.");
    warn("pass --root <path-to-@deepseek-ai> explicitly, e.g.:");
    warn('  node install.js --root "C:\\Users\\you\\AppData\\Local\\npm-cache\\_npx\\<hash>\\node_modules\\@deepseek-ai"');
    process.exitCode = 1;
    return;
  }
  log(`target: ${root}\n`);

  if (args.check) {
    for (const r of isPatched(root)) {
      log(`${r.state.padEnd(15)} ${r.rel}`);
    }
    return;
  }

  if (args.revert) {
    const n = revert(root);
    log(`\nreverted ${n} file(s). Restart dsh and refresh the page.`);
    return;
  }

  install(root);
  log("\nDone.");
  log("Next: restart the dsh host process, then refresh the web page.");
}

main();
