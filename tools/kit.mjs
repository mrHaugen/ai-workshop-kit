// What tools/setup.mjs and tools/create.mjs share. Node's own modules only:
// create.mjs runs as the package's bin, before anything is installed.

import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** The name made valid: lower-case letters, digits and single hyphens, at most 35 characters. */
export function validName(raw) {
  return raw
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 35)
    .replace(/-$/, "");
}

export const looksLikeEmail = (text) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);

/**
 * The arguments: the words before the options are the name, so an unquoted
 * name with spaces works too.
 */
export function parseArgs(argv) {
  const words = [];
  const emails = [];
  const flags = new Set();
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--email") emails.push(argv[++i] ?? "");
    else if (arg.startsWith("--email="))
      emails.push(arg.slice("--email=".length));
    else if (arg.startsWith("--")) flags.add(arg);
    else words.push(arg);
  }
  return { words, emails, flags };
}

/** A question-asker on the terminal; close it before anything else uses the terminal. */
export function questions() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  // Ctrl+C during a question stops the script.
  rl.on("SIGINT", () => {
    console.log("");
    process.exit(130);
  });
  // So does the end of the input (Ctrl+D), which would otherwise leave a question open.
  let closing = false;
  rl.on("close", () => {
    if (closing) return;
    console.log("");
    process.exit(1);
  });
  return {
    /** Asks until `accept` returns a value; `accept` returns undefined to ask again. */
    async ask(question, accept) {
      for (;;) {
        const answer = await rl.question(`${question} `);
        const value = accept(answer.trim());
        if (value !== undefined) return value;
      }
    },
    close() {
      closing = true;
      rl.close();
    },
  };
}

/** Asks for the project name until it has a valid one; returns the valid name. */
export function askName(q) {
  return q.ask("Hva skal prosjektet hete?", (answer) => {
    const valid = validName(answer);
    if (valid) {
      console.log(`  Navnet blir ${valid}.`);
      return valid;
    }
    if (answer)
      console.log(
        "  Navnet trenger minst én bokstav eller ett siffer, for eksempel matpakke.",
      );
    return undefined;
  });
}

/** The kit's own repository, from `repository` in the root package.json. */
export function kitRepository() {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const url = typeof pkg.repository === "string" ? pkg.repository : pkg.repository?.url;
  return url.replace(/^git\+/, "");
}

/** The page where the template button is. */
export function kitPage() {
  return kitRepository().replace(/\.git$/, "");
}

/** The url to clone the kit from: KIT_TEMPLATE_URL, for testing, or the repository. */
export function kitCloneUrl() {
  return process.env.KIT_TEMPLATE_URL || kitRepository();
}

/** One form for the ways to write the same repository: https, ssh, file:// or a path. */
function sameForm(url) {
  return url
    .trim()
    .replace(/^git\+/, "")
    .replace(/^file:\/\//, "")
    .replace(/^[a-z+]+:\/\/(?:[^@/]+@)?/i, "")
    .replace(/^[^@/]+@([^:/]+):/, "$1/")
    .replace(/\/+$/, "")
    .replace(/\.git$/, "")
    .toLowerCase();
}

/** Whether a remote url is the kit itself (the repository, or KIT_TEMPLATE_URL when set). */
export function isKit(url) {
  if (!url) return false;
  const kits = [kitRepository(), process.env.KIT_TEMPLATE_URL].filter(Boolean);
  return kits.some((kit) => sameForm(kit) === sameForm(url));
}

export const FIRST_COMMIT = "Start fra ai-workshop-kit";

const git = (dir, args) =>
  spawnSync("git", args, { cwd: dir, encoding: "utf8" });

/**
 * Whether git knows who commits; the fix when it does not. Checked before
 * anything is removed, so a missing name never leaves a folder without git.
 */
export function gitIdentity(dir) {
  const known = ["user.name", "user.email"].every(
    (key) => git(dir, ["config", key]).stdout?.trim(),
  );
  return known
    ? undefined
    : 'git config --global user.name "Ditt Navn" && git config --global user.email din@epost.no';
}

/**
 * Removes `.git`, starts a new history on `main` and commits everything as
 * the first commit. Returns undefined, or the first line of what failed.
 */
export function freshHistory(dir) {
  rmSync(join(dir, ".git"), { recursive: true, force: true });
  for (const args of [
    ["init", "-q", "-b", "main"],
    ["add", "-A"],
    ["commit", "-q", "-m", FIRST_COMMIT],
  ]) {
    const result = git(dir, args);
    if (result.error || result.status !== 0)
      return `git ${args[0]}: ${(result.stderr || String(result.error)).trim().split("\n")[0]}`;
  }
  return undefined;
}
