import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/**
 * Signs out in this browser and goes to the sign-in page. POST only, from the
 * button in the top bar, so a link or a preload cannot sign anyone out.
 */
export const POST: RequestHandler = async ({ locals }) => {
	await locals.supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
	redirect(303, '/logg-inn');
};
