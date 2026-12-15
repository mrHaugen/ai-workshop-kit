import { fail, redirect } from '@sveltejs/kit';
import { ensureProfile, hasAccess, loadDevAccess } from '#lib/server/access.ts';
import { isLocalDev } from '#lib/server/dev.ts';
import { createCodeSupabase } from '#lib/server/supabase.ts';
import type { Actions, PageServerLoad } from './$types';

// Sign-in with a one-time code by email, in two steps: the address, then the
// code. Every address gets the code step, so the page does not tell who has
// access; a code is made only for an address in app.access_emails.

const INVALID_EMAIL = 'Skriv inn en gyldig e-postadresse.';
const NOT_SENT = 'Vi fikk ikke sendt koden. Prøv igjen om litt.';
const SIX_DIGITS = 'Koden har seks sifre.';
const WRONG_CODE = 'Koden er feil eller har gått ut. Prøv igjen, eller be om en ny kode.';

function text(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
}

function parseEmail(value: string): string | null {
	const email = value.trim().toLowerCase();
	return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

/**
 * Makes a code for the address. In dev with a local Supabase the code is made
 * by the admin API and printed in the server log (the local mail has a link,
 * not the digits); anywhere else Supabase sends it by email.
 */
async function requestCode(email: string): Promise<boolean> {
	const supabase = createCodeSupabase();
	if (isLocalDev()) {
		const { data, error } = await supabase.auth.admin.generateLink({ type: 'magiclink', email });
		if (error) return false;
		const time = new Date().toTimeString().slice(0, 8);
		console.log(`${time}  ${email} → ${data.properties.email_otp}`);
		return true;
	}
	const { error } = await supabase.auth.signInWithOtp({
		email,
		options: { shouldCreateUser: true }
	});
	return !error;
}

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, '/');
};

export const actions: Actions = {
	send: async ({ request }) => {
		const form = await request.formData();
		const email = parseEmail(text(form, 'email'));
		if (!email) {
			return fail(400, {
				step: 'email' as const,
				email: text(form, 'email'),
				error: INVALID_EMAIL
			});
		}
		if (isLocalDev()) await loadDevAccess();
		if ((await hasAccess(email)) && !(await requestCode(email))) {
			return fail(503, { step: 'email' as const, email, error: NOT_SENT });
		}
		return { step: 'code' as const, email, error: '' };
	},

	verify: async ({ request, locals }) => {
		const form = await request.formData();
		const email = parseEmail(text(form, 'email'));
		if (!email) return fail(400, { step: 'email' as const, email: '', error: INVALID_EMAIL });
		const code = text(form, 'code').replace(/\s/g, '');
		if (!/^\d{6}$/.test(code)) {
			return fail(400, { step: 'code' as const, email, error: SIX_DIGITS });
		}
		const { data, error } = await locals.supabase.auth.verifyOtp({
			email,
			token: code,
			type: 'email'
		});
		if (error || !data.user || !(await hasAccess(email))) {
			await locals.supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
			return fail(400, { step: 'code' as const, email, error: WRONG_CODE });
		}
		await ensureProfile(data.user.id, email);
		redirect(303, '/');
	}
};
