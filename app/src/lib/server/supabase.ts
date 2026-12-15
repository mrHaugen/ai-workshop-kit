import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import type { Cookies } from '@sveltejs/kit';
import { dev } from '$app/env';
import { SUPABASE_SECRET_KEY, SUPABASE_URL } from '$app/env/private';

// The browser never talks to Supabase: only the server does, and it keeps the
// session in cookies the browser's scripts cannot read.
const COOKIE_OPTIONS = { path: '/', sameSite: 'lax' as const, secure: !dev, httpOnly: true };

/** One client per request, with the session in cookies. */
export function createSessionSupabase(cookies: Cookies) {
	return createServerClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
		cookies: {
			getAll: () => cookies.getAll(),
			setAll: (toSet) => {
				for (const { name, value, options } of toSet) {
					cookies.set(name, value, { ...options, ...COOKIE_OPTIONS });
				}
			}
		}
	});
}

/** A client without a session, for requesting a code before anyone is signed in. */
export function createCodeSupabase() {
	return createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
		auth: { persistSession: false, autoRefreshToken: false }
	});
}
