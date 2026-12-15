import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** Signs out in this browser and goes to the sign-in page. */
export const GET: RequestHandler = async ({ locals }) => {
	await locals.supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
	redirect(303, '/logg-inn');
};
