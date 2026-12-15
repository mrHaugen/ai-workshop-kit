// `pnpm stop`: stops the app, the tunnel host and local Supabase, whichever of
// them run, and says what it stopped. Only what this repo started is stopped:
// see scripts/run.mjs.

import { listening, liveRuns, stopRun, stopSupabase } from './run.mjs';

const stopped = [];
for (const run of liveRuns()) {
	await stopRun(run);
	stopped.push(...(run.mode === 'tunnel' ? ['appen', 'tunnelen'] : ['appen']));
}
if (stopSupabase()) stopped.push('databasen');

if (stopped.length === 0) console.log('Ingenting kjørte, så ingenting ble stoppet.');
else console.log(`Stoppet ${stopped.join(', ').replace(/, ([^,]*)$/, ' og $1')}.`);

for (const port of [5173, 4174]) {
	if (await listening(port)) {
		console.log(
			`Port ${port} er fortsatt i bruk av et program som ikke ble startet med pnpm start eller pnpm tunnel (kanskje pnpm dev). Stopp det med Ctrl+C der det kjører.`
		);
	}
}
