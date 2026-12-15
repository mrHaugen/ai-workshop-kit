import { dev } from '$app/env';
import { SUPABASE_URL } from '$app/env/private';

/**
 * True only in dev with a local Supabase. The dev helpers (codes in the server
 * log, dev-access.txt) do nothing anywhere else.
 */
export function isLocalDev(): boolean {
	if (!dev) return false;
	try {
		return ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(SUPABASE_URL).hostname);
	} catch {
		return false;
	}
}
