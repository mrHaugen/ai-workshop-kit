import { existsSync, readFileSync } from 'node:fs';
import { sql } from './db.ts';

/** Whether this address may sign in. */
export async function hasAccess(email: string): Promise<boolean> {
	const rows = await sql`select 1 from app.access_emails where email = ${email.toLowerCase()}`;
	return rows.length > 0;
}

/** Makes the profile at the first sign-in; later sign-ins leave it as it is. */
export async function ensureProfile(userId: string, email: string): Promise<void> {
	await sql`
		insert into app.profiles (user_id, email) values (${userId}, ${email})
		on conflict (user_id) do nothing
	`;
}

/**
 * Dev only (see isLocalDev): reads dev-access.txt, one address per line, `#`
 * starts a comment, and adds the addresses to app.access_emails. A missing
 * file is fine.
 */
export async function loadDevAccess(): Promise<void> {
	if (!existsSync('dev-access.txt')) return;
	const emails = readFileSync('dev-access.txt', 'utf8')
		.split('\n')
		.map((line) => line.replace(/#.*/, '').trim().toLowerCase())
		.filter((line) => line !== '');
	if (emails.length === 0) return;
	await sql`
		insert into app.access_emails ${sql(emails.map((email) => ({ email })))}
		on conflict (email) do nothing
	`;
}
