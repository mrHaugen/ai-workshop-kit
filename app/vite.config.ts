import { execFileSync } from 'node:child_process';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

/**
 * The tunnel's https origin, or undefined when no tunnel is in use.
 * `pnpm tunnel` (scripts/tunnel.mjs) sets DEV_TUNNEL_ORIGIN for the processes
 * it starts; nothing else does. Without it, nothing below changes anything.
 */
function tunnelOrigin(): string | undefined {
	const value = process.env.DEV_TUNNEL_ORIGIN;
	if (!value) return undefined;
	const url = new URL(value);
	if (url.protocol !== 'https:' || !url.hostname.endsWith('.devtunnels.ms')) {
		throw new Error(`DEV_TUNNEL_ORIGIN must be an https devtunnels.ms origin, got ${value}`);
	}
	return url.origin;
}

/** The short hash of the commit the app is built (or `vite dev` started) from. */
function gitCommit(): string {
	try {
		return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'ignore']
		}).trim();
	} catch {
		return 'unknown';
	}
}

const origin = tunnelOrigin();
// Only the tunnel's own host is accepted, and only while the tunnel runs.
const server = origin ? { allowedHosts: [new URL(origin).hostname] } : {};

export default defineConfig({
	define: { __APP_COMMIT__: JSON.stringify(gitCommit()) },
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			// The tester's browser sends `Origin: https://<tunnel>`, while vite sees
			// plain http. Declaring the tunnel's origin keeps SvelteKit's origin check
			// for forms exactly as strict, against the right origin.
			paths: origin ? { origin } : {}
		})
	],
	server,
	preview: server
});
