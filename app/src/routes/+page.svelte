<script lang="ts">
	import { projectName } from '#lib/project.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{projectName}</title>
</svelte:head>

<main class="mx-auto flex max-w-xl flex-col gap-3 p-4">
	<h1 class="text-2xl font-bold">{projectName}</h1>
	<p>Du er logget inn som {data.email}</p>
</main>
