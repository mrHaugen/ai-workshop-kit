// Opens the local app to a tester on another machine through a Microsoft dev
// tunnel. The tester signs in with a code the builder reads in this terminal.
//
// Usage:
//   pnpm tunnel          vite dev on 5173 through the tunnel; tests run against
//                        this (docs/decisions.md), so no job runs during a test
//   pnpm tunnel --prod   production build and vite preview on 4174 through the
//                        tunnel
//
// Local Supabase is started if it does not run. If `pnpm start` runs the app,
// this stops that app and starts it again through the tunnel. Ctrl+C stops the
// app and the host and leaves the database; `pnpm stop` stops everything (see
// scripts/run.mjs for how it knows what runs).
//
// The tunnel id is the project name from src/lib/project.ts plus `-test`
// (DEV_TUNNEL_ID overrides it). The tunnel and its ports are created the first
// time and reused, so the address stays the same. The tunnel allows anonymous
// access: anyone with the address reaches the app. Host and Origin reach the
// app unchanged. The processes started here get DEV_TUNNEL_ORIGIN, which
// vite.config.ts declares as the app's origin (SvelteKit's origin check for
// forms) and which turns on the sign-in helpers in src/lib/server/dev.ts.

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
	appDir,
	boxLines,
	ensureSupabase,
	listening,
	liveRun,
	portTaken,
	runApp,
	stopRun,
	vitePath
} from './run.mjs';

const prod = process.argv.includes('--prod');
const port = prod ? 4174 : 5173;

/** The project name made safe for a tunnel id (lowercase letters, digits, hyphens). */
function tunnelId() {
	if (process.env.DEV_TUNNEL_ID) return process.env.DEV_TUNNEL_ID;
	const source = readFileSync(join(appDir, 'src', 'lib', 'project.ts'), 'utf8');
	const name = source.match(/projectName\s*=\s*['"`]([^'"`]+)['"`]/)?.[1] ?? 'app';
	const safe = name
		.toLowerCase()
		.replace(/æ/g, 'ae')
		.replace(/ø/g, 'o')
		.replace(/å/g, 'a')
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.slice(0, 40)
		.replace(/^-+|-+$/g, '');
	return `${safe || 'app'}-test`;
}

const id = tunnelId();

// What runs on the port decides the rest: a tunnel already, `pnpm start` (taken
// over below, once everything else is ready), or something this repo did not
// start (refused, and nothing is started).
const running = liveRun(port);
if (running?.mode === 'tunnel') {
	console.log(
		`Tunnelen kjører allerede på ${running.address ?? 'tunneladressen'}. Stopp alt med: pnpm stop`
	);
	process.exit(0);
}
if (!running && (await listening(port))) {
	console.error(portTaken(port, prod ? 'pnpm tunnel --prod' : 'pnpm tunnel'));
	process.exit(1);
}

const login = spawnSync('devtunnel', ['user', 'show'], { encoding: 'utf8' });
if (login.error) {
	console.error('devtunnel is not installed. Install it with: brew install --cask devtunnel');
	console.error('Then log in once with: devtunnel user login -g');
	process.exit(1);
}
if (login.status !== 0 || !/Logged in as/i.test(login.stdout)) {
	console.error('devtunnel is not logged in. Log in once with: devtunnel user login -g');
	process.exit(1);
}

// Sign-in needs local Supabase.
await ensureSupabase(prod ? 'pnpm tunnel --prod' : 'pnpm tunnel');

function devtunnel(args) {
	return execFileSync('devtunnel', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function show() {
	try {
		return JSON.parse(devtunnel(['show', id, '-j'])).tunnel;
	} catch {
		return undefined;
	}
}

let found = show();
if (!found) {
	try {
		devtunnel(['create', id, '--expiration', '30d']);
	} catch (err) {
		console.error(`Could not create the tunnel ${id}:\n${String(err.stderr || err.message)}`);
		process.exit(1);
	}
	found = show();
}
if (!found) throw new Error(`Could not create or find tunnel ${id}`);
if (!found.accessControl?.some((entry) => entry.type === 'Anonymous' && !entry.isDeny)) {
	devtunnel(['access', 'create', id, '--anonymous']);
}

const headers = ['--host-header', 'unchanged', '--origin-header', 'unchanged'];
const exists = found.ports?.some((entry) => entry.portNumber === port);
// The protocol is set when the port is created; `port update` does not take it.
devtunnel(
	exists
		? ['port', 'update', id, '-p', String(port), ...headers]
		: ['port', 'create', id, '-p', String(port), '--protocol', 'http', ...headers]
);

if (running) {
	await stopRun(running);
	for (let waited = 0; waited < 10_000 && (await listening(port)); waited += 200) {
		await new Promise((resolve) => setTimeout(resolve, 200));
	}
	if (await listening(port)) {
		console.error(`Fikk ikke stoppet appen fra pnpm start; port ${port} er fortsatt i bruk.`);
		process.exit(1);
	}
	console.log('Appen fra pnpm start er stoppet, og starter nå gjennom tunnelen.');
}

// The port's address is known only once the tunnel is hosted, so the host
// starts first and the app when the host has printed the address.
const host = spawn('devtunnel', ['host', id], { stdio: ['ignore', 'pipe', 'inherit'] });
const address = new RegExp(`https://[\\w.-]+-${port}\\.[\\w.-]+\\.devtunnels\\.ms`);
const origin = await new Promise((resolve, reject) => {
	let seen = '';
	host.stdout.on('data', (chunk) => {
		seen += chunk;
		const match = seen.match(address);
		if (match) resolve(new URL(match[0]).origin);
	});
	host.on('exit', () => reject(new Error(`devtunnel host stopped:\n${seen}`)));
});
host.stdout.resume();

const env = { ...process.env, DEV_TUNNEL_ORIGIN: origin };

if (prod) {
	const build = spawnSync(process.execPath, [vitePath, 'build'], {
		stdio: 'inherit',
		cwd: appDir,
		env
	});
	if (build.status !== 0) {
		host.kill('SIGTERM');
		process.exit(build.status ?? 1);
	}
}

const extra = [
	'Testerens e-post må stå i app/dev-access.txt.',
	'Bruk tunneladressen selv også mens den kjører.'
];
if (prod) extra.push('', 'Kjør pnpm build før pnpm preview på localhost igjen.');

runApp({
	mode: 'tunnel',
	port,
	command: prod ? 'preview' : 'dev',
	address: origin,
	env,
	host,
	lines: boxLines(origin, extra)
});
