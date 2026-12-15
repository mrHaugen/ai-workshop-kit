// Shared by `pnpm start`, `pnpm tunnel` and `pnpm stop`: what runs, starting
// local Supabase when it does not, and running the app until it is stopped.
//
// What runs is kept in .run/<port>.json (ignored by git): the process ids of
// the command that runs the app (the runner), the app (vite) and the tunnel
// host. An id counts only while a live process has it and its command line is
// the one this repo started, so a stale file or a reused id is never stopped.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireDocker, supabase } from './db.mjs';

export const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const runDir = join(appDir, '.run');
const isWindows = process.platform === 'win32';

/** The app's vite, run by this node, so the app's process id is vite itself. */
export const vitePath = join(appDir, 'node_modules', 'vite', 'bin', 'vite.js');

export const DB_STILL_RUNS = 'Databasen kjører fortsatt. Stopp den med: pnpm stop';

/** Whether something accepts connections on the port, on IPv4 or IPv6 localhost. */
export async function listening(port) {
	const on = (host) =>
		new Promise((resolve) => {
			const socket = connect({ host, port });
			socket.once('connect', () => {
				socket.destroy();
				resolve(true);
			});
			socket.once('error', () => resolve(false));
		});
	return (await on('127.0.0.1')) || (await on('::1'));
}

