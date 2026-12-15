#!/bin/bash
# The watcher for this repo's queue. Start it once, from the root of the
# repo, in a terminal on the Mac, and leave it running:
#
#   ./tools/watcher.sh            (or: pnpm queue)
#
# The queue is queue/ at the root (another queue folder may be given as the
# only argument). The queue folder has a file queue.conf that names the repo:
#
#   repo=../app            # relative to the queue folder, or absolute
#   mode=auto              # Claude Code's permission mode (optional, default auto)
#
# It takes one job at a time from pending/ (oldest file name first), runs
# Claude Code headless in the repo with the job as its prompt, and moves the
# result to done/. Stop it with Ctrl+C, or by creating the file STOP in the
# queue folder (it then stops when the running job has finished).
#
# One job at a time: a job may start local Supabase or a build. Before a job
# starts, the watcher takes the lock in tools/locks/job (ignored by git), and
# drops it when the job ends.
#
# Permissions: Claude Code runs in "auto" mode, the same mode a normal Claude
# Code window starts in. A classifier reviews each action, and anything that
# would have shown a prompt is denied instead of waiting. The denials in the
# repo's .claude/settings.json (git push, .env files, ../queue, ../tests)
# apply as before.
#
# Copied from a watcher that runs several queues, and made to carry its own
# queue.

set -u

