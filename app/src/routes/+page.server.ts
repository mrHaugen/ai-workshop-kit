import type { PageServerLoad } from './$types';

// The hook lets nobody here without a signed-in user.
export const load: PageServerLoad = ({ locals }) => ({ email: locals.user?.email ?? '' });
