import type { LayoutServerLoad } from './$types';

// The signed-in user's address, for the top bar; null on the sign-in page.
export const load: LayoutServerLoad = ({ locals }) => ({ email: locals.user?.email ?? null });