SHARED="$(cd "$(dirname "$0")" && pwd)"
[ $# -le 1 ] || { echo "Usage: $0 [queue folder]"; exit 1; }
QUEUE_ARG="${1:-$SHARED/../queue}"
QUEUE="$(cd "$QUEUE_ARG" 2>/dev/null && pwd)" || { echo "Cannot find the queue folder $QUEUE_ARG."; exit 1; }
NAME="$(basename "$QUEUE")"
[ "$NAME" = "queue" ] && NAME="$(basename "$(dirname "$QUEUE")")"

say() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" | tee -a "$QUEUE/watcher.log"; }

CONF="$QUEUE/queue.conf"
[ -f "$CONF" ] || { say "Cannot find $CONF. Exiting."; exit 1; }
conf() { sed -n "s/^$1=\([^#]*\).*/\1/p" "$CONF" | head -1 | sed 's/[[:space:]]*$//'; }
repo="$(conf repo)"
case "$repo" in /*) ;; '~'*) repo="$HOME${repo#\~}" ;; *) repo="$QUEUE/$repo" ;; esac
REPO="$(cd "$repo" 2>/dev/null && pwd)"
MODE="$(conf mode)"
MODE="${MODE:-auto}"

[ -n "$REPO" ] && [ -d "$REPO" ] || { say "Cannot find the repo $repo from queue.conf. Exiting."; exit 1; }

# A job in a repo with nothing installed fails on its first check or start.
[ -d "$REPO/node_modules" ] || { echo "Avhengighetene er ikke installert. Kjør: node tools/setup.mjs <navn>"; exit 1; }

mkdir -p "$QUEUE/pending" "$QUEUE/running" "$QUEUE/done" "$QUEUE/drafts" "$SHARED/locks"

# Only one watcher per queue.
PID="$QUEUE/.watcher.pid"
if [ -f "$PID" ] && kill -0 "$(cat "$PID")" 2>/dev/null; then
	say "A watcher is already running for this queue (pid $(cat "$PID")). Exiting this one."
	exit 1
fi
echo $$ > "$PID"

# The lock: a folder, since mkdir is atomic. It holds the pid and the queue of
# the watcher whose job runs. A lock left by a watcher that is gone is taken
# over.
LOCK="$SHARED/locks/job"
take_lock() {
	if mkdir "$LOCK" 2>/dev/null; then
		echo "$$ $NAME $1" > "$LOCK/owner"
		return 0
	fi
	local owner
	owner="$(cat "$LOCK/owner" 2>/dev/null)"
	if [ -n "$owner" ] && ! kill -0 "${owner%% *}" 2>/dev/null; then
		rm -rf "$LOCK"
		mkdir "$LOCK" 2>/dev/null && { echo "$$ $NAME $1" > "$LOCK/owner"; return 0; }
	fi
	return 1
}
drop_lock() {
	[ "$(cut -d' ' -f1 "$LOCK/owner" 2>/dev/null)" = "$$" ] && rm -rf "$LOCK"
}
trap 'drop_lock; rm -f "$PID"' EXIT

# The right node: a bash script does not load nvm by itself, and then an old
# node in /usr/local/bin wins. The version in the repo's .node-version is used
# when nvm has it; otherwise the node in PATH, if it is 22.17 or newer.
export NVM_DIR="$HOME/.nvm"
if [ -s "$NVM_DIR/nvm.sh" ] && [ -f "$REPO/.node-version" ]; then
	set +u # nvm does not tolerate "set -u"
	. "$NVM_DIR/nvm.sh"
	nvm use "$(cat "$REPO/.node-version")" >/dev/null 2>&1 || say "nvm has no node $(cat "$REPO/.node-version"). Trying the node in PATH."
	set -u
fi
node_ok() {
	command -v node >/dev/null 2>&1 || return 1
	local v major minor
	v="$(node -v 2>/dev/null)"
	v="${v#v}"
	major="${v%%.*}"
	minor="${v#*.}"
	minor="${minor%%.*}"
	case "$major$minor" in '' | *[!0-9]*) return 1 ;; esac
	[ "$major" -gt 22 ] || { [ "$major" -eq 22 ] && [ "$minor" -ge 17 ]; }
}
node_ok || { say "Found no node 22.17 or newer (PATH has: $(node -v 2>/dev/null || echo none)). Exiting."; exit 1; }

# The shell Claude Code opens for its commands reads the profile again and can
# put an older node in /usr/local/bin first (seen in moppi jobs 36, 39, 40, 41).
# Every job therefore gets a last line saying where the right node is.
NODEBIN="$(dirname "$(command -v node)")"
TAIL="From the queue: the right Node ($(node -v)) is in $NODEBIN. Your shell may have an older node first in PATH. Start every shell command with: export PATH=$NODEBIN:\$PATH
From the queue: other projects' jobs wait while this job runs. If you start a local Supabase stack, stop it before you finish."

# Keeps zsh from asking about "insecure directories" in the middle of a job.
export ZSH_DISABLE_COMPFIX=true

command -v claude >/dev/null 2>&1 || { say "Cannot find \"claude\" in PATH. Exiting."; exit 1; }

# Keeps the Mac awake as long as the watcher lives.
caffeinate -i -w $$ &

say "Watcher started for $NAME. Repo: $REPO. Mode: $MODE. Node $(node -v), pnpm $(pnpm -v 2>/dev/null). Claude Code $(claude --version 2>/dev/null | head -1)"

waiting_said=""
while true; do
	if [ -e "$QUEUE/STOP" ]; then
		say "Found STOP. Exiting."
		exit 0
	fi

	job="$(ls "$QUEUE/pending"/*.md 2>/dev/null | sort | head -1)"
	if [ -z "$job" ]; then
		sleep 5
		continue
	fi
	name="$(basename "$job" .md)"

	if ! take_lock "$name"; then
		owner="$(cat "$LOCK/owner" 2>/dev/null)"
		if [ "$waiting_said" != "$owner" ]; then
			say "Job $name waits: ${owner#* } is running in another queue."
			waiting_said="$owner"
		fi
		sleep 10
		continue
	fi
	waiting_said=""

	mv "$job" "$QUEUE/running/$name.md"

	# The model and effort of the job: lines "<!-- model: opus -->" and
	# "<!-- effort: high -->" near the top of the job. Without them, Opus at
	# high effort.
	model="$(head -5 "$QUEUE/running/$name.md" | sed -n 's/^<!-- model: *\([a-z0-9.-]*\) *-->$/\1/p' | head -1)"
	effort="$(head -5 "$QUEUE/running/$name.md" | sed -n 's/^<!-- effort: *\([a-z]*\) *-->$/\1/p' | head -1)"
	model="${model:-opus}"
	effort="${effort:-high}"

	args=(-p --model "$model" --effort "$effort" --permission-mode "$MODE" --permission-prompts none --output-format stream-json --verbose)

	# A line "<!-- continue: <job name> -->" near the top resumes the Claude Code
	# session of that job, so an answer to a question lands in the same session.
	previous="$(head -5 "$QUEUE/running/$name.md" | sed -n 's/^<!-- continue: \(.*\) -->$/\1/p' | head -1)"
	if [ -n "$previous" ] && [ -f "$QUEUE/done/$previous.jsonl" ]; then
		session="$(grep -o '"session_id":"[^"]*"' "$QUEUE/done/$previous.jsonl" | head -1 | cut -d'"' -f4)"
		if [ -n "$session" ]; then
			args+=(--resume "$session")
			say "Job $name continues the session from $previous ($session)."
		else
			say "Job $name: found no session in $previous. Starting a new one."
		fi
	fi

	t0=$(date +%s)
	head0="$(git -C "$REPO" rev-parse HEAD 2>/dev/null)"
	title="$(grep -m1 '^# ' "$QUEUE/running/$name.md" | sed -e 's/^# //' -e 's/^Job [0-9a-z]*: *//')"
	echo ""
	echo "════════════════════════════════════════════════════════════════════"
	say "▶ Job $name started${title:+ – $title} ($model, effort $effort)"
	echo "────────────────────────────────────────────────────────────────────"
	echo "started $(date '+%Y-%m-%d %H:%M:%S')" > "$QUEUE/running/$name.status"

	(
		cd "$REPO" &&
			claude "${args[@]}" "$(cat "$QUEUE/running/$name.md")

$TAIL" \
				< /dev/null 2> "$QUEUE/running/$name.err" |
			tee "$QUEUE/running/$name.jsonl" |
			node "$SHARED/status.mjs" | tee "$QUEUE/running/$name.log"
		exit "${PIPESTATUS[0]}"
	)
	code=$?

	echo "finished $(date '+%Y-%m-%d %H:%M:%S') code $code" >> "$QUEUE/running/$name.status"
	for file in "$QUEUE/running/$name".*; do
		mv "$file" "$QUEUE/done/"
	done
	drop_lock
	spent=$(( $(date +%s) - t0 ))
	# Files read: the Read tool calls in the event stream, workers included.
	reads=$(grep -o '"name":"Read"' "$QUEUE/done/$name.jsonl" 2>/dev/null | wc -l | tr -d ' ')
	echo "────────────────────────────────────────────────────────────────────"
	if [ -n "$head0" ]; then
		new="$(git -C "$REPO" log --oneline "$head0..HEAD" 2>/dev/null)"
		if [ -n "$new" ]; then
			echo "  Commits in this job:"
			echo "$new" | sed 's/^/    /'
		fi
	fi
	if [ "$code" -eq 0 ]; then mark="■"; else mark="✗"; fi
	say "$mark Job $name finished with code $code after $((spent / 60)) min $((spent % 60)) s, ${reads:-0} file(s) read. Report: done/$name.log"
	echo "════════════════════════════════════════════════════════════════════"
	if [ -z "$(ls "$QUEUE/pending"/*.md 2>/dev/null)" ]; then
		say "The queue is empty. Waiting for the next job …"
	else
		# Lets a waiting watcher of another queue take the lock before this one takes it again.
		sleep 15
	fi
done
