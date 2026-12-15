// Runs the local Supabase CLI, and says how: which CLI and which runtime.
// Usage: node scripts/db.mjs <start|stop|reset|test> [extra CLI args]
// After `start`, .env.local gets the local stack's values (see writeEnvLocal).
//
// The CLI is the one in app/node_modules/.bin, found by its path, so it is
// found however this is started (by pnpm, which puts .bin on PATH, or by
// `node` directly, which does not).
//
// The runtime is native (no Docker) on macOS and Windows, and Docker on a Mac
// with an Intel processor, where Supabase has no native build.
// SUPABASE_RUNTIME=native|docker|podman in the environment overrides it, also
// to try the Docker way, with its checks and messages, on another machine.
// Only `start` takes the runtime: the CLI keeps it with the stack, and stop,
// status, reset and test find the stack without it.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';

/** The environment the CLI runs with. */
export const supabaseEnv = { ...process.env, SUPABASE_EXPERIMENTAL_STACK: '1' };

/** Whether this is a Mac with an Intel processor. */
export const intelMac = process.platform === 'darwin' && process.arch === 'x64';

const RUNTIMES = ['native', 'docker', 'podman'];

/** The runtime local Supabase starts with: SUPABASE_RUNTIME, or what fits this machine. */
export function runtime() {
	const chosen = process.env.SUPABASE_RUNTIME?.trim().toLowerCase();
	if (chosen) {
		if (!RUNTIMES.includes(chosen)) {
			console.error(`SUPABASE_RUNTIME må være ${RUNTIMES.join(', ')}, ikke «${chosen}».`);
			process.exit(1);
		}
		return chosen;
	}
	return intelMac ? 'docker' : 'native';
}

export const DOCKER_ON_THIS_MACHINE = 'Denne maskinen kjører databasen i Docker.';
export const START_DOCKER = 'Start Docker Desktop, og kjør dette igjen.';
export const INSTALL_DOCKER = 'brew install --cask docker';

/** 'ready', 'missing' (no docker command) or 'stopped' (docker does not answer). */
export function dockerState() {
	const info = spawnSync('docker', ['info'], { stdio: 'ignore' });
	if (info.error) return 'missing';
	return info.status === 0 ? 'ready' : 'stopped';
}

/**
 * When the runtime is Docker and Docker does not answer: exits with what to
 * do, in Norwegian, before anything starts.
 */
export function requireDocker() {
	if (runtime() !== 'docker') return;
	const state = dockerState();
	if (state === 'ready') return;
	console.error(DOCKER_ON_THIS_MACHINE);
	if (state === 'missing')
		console.error(`Docker er ikke installert. Installer det med: ${INSTALL_DOCKER}`);
	console.error(START_DOCKER);
	process.exit(1);
}

/** The app's own CLI; `supabase` from PATH only if it is not installed. */
const binary = (() => {
	const own = join(appDir, 'node_modules', '.bin', isWindows ? 'supabase.cmd' : 'supabase');
	return existsSync(own) ? own : 'supabase';
})();

/**
 * The command, arguments and options to run the CLI with. On Windows the CLI
 * is supabase.cmd, which needs a shell: one command string there, since Node
 * deprecates an args array together with shell: true.
 */
export function supabase(args) {
	const options = { cwd: appDir, env: supabaseEnv, shell: isWindows };
	return isWindows ? [`"${binary}" ${args.join(' ')}`, [], options] : [binary, args, options];
}

/**
 * The local stacks the CLI knows, from `supabase stack list`: each with `id`,
 * `project_root` (the folder with its supabase/ folder) and `owner`, which is
 * 'reachable' while the stack runs. Empty when the list cannot be read.
 */
export function stackList() {
	const [command, args, options] = supabase(['stack', 'list', '--output-format', 'json']);
	const result = spawnSync(command, args, { ...options, encoding: 'utf8' });
	try {
		return JSON.parse(result.stdout).stacks ?? [];
	} catch {
		return [];
	}
}

const commands = {
	start: () => ['start', '--runtime', runtime()],
	stop: () => ['stop'],
	reset: () => ['db', 'reset'],
	test: () => ['test', 'db']
};

/** The names in .env.example, and where `supabase status` has their values (under `env`). */
const ENV_FROM_STATUS = {
	SUPABASE_URL: 'API_URL',
	SUPABASE_PUBLISHABLE_KEY: 'PUBLISHABLE_KEY',
	SUPABASE_SECRET_KEY: 'SECRET_KEY',
	DATABASE_URL: 'DB_URL'
};

/**
 * Sets the four names in .env.local from the running stack. A line for one of
 * them is replaced where it stands; every other line is left as it is. The
 * status holds the local keys, so nothing of it is printed.
 */
function writeEnvLocal() {
	const [command, args, options] = supabase(['status', '--output-format', 'json']);
	const result = spawnSync(command, args, { ...options, encoding: 'utf8' });
	if (result.status !== 0) throw new Error('`supabase status` failed');
	const status = JSON.parse(result.stdout).env ?? {};

	const values = Object.entries(ENV_FROM_STATUS).map(([name, from]) => {
		if (!status[from]) throw new Error(`\`supabase status\` has no ${from}`);
		return [name, status[from]];
	});

	const file = join(appDir, '.env.local');
	const lines = existsSync(file) ? readFileSync(file, 'utf8').split('\n') : [];
	if (lines.at(-1) === '') lines.pop();
	for (const [name, value] of values) {
		const at = lines.findIndex((line) => line.startsWith(`${name}=`));
		if (at === -1) lines.push(`${name}=${value}`);
		else lines[at] = `${name}=${value}`;
	}
	writeFileSync(file, lines.join('\n') + '\n');
	console.log(`.env.local: set ${values.map(([name]) => name).join(', ')}`);
}

function main() {
	const [name, ...extra] = process.argv.slice(2);
	const base = commands[name];
	if (!base) {
		console.error(`Usage: node scripts/db.mjs <${Object.keys(commands).join('|')}>`);
		process.exit(1);
	}
	if (name === 'start') requireDocker();

	const [command, args, options] = supabase([...base(), ...extra]);
	const child = spawn(command, args, { ...options, stdio: 'inherit' });

	child.on('error', (error) => {
		console.error(`Could not run the Supabase CLI: ${error.message}`);
		process.exit(1);
	});
	child.on('exit', (code, signal) => {
		const exitCode = code ?? (signal ? 1 : 0);
		if (exitCode === 0 && name === 'start') {
			try {
				writeEnvLocal();
			} catch (error) {
				console.error(`Could not write .env.local: ${error.message}`);
				process.exit(1);
			}
		}
		process.exit(exitCode);
	});
}

// Run as a script, not when run.mjs or tools/setup.mjs imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
