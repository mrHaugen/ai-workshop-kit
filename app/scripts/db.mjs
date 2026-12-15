// Runs the local Supabase CLI natively (no Docker) on macOS and Windows.
// Usage: node scripts/db.mjs <start|stop|reset|test> [extra CLI args]
// After `start`, .env.local gets the local stack's values (see writeEnvLocal).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const commands = {
	start: ['start', '--runtime', 'native'],
	stop: ['stop'],
	reset: ['db', 'reset'],
	test: ['test', 'db']
};

const isWindows = process.platform === 'win32';
const env = { ...process.env, SUPABASE_EXPERIMENTAL_STACK: '1' };

// On Windows the CLI is supabase.cmd, which needs a shell. Pass one command
// string there, since Node deprecates an args array together with shell: true.
const cli = (args) => [
	isWindows ? `supabase ${args.join(' ')}` : 'supabase',
	isWindows ? [] : args
];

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
	const [command, args] = cli(['status', '--output-format', 'json']);
	const result = spawnSync(command, args, { env, shell: isWindows, encoding: 'utf8' });
	if (result.status !== 0) throw new Error('`supabase status` failed');
	const status = JSON.parse(result.stdout).env ?? {};

	const values = Object.entries(ENV_FROM_STATUS).map(([name, from]) => {
		if (!status[from]) throw new Error(`\`supabase status\` has no ${from}`);
		return [name, status[from]];
	});

	const lines = existsSync('.env.local') ? readFileSync('.env.local', 'utf8').split('\n') : [];
	if (lines.at(-1) === '') lines.pop();
	for (const [name, value] of values) {
		const at = lines.findIndex((line) => line.startsWith(`${name}=`));
		if (at === -1) lines.push(`${name}=${value}`);
		else lines[at] = `${name}=${value}`;
	}
	writeFileSync('.env.local', lines.join('\n') + '\n');
	console.log(`.env.local: set ${values.map(([name]) => name).join(', ')}`);
}

const [name, ...extra] = process.argv.slice(2);
const base = commands[name];
if (!base) {
	console.error(`Usage: node scripts/db.mjs <${Object.keys(commands).join('|')}>`);
	process.exit(1);
}

const [command, args] = cli([...base, ...extra]);
const child = spawn(command, args, { stdio: 'inherit', shell: isWindows, env });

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
