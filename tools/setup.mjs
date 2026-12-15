// Makes a fresh copy of the workshop kit ready to work in. Run it from the root:
//
//   node tools/setup.mjs                      asks for the name and the emails,
//                                             in a terminal
//   node tools/setup.mjs <name> [--email a@b.no] [--email c@d.no] [--no-start]
//                                             asks nothing, for jobs and scripts
//
// 1. Makes the name valid (lower case, æ/ø/å to ae/o/a, spaces and
//    underscores to hyphens, other characters dropped, at most 35 characters)
//    and sets it in app/src/lib/project.ts, app/supabase/config.toml
//    (project_id) and app/package.json (name).
// 2. Adds the emails to app/dev-access.txt, one per line, without duplicates.
// 3. Runs `pnpm install` in app/.
// 4. Commits the name, if it changed, as "Navngi prosjektet".
// 5. Prints what is missing on this machine, each with the command to fix it:
//    Node 22.17 or newer, pnpm, devtunnel (installed and logged in) and Claude
//    Code. A Node that is new enough but not the major in app/.node-version
//    (the one the kit is tried on) gets one line saying so.
// 6. Starts the app (`pnpm start`) when it can, unless told not to; asked
//    first in a terminal.
//
// Everything it prints for the person is in Norwegian. It can be run again
// without harm.

import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const app = join(root, "app");

const EXAMPLE = "node tools/setup.mjs matpakke";

/** The name made valid: lower-case letters, digits and single hyphens, at most 35 characters. */
function validName(raw) {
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

const looksLikeEmail = (text) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);

// The arguments: the words before the options are the name, so an unquoted
// name with spaces works too.
const words = [];
const emails = [];
let noStart = false;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const arg = argv[i];
  if (arg === "--no-start") noStart = true;
  else if (arg === "--email") emails.push(argv[++i] ?? "");
  else if (arg.startsWith("--email="))
    emails.push(arg.slice("--email=".length));
  else words.push(arg);
}
for (const email of emails) {
  if (!looksLikeEmail(email.trim())) {
    console.error(
      `«${email}» ser ikke ut som en e-post. Eksempel: --email kari@example.no`,
    );
    process.exit(1);
  }
}

const asking = words.length === 0;
if (asking && !process.stdin.isTTY) {
  console.error(`Mangler prosjektnavn. Kjør: ${EXAMPLE}`);
  process.exit(1);
}

/** A question-asker on the terminal; close it before anything else uses the terminal. */
function questions() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  // Ctrl+C during a question stops the setup.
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

const q = asking ? questions() : undefined;

// 1. The name.

