// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { SupabaseClient } from '@supabase/supabase-js';

declare global {
	/** Short hash of the git commit, written in by vite.config.ts at build or dev start. */
	const __APP_COMMIT__: string;

	namespace App {
		// interface Error {}
		interface Locals {
			/** Supabase with this request's session in cookies. Server only. */
			supabase: SupabaseClient;
			/** The signed-in user with access, or null. */
			user: { id: string; email: string } | null;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
