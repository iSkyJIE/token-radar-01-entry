// Token Radar entrypoint: read one snapshot, rank its protocols, and lay out
// everything the scorer needs — board.json, data.js, the dashboard, the
// screenshots, and a dossier that describes the whole output directory.
//
// Usage:
//   node main.ts [--input <snapshot.json | directory>] [--output <directory>]
//   --input defaults to /input (a directory means <dir>/snapshot.json).
//   --output defaults to $MAKEFUN_OUTPUT_DIR, then /output.
// The run is deterministic: the same snapshot always yields byte-identical
// files, because nothing here reads the clock, the environment, or chance.

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { buildRadar, boardIssue, dataScript, parseSnapshot } from "./lib/model.ts";
import { buildDossier } from "./vendor/makefun-board.ts";

// This file's own directory: dashboard/ and screenshots/ live next to it.
const HERE = path.dirname(fileURLToPath(import.meta.url));

const SNAPSHOT_FILENAME = "snapshot.json";
const MIN_SCREENSHOTS = 3;
const SCREENSHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

// Complain on stderr and stop with the given status.
function die(message: string, status: number): never {
  process.stderr.write(`${message}\n`);
  process.exit(status);
}

// Value of a `--flag value` or `--flag=value` argument, or undefined.
function flagValue(argv: string[], flag: string): string | undefined {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === flag) {
      return argv[i + 1];
    }
    if (arg.startsWith(`${flag}=`)) {
      return arg.slice(flag.length + 1);
    }
  }
  return undefined;
}

// A directory argument means the snapshot.json inside it; anything else is
// used as-is (and reported missing later if it is not there).
function snapshotFile(rawInput: string): string {
  if (fs.existsSync(rawInput) && fs.statSync(rawInput).isDirectory()) {
    return path.join(rawInput, SNAPSHOT_FILENAME);
  }
  return rawInput;
}

// Copy a directory's plain files into place, skipping dotfiles and anything
// that is not a regular file. Subdirectories are copied the same way.
function copyPlainTree(fromDir: string, toDir: string): void {
  fs.mkdirSync(toDir, { recursive: true });
  for (const entry of fs.readdirSync(fromDir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) {
      continue;
    }
    const src = path.join(fromDir, entry.name);
    const dst = path.join(toDir, entry.name);
    if (entry.isDirectory()) {
      copyPlainTree(src, dst);
    } else if (entry.isFile()) {
      fs.copyFileSync(src, dst);
    }
  }
}

// The screenshots this entry ships, by name, leaving dotfiles out.
function screenshotNames(shotDir: string): string[] {
  const names: string[] = [];
  for (const entry of fs.readdirSync(shotDir, { withFileTypes: true })) {
    if (!entry.name.startsWith(".") && entry.isFile()) {
      names.push(entry.name);
    }
  }
  return names.sort();
}

function main(): void {
  const argv = process.argv.slice(2);
  const rawInput = flagValue(argv, "--input") ?? "/input";
  const outDir =
    flagValue(argv, "--output") ?? process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

  const snapPath = snapshotFile(rawInput);
  if (!fs.existsSync(snapPath) || !fs.statSync(snapPath).isFile()) {
    die(`snapshot not found: ${snapPath}`, 2);
  }
  const snapshot = parseSnapshot(fs.readFileSync(snapPath, "utf8"));
  const { board, radar } = buildRadar(snapshot);

  const problem = boardIssue(board, snapshot);
  if (problem !== null) {
    die(`board issue: ${problem}`, 1);
  }

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "board.json"),
    `${JSON.stringify({ rows: board })}\n`,
    "utf8",
  );
  fs.writeFileSync(path.join(outDir, "data.js"), dataScript(radar), "utf8");

  copyPlainTree(path.join(HERE, "dashboard"), path.join(outDir, "dashboard"));

  const shots = screenshotNames(path.join(HERE, "screenshots"));
  if (shots.length < MIN_SCREENSHOTS) {
    die(`need at least ${MIN_SCREENSHOTS} screenshots, found ${shots.length}`, 1);
  }
  for (const name of shots) {
    if (!SCREENSHOT_NAME.test(name)) {
      die(`bad screenshot name: ${name}`, 1);
    }
  }
  copyPlainTree(path.join(HERE, "screenshots"), path.join(outDir, "screenshots"));

  const dossier = buildDossier(outDir, {
    text_max_bytes: 65536,
    screenshots: { max: 4, max_bytes: 524288 },
    dashboard: { max_files: 400, max_bytes: 4194304 },
  });
  fs.writeFileSync(path.join(outDir, "dossier.json"), dossier);

  process.stdout.write(
    `token radar: ${snapshot.protocols.length} protocols, ` +
      `${snapshot.watchlist.length} on the watchlist, ${board.length} board rows\n` +
      `wrote board.json, data.js, dashboard/, ${shots.length} screenshots, ` +
      `dossier.json to ${outDir}\n`,
  );
}

main();
