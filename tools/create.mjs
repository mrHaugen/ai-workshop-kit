#!/usr/bin/env node
// Makes a new project from the kit, with no repository to make first. What
// `npx --allow-git=all github:mrHaugen/ai-workshop-kit` runs (npm 12 fetches
// from git only with --allow-git; older npm takes the flag too):
//
//   npx --allow-git=all github:mrHaugen/ai-workshop-kit [name] [--email a@b.no] [--no-start]
//
// 1. Asks for the name unless it is given; the folder is the valid form of it.
// 2. Refuses if the folder exists and is not empty.
// 3. Clones the kit with git (npm leaves dot files out of what npx gets, so
//    nothing is copied from here). The url is `repository` in the root
//    package.json; KIT_TEMPLATE_URL overrides it, for testing.
// 4. Removes `.git` and starts a new history with one commit, «Start fra
//    ai-workshop-kit». If anything up to here fails, the folder goes too.
// 5. Runs `node tools/setup.mjs` in the folder with the terminal, so it asks
//    its own questions, and prints `cd <folder>` last.
//
// Node's own modules only, and Node 22.17 is enough.

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  askName,
  freshHistory,
  gitIdentity,
  kitCloneUrl,
  kitPage,
  parseArgs,
  questions,
  validName,
} from "./kit.mjs";

const EXAMPLE = "npx --allow-git=all github:mrHaugen/ai-workshop-kit matpakke";
const argv = process.argv.slice(2);
const { words } = parseArgs(argv);

// 1. The name, and the folder.

let name;
if (words.length) {
  name = validName(words.join(" "));
  if (!name) {
    console.error(
      `Navnet «${words.join(" ")}» har ingen bokstaver eller sifre som kan brukes. Eksempel: ${EXAMPLE}`,
    );
    process.exit(1);
  }
} else if (process.stdin.isTTY) {
  const q = questions();
  name = await askName(q);
  q.close();
} else {
  console.error(`Mangler prosjektnavn. Kjør: ${EXAMPLE}`);
  process.exit(1);
}

const folder = resolve(process.cwd(), name);
const existed = existsSync(folder);
if (existed && readdirSync(folder).length > 0) {
  console.error(
    `Mappen ${name} finnes allerede og er ikke tom. Velg et annet navn, eller kjør dette fra en annen mappe.`,
  );
  process.exit(1);
}

// 2. Git, and who commits, before anything is made.

if (spawnSync("git", ["--version"]).error) {
  console.error("Fant ikke git. Installer det med: xcode-select --install");
  process.exit(1);
}
const identity = gitIdentity(process.cwd());
if (identity) {
  console.error(`Git vet ikke hvem du er. Kjør: ${identity}`);
  process.exit(1);
}

/** Removes what this made, so a failed start leaves nothing behind. */
function undo() {
  rmSync(folder, { recursive: true, force: true });
  if (existed) mkdirSync(folder);
}

// 3. The kit, cloned.

/** The ways to clone: the url, and for GitHub over https also ssh, as npm itself tries. */
function cloneUrls(url) {
  const github = url.match(/^https:\/\/github\.com\/(.+?)(?:\.git)?\/?$/);
  return github ? [url, `git@github.com:${github[1]}.git`] : [url];
}

const url = kitCloneUrl();
console.log(`Henter kitet til ${name}/ …`);
let cloned = false;
for (const from of cloneUrls(url)) {
  // No password questions: a missing access fails at once, with the message below.
  const clone = spawnSync(
    "git",
    ["clone", "--quiet", "--depth", "1", from, folder],
    {
      stdio: ["inherit", "ignore", "pipe"],
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    },
  );
  if (clone.status === 0) {
    cloned = true;
    break;
  }
  undo();
}
if (!cloned) {
  console.error(`
Fikk ikke hentet kitet fra ${url}.
Sjekk at maskinen er på nett, og at git kan hente fra GitHub.

Den andre veien inn: åpne ${kitPage()}, trykk «Use this template», og følg README-en der.`);
  process.exit(1);
}

// 4. A history of its own.

const failed = freshHistory(folder);
if (failed) {
  undo();
  console.error(`Fikk ikke startet en ny historikk i git (${failed}).`);
  process.exit(1);
}
console.log("Laget mappen med en egen historikk i git: «Start fra ai-workshop-kit».\n");

// 5. The setup, in the new folder, with the terminal. The name is passed on,
// so it is not asked twice.

const setupArgs = words.length ? argv : [name, ...argv];
// Ctrl+C reaches the setup and the app it may start; this waits for them.
process.on("SIGINT", () => {});
process.on("SIGTERM", () => {});
const setup = spawn(
  process.execPath,
  [join(folder, "tools", "setup.mjs"), ...setupArgs],
  { cwd: folder, stdio: "inherit" },
);
setup.on("exit", (code) => {
  console.log(`\nProsjektet ligger i mappen ${name}. Gå dit med:\n\n  cd ${name}\n`);
  process.exit(code ?? 0);
});