let name;
if (asking) {
  name = await q.ask("Hva skal prosjektet hete?", (answer) => {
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
} else {
  const raw = words.join(" ");
  name = validName(raw);
  if (!name) {
    console.error(
      `Navnet «${raw}» har ingen bokstaver eller sifre som kan brukes. Eksempel: ${EXAMPLE}`,
    );
    process.exit(1);
  }
  console.log(
    name === raw
      ? `Prosjektet heter ${name}.`
      : `Prosjektet heter ${name} (fra «${raw}»).`,
  );
}

// 2. The emails.

if (asking && emails.length === 0) {
  emails.push(
    await q.ask("Hva er e-posten din?", (answer) => {
      if (looksLikeEmail(answer)) return answer;
      console.log(
        "  Skriv e-posten du vil logge inn med, for eksempel kari@example.no.",
      );
      return undefined;
    }),
  );
  const partner = await q.ask(
    "E-posten til makkeren din? (Enter for å hoppe over)",
    (answer) => {
      if (answer === "" || looksLikeEmail(answer)) return answer;
      console.log(
        "  Det ser ikke ut som en e-post. Trykk Enter for å hoppe over.",
      );
      return undefined;
    },
  );
  if (partner) emails.push(partner);
}
q?.close();

/** Replaces the first match of `pattern` in the file with `replacement`; says whether it changed. */
function setIn(file, pattern, replacement) {
  const path = join(app, file);
  const before = readFileSync(path, "utf8");
  if (!pattern.test(before))
    throw new Error(`Found no project name to set in app/${file}`);
  const after = before.replace(pattern, replacement);
  if (after === before) return false;
  writeFileSync(path, after);
  return true;
}

setIn("src/lib/project.ts", /(projectName\s*=\s*)'[^']*'/, `$1'${name}'`);
setIn(
  "supabase/config.toml",
  /^project_id = "[^"]*"/m,
  `project_id = "${name}"`,
);
setIn("package.json", /^(\t"name": )"[^"]*"/m, `$1"${name}"`);

/** Adds the emails to app/dev-access.txt (ignored by git); returns the ones that were new. */
function addAccess(list) {
  const path = join(app, "dev-access.txt");
  const text = existsSync(path)
    ? readFileSync(path, "utf8")
    : "# Én e-post per linje. # starter en kommentar.\n";
  const known = new Set(
    text
      .split("\n")
      .map((line) => line.replace(/#.*/, "").trim().toLowerCase())
      .filter(Boolean),
  );
  const added = [];
  for (const email of list.map((e) => e.trim().toLowerCase())) {
    if (known.has(email)) continue;
    known.add(email);
    added.push(email);
  }
  if (added.length || !existsSync(path)) {
    const base = text === "" || text.endsWith("\n") ? text : `${text}\n`;
    writeFileSync(path, base + added.map((email) => `${email}\n`).join(""));
  }
  return added;
}

if (emails.length) {
  const added = addAccess(emails);
  console.log(
    added.length
      ? `La til ${added.join(" og ")} i app/dev-access.txt.`
      : "E-posten står allerede i app/dev-access.txt.",
  );
}
// 3. What the machine has, and the install.

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", ...options });
  return {
    ok: !result.error && result.status === 0,
    missing: Boolean(result.error),
    out: result.stdout ?? "",
    err: result.stderr ?? "",
  };
}

const missing = [];

// The floor is SvelteKit's own; app/.node-version is the major the kit is tried on.
const floor = [22, 17];
const wanted = readFileSync(join(app, ".node-version"), "utf8").trim();
const current = process.versions.node;
const [major, minor] = current.split(".").map(Number);
const nodeOk = major > floor[0] || (major === floor[0] && minor >= floor[1]);
if (!nodeOk) {
  const nvm = existsSync(join(homedir(), ".nvm", "nvm.sh"));
  missing.push([
    `Node ${floor.join(".")} eller nyere (dette er Node ${current}; ${wanted} anbefales)`,
    nvm
      ? `nvm install ${wanted} && nvm use ${wanted} && nvm alias default ${wanted}`
      : `curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash && source ~/.nvm/nvm.sh && nvm install ${wanted} && nvm use ${wanted} && nvm alias default ${wanted}`,
  ]);
} else if (major !== Number(wanted.split(".")[0])) {
  console.log(
    `Kitet er prøvd på Node ${wanted}. Dette er Node ${current}, som skal gå fint.`,
  );
}

const pnpmOk = run("pnpm", ["-v"]).ok;
if (!pnpmOk) {
  const version = JSON.parse(
    readFileSync(join(app, "package.json"), "utf8"),
  ).packageManager?.split("@")[1];
  missing.push(["pnpm", `npm install -g pnpm${version ? `@${version}` : ""}`]);
}

const tunnelUser = run("devtunnel", ["user", "show"]);
if (tunnelUser.missing) {
  missing.push([
    "devtunnel",
    "brew install --cask devtunnel && devtunnel user login -g",
  ]);
} else if (!tunnelUser.ok || !/Logged in as/i.test(tunnelUser.out)) {
  missing.push(["Innlogging i devtunnel", "devtunnel user login -g"]);
}

if (!run("claude", ["--version"]).ok) {
  missing.push([
    "Claude Code (claude)",
    "curl -fsSL https://claude.ai/install.sh | bash",
  ]);
}

// engineStrict makes pnpm refuse a Node below 22.17, so the install waits for both.
let installed = false;
if (nodeOk && pnpmOk) {
  console.log(
    "\nInstallerer avhengighetene i app/. Det tar litt tid første gang …",
  );
  const install = spawnSync("pnpm", ["install"], {
    cwd: app,
    stdio: "inherit",
  });
  installed = install.status === 0;
  if (!installed)
    missing.push([
      "Installasjonen feilet (se feilen over)",
      "cd app && pnpm install",
    ]);
} else {
  console.log(
    "\nHoppet over installasjonen: ordne Node og pnpm først, og kjør dette igjen.",
  );
}

// 4. The name is three changed files. Committed now, it does not end up in the
// first commit a job makes. Only these files are committed.
const named = [
  "app/src/lib/project.ts",
  "app/supabase/config.toml",
  "app/package.json",
];
const uncommitted = run("git", ["status", "--porcelain", "--", ...named], {
  cwd: root,
}).out.trim();
if (uncommitted) {
  const commit = run(
    "git",
    ["commit", "-m", "Navngi prosjektet", "--", ...named],
    { cwd: root },
  );
  if (commit.ok) {
    console.log(`\nNavnet er lagret i git: «Navngi prosjektet».`);
  } else if (/user\.(name|email)|identity/i.test(commit.err)) {
    missing.push([
      "Navn og e-post i git",
      'git config --global user.name "Ditt Navn" && git config --global user.email din@epost.no',
    ]);
  } else {
    missing.push([
      `Fikk ikke lagret navnet i git: ${commit.err.trim().split("\n")[0]}`,
      'git commit -am "Navngi prosjektet"',
    ]);
  }
}

// 5. What is missing.

console.log("");
if (missing.length) {
  console.log(
    "Dette mangler på maskinen. Kjør hver kommando, og så dette skriptet igjen:",
  );
  for (const [what, fix] of missing) console.log(`\n  ${what}\n    ${fix}`);
  console.log(`\n  node tools/setup.mjs ${name}`);
  process.exitCode = 1;
} else {
  console.log("Ingenting mangler.");
}

// 6. Start, or say how to.

const canStart = installed;
let start = canStart && !noStart;
if (start && asking) {
  const q = questions();
  start = await q.ask("\nStarte appen nå? (J/n)", (answer) => {
    if (/^(j|ja|y|yes)?$/i.test(answer)) return true;
    if (/^(n|nei|no)$/i.test(answer)) return false;
    return undefined;
  });
  q.close();
}

if (start) {
  console.log("");
  // The same as `pnpm start`. Ctrl+C reaches the app, which stops itself and
  // says the database still runs; this waits for it.
  process.on("SIGINT", () => {});
  process.on("SIGTERM", () => {});
  const child = spawn(process.execPath, [join(app, "scripts", "start.mjs")], {
    cwd: app,
    stdio: "inherit",
  });
  child.on("exit", (code) => process.exit(code ?? 0));
} else if (canStart) {
  console.log(`
Slik kjører du appen, fra denne mappen:

  pnpm start    starter databasen og appen på http://localhost:5173
  pnpm tunnel   åpner appen for en tester gjennom tunnelen
  pnpm stop     stopper alt

Neste steg: lag et prosjekt i Claude-appen på Macen, koble til denne mappen, og lim inn playbook/chat.md i prosjektets instruksjoner (kopier den med: pbcopy < playbook/chat.md).`);
}
