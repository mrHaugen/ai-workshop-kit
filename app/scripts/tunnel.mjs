// Opens the local app to a tester on another machine through a Microsoft dev
// tunnel. The tester signs in with a code the builder reads in this terminal.
//
// Usage:
//   pnpm tunnel          vite dev on 5173 through the tunnel; tests run against
//                        this (docs/decisions.md), so no job runs during a test
//   pnpm tunnel --prod   production build and vite preview on 4174 through the
//                        tunnel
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
import { connect } from 'node:net';

const prod = process.argv.includes('--prod');
const port = prod ? 4174 : 5173;

/** The project name made safe for a tunnel id (lowercase letters, digits, hyphens). */
function tunnelId() {
	if (process.env.DEV_TUNNEL_ID) return process.env.DEV_TUNNEL_ID;
	const source = readFileSync('src/lib/project.ts', 'utf8');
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

// Local Supabase must run: sign-in needs it. Its status has the API address
// only while it runs. The status holds the local keys, so nothing is printed.
const status = spawnSync('supabase', ['status', '--output-format', 'json'], {
	encoding: 'utf8',
	env: { ...process.env, SUPABASE_EXPERIMENTAL_STACK: '1' }
});
let running = false;
try {
	running = Boolean(JSON.parse(status.stdout).env?.API_URL);
} catch {
	running = false;
}
if (!running) {
	console.error('Local Supabase is not running. Start it with: pnpm db:start');
	process.exit(1);
}

// The app here takes the port itself. Something already on it (usually `pnpm
// dev` in another terminal) would make vite stop after the address is printed.
/** Whether something accepts connections on the port, on IPv4 or IPv6 localhost. */
function listening(host) {
	return new Promise((resolve) => {
		const socket = connect({ host, port });
		socket.once('connect', () => {
			socket.destroy();
			resolve(true);
		});
		socket.once('error', () => resolve(false));
	});
}
if ((await listening('127.0.0.1')) || (await listening('::1'))) {
	console.error(
		`Something already runs on port ${port}, most likely \`pnpm dev\`. Stop it with Ctrl+C in its terminal, then run this again.`
	);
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
	const build = spawnSync('vite', ['build'], { stdio: 'inherit', env });
	if (build.status !== 0) {
		host.kill('SIGTERM');
		process.exit(build.status ?? 1);
	}
}

const app = spawn('vite', [prod ? 'preview' : 'dev', '--port', String(port), '--strictPort'], {
	stdio: 'inherit',
	env
});

const line = '─'.repeat(origin.length + 4);
console.log(`
┌${line}┐
│  ${origin}  │
└${line}┘

${prod ? 'Production build' : 'Dev server'} through the tunnel ${id}.
Anyone with the address reaches the app.
Sign-in codes appear in this terminal.
The tester's email must be in dev-access.txt (one address per line).
${prod ? '\nThis build declares the tunnel as its origin. Run `pnpm build` before using\n`pnpm preview` on localhost again.\n' : ''}Stop with Ctrl+C.
`);

function stop() {
	app.kill('SIGTERM');
	host.kill('SIGTERM');
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
app.on('exit', () => host.kill('SIGTERM'));
host.on('exit', () => app.kill('SIGTERM'));
