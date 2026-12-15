// Runs the local Supabase CLI natively (no Docker) on macOS and Windows.
// Usage: node scripts/db.mjs <start|stop|reset|test> [extra CLI args]
import { spawn } from 'node:child_process';

const commands = {
	start: ['start', '--runtime', 'native'],
	stop: ['stop'],
	reset: ['db', 'reset'],
	test: ['test', 'db']
};

const [name, ...extra] = process.argv.slice(2);
const base = commands[name];
if (!base) {
	console.error(`Usage: node scripts/db.mjs <${Object.keys(commands).join('|')}>`);
	process.exit(1);
}

const args = [...base, ...extra];
const isWindows = process.platform === 'win32';
// On Windows the CLI is supabase.cmd, which needs a shell. Pass one command
// string there, since Node deprecates an args array together with shell: true.
const child = spawn(isWindows ? `supabase ${args.join(' ')}` : 'supabase', isWindows ? [] : args, {
	stdio: 'inherit',
	shell: isWindows,
	env: { ...process.env, SUPABASE_EXPERIMENTAL_STACK: '1' }
});

child.on('error', (error) => {
	console.error(`Could not run the Supabase CLI: ${error.message}`);
	process.exit(1);
});
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
