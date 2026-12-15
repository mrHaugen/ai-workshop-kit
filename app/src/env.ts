import { defineEnvVars } from '@sveltejs/kit/env';

// Server-only values, read from .env.local (written by `pnpm db:start`).
export const variables = defineEnvVars({
	SUPABASE_URL: { description: 'The Supabase API, for requesting and verifying codes.' },
	SUPABASE_SECRET_KEY: { description: 'The secret key of that Supabase. Server only.' },
	DATABASE_URL: { description: "The server's own connection to the database." },
	DEV_TUNNEL_ORIGIN: {
		description: 'Set only by `pnpm tunnel`: the tunnel address testers use.',
		schema: (value) => value || undefined
	}
});