/** The port's message when something this repo did not start holds it. */
export function portTaken(port) {
	return `Port ${port} er opptatt av et program som ikke ble startet med pnpm start eller pnpm tunnel (kanskje pnpm dev i en annen terminal). Stopp det, og kjør kommandoen igjen.`;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Whether the process id belongs to a live process whose command line holds
 * `match`. Windows has no `ps` here, so there only liveness is checked.
 */
export function alive(pid, match) {
	if (!Number.isInteger(pid) || pid <= 0) return false;
	try {
		process.kill(pid, 0);
	} catch (error) {
		if (error.code !== 'EPERM') return false;
	}
	if (isWindows) return true;
	const ps = spawnSync('ps', ['-p', String(pid), '-o', 'command='], { encoding: 'utf8' });
	return ps.status === 0 && ps.stdout.includes(match);
}

/** Sends SIGTERM, waits up to `ms`, then SIGKILL. True when it was running. */
export async function stopProcess(pid, match, ms = 8000) {
	if (!alive(pid, match)) return false;
	try {
		process.kill(pid, 'SIGTERM');
	} catch {
		return false;
	}
	for (let waited = 0; waited < ms; waited += 100) {
		if (!alive(pid, match)) return true;
		await wait(100);
	}
	try {
		process.kill(pid, 'SIGKILL');
	} catch {
		// Gone in the meantime.
	}
	return true;
}

const stateFile = (port) => join(runDir, `${port}.json`);

/** What `match` each recorded process id must have in its command line. */
export const MATCH = {
	runner: (mode) => (mode === 'tunnel' ? 'tunnel.mjs' : 'start.mjs'),
	app: vitePath,
	host: 'devtunnel'
};

/**
 * The recorded run on the port, if its runner or app still lives. A file whose
 * processes are all gone is removed.
 */
export function liveRun(port) {
	const file = stateFile(port);
	if (!existsSync(file)) return undefined;
	let run;
	try {
		run = JSON.parse(readFileSync(file, 'utf8'));
	} catch {
		rmSync(file, { force: true });
		return undefined;
	}
	if (alive(run.runner, MATCH.runner(run.mode)) || alive(run.app, MATCH.app)) return run;
	rmSync(file, { force: true });
	return undefined;
}

/** Every recorded run that still lives, one per port. */
export function liveRuns() {
	if (!existsSync(runDir)) return [];
	return readdirSync(runDir)
		.map((name) => /^(\d+)\.json$/.exec(name)?.[1])
		.filter(Boolean)
		.map((port) => liveRun(Number(port)))
		.filter(Boolean);
}

/**
 * Stops a recorded run: its runner first, which stops its own app and host,
 * then whatever of them is still left.
 */
export async function stopRun(run) {
	await stopProcess(run.runner, MATCH.runner(run.mode));
	await stopProcess(run.app, MATCH.app);
	if (run.host) await stopProcess(run.host, MATCH.host);
	rmSync(stateFile(run.port), { force: true });
}

function writeRun(run) {
	mkdirSync(runDir, { recursive: true });
	writeFileSync(stateFile(run.port), JSON.stringify(run, null, '\t') + '\n');
}

/** Removes the file only if it still describes this runner. */
function clearRun(port) {
	const file = stateFile(port);
	try {
		if (JSON.parse(readFileSync(file, 'utf8')).runner === process.pid) rmSync(file);
	} catch {
		// Already gone.
	}
}

/**
 * Whether this project's local Supabase runs. Its status has the API address
 * only while it runs, and it is about this folder's stack only. The status
 * holds the local keys, so nothing of it is printed.
 */
export function supabaseRunning() {
	const [command, args, options] = supabase(['status', '--output-format', 'json']);
	const status = spawnSync(command, args, { ...options, encoding: 'utf8' });
	try {
		return Boolean(JSON.parse(status.stdout).env?.API_URL);
	} catch {
		return false;
	}
}

/** The API port from supabase/config.toml, to tell another project's stack from none. */
function supabaseApiPort() {
	const config = readFileSync(join(appDir, 'supabase', 'config.toml'), 'utf8');
	const api = config.split(/^\[/m).find((section) => section.startsWith('api]'));
	return Number(api?.match(/^port\s*=\s*(\d+)/m)?.[1] ?? 54321);
}

/** Starts local Supabase unless it runs; exits with one line if it cannot. */
export async function ensureSupabase() {
	if (supabaseRunning()) {
		console.log('Databasen kjører allerede.');
		return;
	}
	const apiPort = supabaseApiPort();
	if (await listening(apiPort)) {
		console.error(
			`Port ${apiPort} er opptatt, trolig av Supabase i et annet prosjekt. Stopp den der med pnpm db:stop, og kjør kommandoen igjen.`
		);
		process.exit(1);
	}
	// On a Mac with Intel the database runs in Docker, which must answer first.
	requireDocker();
	// The CLI's own output (its tables, the local keys, its "new version"
	// notice) is shown only when the start fails. `pnpm db:start` shows all of it.
	console.log('Starter databasen …');
	const start = spawnSync(process.execPath, [join(appDir, 'scripts', 'db.mjs'), 'start'], {
		stdio: ['ignore', 'pipe', 'pipe'],
		cwd: appDir,
		encoding: 'utf8',
		maxBuffer: 64 * 1024 * 1024
	});
	if (start.status !== 0) {
		process.stdout.write(start.stdout ?? '');
		process.stderr.write(start.stderr ?? '');
		if (start.error) console.error(start.error.message);
		console.error('Databasen startet ikke. Se feilen over.');
		process.exit(start.status ?? 1);
	}
}

/** Stops this project's local Supabase if it runs. True when it ran. */
export function stopSupabase() {
	if (!supabaseRunning()) return false;
	// The CLI's own output (and its "new version" notice) shows only when the stop fails.
	const stop = spawnSync(process.execPath, [join(appDir, 'scripts', 'db.mjs'), 'stop'], {
		stdio: ['ignore', 'pipe', 'pipe'],
		cwd: appDir,
		encoding: 'utf8'
	});
	if (stop.status !== 0) {
		process.stdout.write(stop.stdout ?? '');
		process.stderr.write(stop.stderr ?? '');
		console.error('Databasen stoppet ikke. Se feilen over.');
	}
	return true;
}

/** A box around the lines; an empty string is an empty line. */
export function box(lines) {
	const width = Math.max(...lines.map((line) => line.length));
	const rule = '─'.repeat(width + 4);
	return [`┌${rule}┐`, ...lines.map((line) => `│  ${line.padEnd(width)}  │`), `└${rule}┘`].join(
		'\n'
	);
}

/** The box's lines every way of running the app shares. */
export function boxLines(address, extra = []) {
	return [
		`Appen kjører på ${address}`,
		'',
		'Innloggingskoder kommer i denne terminalen.',
		...extra,
		'',
		'Ctrl+C stopper appen.',
		'pnpm stop stopper alt.'
	];
}

/**
 * Runs vite on the port until it, the host or this process is stopped, and
 * prints the box once the port answers.
 *
 * Ctrl+C stops the app and the host and leaves the database; SIGTERM (from
 * `pnpm stop` or `pnpm tunnel` taking over) does the same with its own line.
 */
export function runApp({ mode, port, command, address, env = process.env, host, lines }) {
	const app = spawn(
		process.execPath,
		[
			vitePath,
			command,
			'--port',
			String(port),
			'--strictPort',
			'--clearScreen',
			'false',
			'--logLevel',
			'warn'
		],
		{ stdio: 'inherit', cwd: appDir, env }
	);
	writeRun({ mode, port, address, runner: process.pid, app: app.pid, host: host?.pid ?? null });

	let stopping = '';
	let appDone = false;
	let hostDone = !host;

	function finish() {
		if (!appDone || !hostDone) return;
		clearRun(port);
		if (stopping === 'SIGTERM') console.log('\nAppen ble stoppet fra en annen terminal.');
		else if (stopping === 'SIGINT') console.log(`\n${DB_STILL_RUNS}`);
		else console.log(`\nAppen stoppet.\n${DB_STILL_RUNS}`);
		process.exit(stopping ? 0 : 1);
	}

	function stop(signal) {
		if (!stopping) stopping = signal;
		if (!appDone) app.kill('SIGTERM');
		if (host && !hostDone) host.kill('SIGTERM');
	}

	process.on('SIGINT', () => stop('SIGINT'));
	process.on('SIGTERM', () => stop('SIGTERM'));
	app.on('exit', () => {
		appDone = true;
		if (host && !hostDone) host.kill('SIGTERM');
		finish();
	});
	host?.on('exit', () => {
		hostDone = true;
		if (!stopping && !appDone) {
			console.error('\nTunnelen stoppet, så appen stoppes også.');
			app.kill('SIGTERM');
		}
		finish();
	});

	(async () => {
		for (let waited = 0; waited < 60_000 && !appDone && !stopping; waited += 200) {
			if (await listening(port)) {
				console.log(`\n${box(lines)}\n`);
				return;
			}
			await wait(200);
		}
	})();
}
