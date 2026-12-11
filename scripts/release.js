#!/usr/bin/env node
const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const pkgPath = path.join(root, "package.json");
const lockPath = path.join(root, "package-lock.json");
const distDir = path.join(root, "dist");

const argv = process.argv.slice(2);
const buildOnly = argv.includes("--build-only");
const noGit = buildOnly || argv.includes("--no-git");
const noRelease = buildOnly || argv.includes("--no-release");
const versionArg = readFlag("--version");

function readFlag(name) {
  const i = argv.indexOf(name);
  if (i === -1) return null;
  const value = argv[i + 1];
  if (!value || value.startsWith("--")) fail(`${name} needs a value.`);
  return value;
}

function fail(message) {
  console.error(`release: ${message}`);
  process.exit(1);
}

function run(command, args) {
  console.log(`> ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32" && command.toLowerCase().endsWith(".cmd")
  });
  if (result.error) fail(result.error.message);
  if (result.status !== 0) fail(`${command} exited with code ${result.status}`);
}

function git(args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJson(file, value) {
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function bumpPatch(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) fail(`Unsupported version "${version}".`);
  return `${match[1]}.${match[2]}.${Number(match[3]) + 1}`;
}

function validateVersion(version) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) fail(`Invalid version "${version}".`);
}

function cleanDirectory(dir) {
  if (!fs.existsSync(dir)) return [];
  try {
    fs.rmSync(dir, { recursive: true, force: true });
    return [];
  } catch (_err) {
    const leftovers = [];
    for (const name of fs.readdirSync(dir)) {
      try {
        fs.rmSync(path.join(dir, name), { recursive: true, force: true });
      } catch (_) {
        leftovers.push(name);
      }
    }
    return leftovers;
  }
}

function pruneReleaseFiles(version) {
  if (!fs.existsSync(distDir)) return [];
  const keep = new Set([
    `Femboy-Client-Setup-${version}.exe`,
    `Femboy-Client-Setup-${version}.exe.blockmap`,
    `Femboy-Client-${version}-x64.exe`,
    "latest.yml",
    "builder-debug.yml",
    "win-unpacked"
  ]);
  const leftovers = [];
  for (const name of fs.readdirSync(distDir)) {
    if (keep.has(name)) continue;
    try {
      fs.rmSync(path.join(distDir, name), { recursive: true, force: true });
    } catch (_) {
      leftovers.push(name);
    }
  }
  return leftovers;
}

if (argv.includes("--clean-only")) {
  const version = readJson(pkgPath).version;
  const leftovers = pruneReleaseFiles(version);
  if (leftovers.length) {
    console.error(`release: still locked: ${leftovers.join(", ")}`);
    console.error("release: close the installer/app using them and run npm run clean:dist again.");
    process.exit(1);
  }
  console.log(`release: dist now contains only v${version} artifacts.`);
  process.exit(0);
}

const pkg = readJson(pkgPath);
const currentVersion = pkg.version;
const nextVersion = buildOnly ? currentVersion : versionArg || bumpPatch(currentVersion);
validateVersion(nextVersion);

if (!buildOnly && noGit === false) {
  const dirty = git(["status", "--porcelain", "--untracked-files=no"]);
  if (dirty) {
    fail("tracked files are dirty. commit them first, or run with --no-git.");
  }
}

if (!buildOnly && nextVersion === currentVersion) {
  fail("next version must differ from package.json. pass --version x.y.z to override.");
}

console.log(`release: ${buildOnly ? "building" : "releasing"} v${nextVersion}`);

if (!buildOnly) {
  pkg.version = nextVersion;
  writeJson(pkgPath, pkg);

  if (fs.existsSync(lockPath)) {
    const lock = readJson(lockPath);
    lock.version = nextVersion;
    if (lock.packages && lock.packages[""]) lock.packages[""].version = nextVersion;
    writeJson(lockPath, lock);
  }
}

const cleanLeftovers = cleanDirectory(distDir);
if (cleanLeftovers.length) {
  console.warn(`release: locked files left in dist: ${cleanLeftovers.join(", ")}`);
}

const builderCli = path.join(root, "node_modules", "electron-builder", "cli.js");
if (!fs.existsSync(builderCli)) fail("electron-builder is not installed. run npm install.");
run(process.execPath, [builderCli, "--win", "--publish", "never"]);

const pruneLeftovers = pruneReleaseFiles(nextVersion);
if (pruneLeftovers.length) {
  console.warn(`release: could not remove locked old files: ${pruneLeftovers.join(", ")}`);
  console.warn("release: close the installer/app using them, then run npm run clean:dist");
}

const setup = path.join(distDir, `Femboy-Client-Setup-${nextVersion}.exe`);
const blockmap = `${setup}.blockmap`;
const portable = path.join(distDir, `Femboy-Client-${nextVersion}-x64.exe`);
const latest = path.join(distDir, "latest.yml");
const assets = [setup, blockmap, portable, latest];

for (const file of assets) {
  if (!fs.existsSync(file)) fail(`missing build artifact: ${path.relative(root, file)}`);
}

console.log("release: clean build ready in dist/");
console.log(`release: installer -> ${path.relative(root, setup)}`);
console.log(`release: portable  -> ${path.relative(root, portable)}`);

if (buildOnly) process.exit(0);
if (noRelease) {
  console.log("release: skipped GitHub publish.");
  process.exit(0);
}

if (!noGit) {
  git(["add", "package.json", "package-lock.json"]);
  run("git", ["commit", "-m", `Release v${nextVersion}`]);
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
  run("git", ["push", "origin", branch]);
}

const notes = [
  `Femboy Client v${nextVersion}`,
  "",
  "- Windows installer and portable build.",
  "- Update metadata included for auto-update."
].join("\n");

run("gh", [
  "release",
  "create",
  `v${nextVersion}`,
  "--title",
  `Femboy Client v${nextVersion}`,
  "--notes",
  notes,
  setup,
  blockmap,
  portable,
  latest
]);

console.log(`release: published v${nextVersion}`);
