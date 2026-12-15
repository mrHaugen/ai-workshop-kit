<script lang="ts">
	import { enhance } from '$app/forms';
	import { projectName } from '#lib/project.js';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	let step = $derived(form?.step ?? 'email');
</script>

<svelte:head>
	<title>Logg inn – {projectName}</title>
</svelte:head>

<main class="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
	<h1 class="text-3xl font-semibold">Logg inn</h1>

	{#if step === 'code' && form}
		<form method="POST" action="?/verify" use:enhance class="flex flex-col gap-4">
			<p class="text-gray-700">
				Har <strong>{form.email}</strong> tilgang, er det sendt en kode på seks sifre dit.
			</p>
			<input type="hidden" name="email" value={form.email} />
			<label class="flex flex-col gap-1">
				Kode
				<!-- svelte-ignore a11y_autofocus -->
				<input
					class="rounded border border-gray-400 px-3 py-2 text-lg tracking-widest"
					name="code"
					inputmode="numeric"
					autocomplete="one-time-code"
					maxlength="12"
					required
					autofocus
					aria-invalid={form.error ? 'true' : undefined}
					aria-describedby={form.error ? 'kode-feil' : undefined}
				/>
			</label>
			{#if form.error}
				<p id="kode-feil" role="alert" class="font-semibold text-red-700">{form.error}</p>
			{/if}
			<button type="submit" class="rounded bg-black px-4 py-2 text-white">Logg inn</button>
		</form>
		<form method="POST" action="?/send" use:enhance>
			<input type="hidden" name="email" value={form.email} />
			<button type="submit" class="text-sm underline">Send en ny kode</button>
		</form>
	{:else}
		<form method="POST" action="?/send" use:enhance class="flex flex-col gap-4">
			<p class="text-gray-700">Du får en engangskode på e-post.</p>
			<label class="flex flex-col gap-1">
				E-postadresse
				<input
					class="rounded border border-gray-400 px-3 py-2"
					type="email"
					name="email"
					autocomplete="email"
					required
					value={form?.email ?? ''}
					aria-invalid={form?.error ? 'true' : undefined}
					aria-describedby={form?.error ? 'epost-feil' : undefined}
				/>
			</label>
			{#if form?.error}
				<p id="epost-feil" role="alert" class="font-semibold text-red-700">{form.error}</p>
			{/if}
			<button type="submit" class="rounded bg-black px-4 py-2 text-white">Send kode</button>
		</form>
	{/if}
</main>
