// `pnpm start`: local Supabase (unless it runs) and the app on
// http://localhost:5173. Ctrl+C stops the app and leaves the database;
// `pnpm stop` stops everything. See scripts/run.mjs for how it knows what runs.

import { boxLines, ensureSupabase, listening, liveRun, portTaken, runApp } from './run.mjs';

const port = 5173;

const running = liveRun(port);
if (running) {
	console.log(
		running.mode === 'tunnel'
			? 'Appen kjører allerede gjennom pnpm tunnel. Bruk tunneladressen, eller stopp alt med: pnpm stop'
			: `Appen kjører allerede på http://localhost:${port} (pnpm start i en annen terminal). Stopp alt med: pnpm stop`
	);
	process.exit(0);
}
if (await listening(port)) {
	console.error(portTaken(port, 'pnpm start'));
	process.exit(1);
}

await ensureSupabase('pnpm start');

runApp({
	mode: 'start',
	port,
	command: 'dev',
	address: `http://localhost:${port}`,
	lines: boxLines(`http://localhost:${port}`)
});
