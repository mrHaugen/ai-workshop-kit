<script lang="ts">
	import { projectName } from '#lib/project.js';
</script>

<svelte:head>
	<title>{projectName}</title>
</svelte:head>

<main class="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-3 p-6">
	<h1 class="text-3xl font-semibold">{projectName}</h1>
	<p class="text-lg text-gray-700">Appen kjører.</p>
</main>
