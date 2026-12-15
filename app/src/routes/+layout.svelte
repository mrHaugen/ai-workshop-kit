<script lang="ts">
	import './layout.css';
	import { dev } from '$app/env';
	import favicon from '#lib/assets/favicon.svg';
	import { projectName } from '#lib/project.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	// What the uxlab loader in app.html sends with a test (docs/uxlab.md).
	let uxlabContext = $derived(
		JSON.stringify({
			project: projectName,
			commit: dev ? `dev-${__APP_COMMIT__}` : __APP_COMMIT__,
			environment: dev ? 'dev' : 'preview',
			email: data.email
		})
	);
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="uxlab-context" content={uxlabContext} />
</svelte:head>

{#if data.email}
	<header class="flex flex-wrap items-center justify-between gap-4 p-4">
		<a href="/" class="underline">{projectName}</a>
		<div class="flex flex-wrap items-center gap-4">
			<span>{data.email}</span>
			<form method="POST" action="/logg-ut">
				<button type="submit" class="border px-3 py-1">Logg ut</button>
			</form>
		</div>
	</header>
{/if}

{@render children()}
