// Makes a fresh copy of the workshop kit ready to work in. Run it from the root:
//
//   node tools/setup.mjs <name>
//
// 1. Sets the project name (lower-case letters, digits and hyphens) in
//    app/src/lib/project.ts, app/supabase/config.toml (project_id) and
//    app/package.json (name).
// 2. Runs `pnpm install` in app/.
// 3. Prints what is missing on this machine, each with the command to fix it:
//    Node 22.17 or newer, pnpm, devtunnel (installed and logged in) and Claude
//    Code. A Node that is new enough but not the major in app/.node-version
//    (the one the kit is tried on) gets one line saying so, and the install goes on. When nothing is missing and the name is not
//    committed yet, it prints the command that commits it.
//
// It can be run again without harm: a name that is already set is left as it is.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, 'app');

const name = process.argv[2];
if (!name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 35) {
	console.error('Usage: node tools/setup.mjs <name>');
	console.error(
		'The name has lower-case letters, digits and single hyphens, at most 35 characters. Example: node tools/setup.mjs matpakke'
	);
	process.exit(1);
}

// 1. The name.

/** Replaces the first match of `pattern` in the file with `replacement`; says whether it changed. */
function setIn(file, pattern, replacement) {
	const path = join(app, file);
	const before = readFileSync(path, 'utf8');
	if (!pattern.test(before)) throw new Error(`Found no project name to set in app/${file}`);
	const after = before.replace(pattern, replacement);
	if (after === before) return false;
	writeFileSync(path, after);
	return true;
}

const changed = [
	setIn('src/lib/project.ts', /(projectName\s*=\s*)'[^']*'/, `$1'${name}'`) && 'src/lib/project.ts',
	setIn('supabase/config.toml', /^project_id = "[^"]*"/m, `project_id = "${name}"`) &&
		'supabase/config.toml',
	setIn('package.json', /^(\t"name": )"[^"]*"/m, `$1"${name}"`) && 'package.json'
].filter(Boolean);

console.log(
	changed.length
		? `Project name set to ${name} in app/${changed.join(', app/')}.`
		: `Project name is already ${name}.`
);

// 2. What the machine has.

function run(command, args, options = {}) {
	const result = spawnSync(command, args, { encoding: 'utf8', ...options });
	return { ok: !result.error && result.status === 0, missing: Boolean(result.error), out: result.stdout ?? '' };
}

const missing = [];

// The floor is SvelteKit's own; app/.node-version is the major the kit is tried on.
const floor = [22, 17];
const wanted = readFileSync(join(app, '.node-version'), 'utf8').trim();
const current = process.versions.node;
const [major, minor] = current.split('.').map(Number);
const nodeOk = major > floor[0] || (major === floor[0] && minor >= floor[1]);
if (!nodeOk) {
	const nvm = existsSync(join(homedir(), '.nvm', 'nvm.sh'));
	missing.push([
		`Node ${floor.join('.')} or newer (this is Node ${current}; ${wanted} is recommended)`,
		nvm
			? `nvm install ${wanted} && nvm use ${wanted} && nvm alias default ${wanted}`
			: `curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash && source ~/.nvm/nvm.sh && nvm install ${wanted} && nvm use ${wanted} && nvm alias default ${wanted}`
	]);
} else if (major !== Number(wanted.split('.')[0])) {
	console.log(`The kit is tried on Node ${wanted}; this is Node ${current}, which should work.`);
}

const pnpmOk = run('pnpm', ['-v']).ok;
if (!pnpmOk) {
	const version = JSON.parse(readFileSync(join(app, 'package.json'), 'utf8')).packageManager?.split('@')[1];
	missing.push(['pnpm', `npm install -g pnpm${version ? `@${version}` : ''}`]);
}

const tunnelUser = run('devtunnel', ['user', 'show']);
if (tunnelUser.missing) {
	missing.push(['devtunnel', 'brew install --cask devtunnel && devtunnel user login -g']);
} else if (!tunnelUser.ok || !/Logged in as/i.test(tunnelUser.out)) {
	missing.push(['devtunnel login', 'devtunnel user login -g']);
}

if (!run('claude', ['--version']).ok) {
	missing.push(['Claude Code (claude)', 'curl -fsSL https://claude.ai/install.sh | bash']);
}

// 3. Install, when Node and pnpm are right (engineStrict makes pnpm refuse a Node below 22.17).

if (nodeOk && pnpmOk) {
	console.log('\nRunning pnpm install in app/ …');
	const install = spawnSync('pnpm', ['install'], { cwd: app, stdio: 'inherit' });
	if (install.status !== 0) missing.push(['pnpm install failed', 'cd app && pnpm install']);
} else {
	console.log('\nSkipped pnpm install in app/: fix Node and pnpm first, then run this again.');
}

// The name is three changed files. Committed now, it does not end up in the
// first commit a job makes.
const named = ['app/src/lib/project.ts', 'app/supabase/config.toml', 'app/package.json'];
const uncommitted = run('git', ['status', '--porcelain', '--', ...named], { cwd: root }).out.trim();

console.log('');
if (missing.length === 0) {
	if (uncommitted) console.log(`Commit the name: git commit -am "Navngi prosjektet"`);
	console.log('Nothing is missing. Next: pnpm db:start, then pnpm dev.');
} else {
	console.log('Missing on this machine. Run each command, then run this again:');
	for (const [what, fix] of missing) console.log(`\n  ${what}\n    ${fix}`);
	console.log(`\n  node tools/setup.mjs ${name}`);
	process.exitCode = 1;
}
