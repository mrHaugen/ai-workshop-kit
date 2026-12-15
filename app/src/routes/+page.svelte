<script lang="ts">
	import { projectName } from '#lib/project.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{projectName}</title>
</svelte:head>

<main class="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-3 p-6">
	<h1 class="text-3xl font-semibold">{projectName}</h1>
	<p class="text-lg text-gray-700">Du er logget inn som {data.email}</p>
	<!-- A full page load, never a preload: following the link signs out. -->
	<a href="/logg-ut" data-sveltekit-reload data-sveltekit-preload-data="off" class="underline">
		Logg ut
	</a>
</main>
