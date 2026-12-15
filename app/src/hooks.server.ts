import { redirect, type RequestEvent } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { hasAccess } from '#lib/server/access.ts';
import { createSessionSupabase } from '#lib/server/supabase.ts';

// Every page except /logg-inn needs a signed-in user whose address is in
// app.access_emails. Everyone else is sent to /logg-inn.

const OPEN_PATHS = new Set(['/logg-inn']);

async function signedInUser(event: RequestEvent): Promise<App.Locals['user']> {
	// No session cookie, no session: skip the check.
	if (!event.cookies.getAll().some(({ name }) => name.startsWith('sb-'))) return null;
	// getClaims() verifies the token; getSession() alone would trust the cookie.
	const { data, error } = await event.locals.supabase.auth.getClaims();
	const email = data?.claims.email;
	if (error || !data || typeof email !== 'string') return null;
	if (!(await hasAccess(email))) return null;
	return { id: data.claims.sub, email };
}

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.supabase = createSessionSupabase(event.cookies);
	event.locals.user = await signedInUser(event);
	if (!event.locals.user && !OPEN_PATHS.has(event.url.pathname)) redirect(303, '/logg-inn');
	return resolve(event);
};
