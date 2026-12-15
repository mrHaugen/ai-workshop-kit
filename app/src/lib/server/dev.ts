import { dev } from '$app/env';
import { DEV_TUNNEL_ORIGIN, SUPABASE_URL } from '$app/env/private';

/**
 * True only with a local Supabase, in dev or behind `pnpm tunnel` (whose
 * `--prod` runs the production build, where a tester signs in with a code from
 * the builder's terminal). The dev helpers (codes in the server log,
 * dev-access.txt) do nothing anywhere else.
 */
export function isLocalDev(): boolean {
	if (!dev && !DEV_TUNNEL_ORIGIN) return false;
	try {
		return ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(SUPABASE_URL).hostname);
	} catch {
		return false;
	}
}
