// Reads Claude Code's event stream (stream-json) from stdin and writes a short,
// readable status to stdout. Used by tools/watcher.sh: claude … | tee job.jsonl | node tools/status.mjs
import readline from 'node:readline';

const start = Date.now();
let lastOut = Date.now();
let tools = 0;
let reads = 0; // Read tool calls, workers included: how many files the job read
let commits = 0;
const pendingCommit = new Map(); // tool_use_id -> message
const workers = new Map(); // tool_use_id of Task/Agent -> description
const workerModelShown = new Set();

const clock = () => new Date().toTimeString().slice(0, 8);
const mins = () => {
	const s = Math.round((Date.now() - start) / 1000);
	return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
};
const short = (s, n = 110) => {
	const one = String(s ?? '').replace(/\s+/g, ' ').trim();
	return one.length > n ? one.slice(0, n - 1) + '…' : one;
};
const out = (sym, text) => {
	console.log(`  ${clock()}  ${sym} ${text}`);
	lastOut = Date.now();
};

function commitMessage(cmd) {
	const m = cmd.match(/-m\s+(?:"([^"]*)"|'([^']*)'|\$\(cat <<'?EOF'?\n([^\n]*))/);
	return m ? (m[1] ?? m[2] ?? m[3] ?? '').split('\n')[0] : '';
}

function onToolUse(it, sub) {
	tools++;
	const who = sub ? '   (worker) ' : '';
	const i = it.input ?? {};
	switch (it.name) {
		case 'Bash': {
			const cmd = String(i.command ?? '');
			if (/\bgit commit\b/.test(cmd)) pendingCommit.set(it.id, commitMessage(cmd));
			out('›', who + short(i.description || cmd));
			return;
		}
		case 'Edit':
		case 'MultiEdit':
		case 'Write':
			out('✎', who + `${it.name === 'Write' ? 'writing' : 'editing'} ${short(i.file_path, 90)}`);
			return;
		case 'Read':
			reads++;
			return; // counted, not shown: too noisy
		case 'Grep':
		case 'Glob':
			return; // too noisy
		case 'Task':
		case 'Agent':
			workers.set(it.id, short(i.description || i.prompt, 80));
			out('⇢', `starting worker${i.model ? ` (${i.model})` : ''}: ${short(i.description || i.prompt, 90)}`);
			return;
		case 'TodoWrite': {
			const todos = i.todos ?? [];
			const done = todos.filter((t) => t.status === 'completed').length;
			const now = todos.find((t) => t.status === 'in_progress');
			out('☐', `plan ${done}/${todos.length} done${now ? ` · now: ${short(now.content, 70)}` : ''}`);
			return;
		}
		default:
			out('·', who + it.name);
	}
}

function onToolResult(it) {
	if (!pendingCommit.has(it.tool_use_id)) return;
	const msg = pendingCommit.get(it.tool_use_id);
	pendingCommit.delete(it.tool_use_id);
	const text = typeof it.content === 'string' ? it.content : JSON.stringify(it.content ?? '');
	const m = text.match(/\[[^\]\s]+ ([0-9a-f]{7,})\] ([^\n"\\]*)/);
	if (it.is_error) {
		out('✗', `commit failed: ${short(msg || text, 90)}`);
		return;
	}
	commits++;
	out('●', `COMMIT${m ? ' ' + m[1] : ''}  ${short(m ? m[2] : msg || '(no message)', 90)}`);
}

const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
	let o;
	try {
		o = JSON.parse(line);
	} catch {
		return;
	}
	const sub = Boolean(o.parent_tool_use_id);
	if (sub && o.type === 'assistant' && !workerModelShown.has(o.parent_tool_use_id)) {
		workerModelShown.add(o.parent_tool_use_id);
		out('⇢', `worker running on ${o.message?.model ?? '?'}: ${workers.get(o.parent_tool_use_id) ?? ''}`);
	}
	if (o.type === 'system' && o.subtype === 'init') {
		out('▶', `model ${o.model ?? '?'} · session ${String(o.session_id ?? '').slice(0, 8)}`);
	} else if (o.type === 'assistant') {
		for (const it of o.message?.content ?? []) {
			if (it.type === 'tool_use') onToolUse(it, sub);
			else if (it.type === 'text' && !sub && it.text.trim()) out('💬', short(it.text.split('\n').find((l) => l.trim()), 120));
		}
	} else if (o.type === 'user') {
		for (const it of o.message?.content ?? []) if (it.type === 'tool_result') onToolResult(it);
	} else if (o.type === 'result') {
		const since = Object.values(o.model_usage_since_last_result ?? {}).reduce((a, u) => a + (u.costUSD ?? 0), 0);
		const cost = since > 0 ? ` · $${since.toFixed(2)} this job` : o.total_cost_usd != null ? ` · $${o.total_cost_usd.toFixed(2)}` : '';
		out(o.is_error ? '✗' : '■', `${o.is_error ? 'ERROR' : 'done'} after ${mins()} · ${o.num_turns ?? '?'} turns · ${tools} tool calls · ${reads} file(s) read · ${commits} commit(s)${cost}`);
		const usage = Object.entries(o.model_usage_since_last_result ?? o.modelUsage ?? {}).map(([m, u]) => `${m.replace(/^claude-/, '')} $${(u.costUSD ?? 0).toFixed(2)}`);
		const spawned = o.subagent_stats?.spawned ?? workers.size;
		console.log(`             models: ${usage.join(', ') || '?'} · workers started: ${spawned}`);
		const lines = String(o.result ?? '').split('\n').filter((l) => l.trim());
		for (const l of lines.slice(0, 3)) console.log(`             ${short(l, 130)}`);
		const q = lines.filter((l) => /QUESTION FOR DEVELOPER/i.test(l));
		for (const l of q) console.log(`  ${clock()}  ❓ ${short(l.replace(/^.*QUESTION FOR DEVELOPER:?\s*/i, ''), 140)}`);
	}
});

const beat = setInterval(() => {
	if (Date.now() - lastOut > 120_000) out('…', `still working (${mins()}, ${tools} tool calls)`);
}, 30_000);
rl.on('close', () => clearInterval(beat));
