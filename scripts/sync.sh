#!/usr/bin/env bash
set -euo pipefail

USER_HOME="${HOME:?HOME is required}"
USER_HOME="${AGENTIC_DOTNET_USER_HOME:-$USER_HOME}"
COPILOT_DIR="${COPILOT_HOME:-${USER_HOME}/.copilot}"
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
ROOT_DIR="${AGENTIC_DOTNET_HOME:-$(cd "${SCRIPT_DIR}/.." && pwd -P)}"
GLOBAL_INSTRUCTIONS="${ROOT_DIR}/instructions/global.md"
BACKUP_DIR="${ROOT_DIR}/backups/sync-$(date '+%Y-%m-%d-%H%M%S')"
WARNINGS=0
REPLACE_EXISTING="${AGENTIC_DOTNET_REPLACE_EXISTING:-0}"

note() { printf '[sync] %s\n' "$*"; }
warn() { printf '[sync] WARN: %s\n' "$*" >&2; WARNINGS=$((WARNINGS + 1)); }

backup_path() {
  local path="$1"
  [ -e "$path" ] || [ -L "$path" ] || return 0
  local relative="${path#/}"
  mkdir -p "${BACKUP_DIR}/$(dirname "$relative")"
  cp -a "$path" "${BACKUP_DIR}/${relative}"
}

ensure_symlink() {
  local target="$1" link="$2"
  mkdir -p "$(dirname "$link")"
  if [ -L "$link" ] && [ "$(readlink "$link")" = "$target" ]; then
    note "ok symlink $link"
    return 0
  fi
  if [ -e "$link" ] || [ -L "$link" ]; then
    backup_path "$link"
    if [ -L "$link" ]; then
      rm "$link"
    elif [ "$REPLACE_EXISTING" = "1" ]; then
      rm -rf "$link"
    else
      warn "left unrelated regular path in place: $link"
      return 0
    fi
  fi
  ln -s "$target" "$link"
  note "linked $link -> $target"
}

ensure_managed_file() {
  local source="$1" destination="$2" marker="$3"
  mkdir -p "$(dirname "$destination")"
  if [ -f "$destination" ] && cmp -s "$source" "$destination"; then
    note "ok file $destination"
    return 0
  fi
  if [ -e "$destination" ] || [ -L "$destination" ]; then
    backup_path "$destination"
  fi
  if [ -e "$destination" ] && ! grep -Fq "$marker" "$destination" 2>/dev/null; then
    if [ "$REPLACE_EXISTING" = "1" ]; then
      rm -rf "$destination"
    else
      warn "left unrelated file in place: $destination"
      return 0
    fi
  fi
  local temporary
  temporary=$(mktemp "${destination}.tmp.XXXXXX")
  cp "$source" "$temporary"
  mv "$temporary" "$destination"
  note "updated $destination"
}

[ -f "$GLOBAL_INSTRUCTIONS" ] || { printf 'missing %s\n' "$GLOBAL_INSTRUCTIONS" >&2; exit 1; }
command -v node >/dev/null 2>&1 || { printf 'Node.js 18 or later is required.\n' >&2; exit 1; }
mkdir -p "${ROOT_DIR}/skills" "${USER_HOME}/.agents/skills" "${USER_HOME}/.claude/skills" "$COPILOT_DIR"

ensure_symlink "$GLOBAL_INSTRUCTIONS" "${USER_HOME}/.codex/AGENTS.md"
claude_adapter=$(mktemp "${TMPDIR:-/tmp}/agentic-dotnet-claude.XXXXXX")
printf '<!-- Managed by .agentic-dotnet; edit %s instead. -->\n@%s\n' "$GLOBAL_INSTRUCTIONS" "$GLOBAL_INSTRUCTIONS" > "$claude_adapter"
ensure_managed_file "$claude_adapter" "${USER_HOME}/.claude/CLAUDE.md" '.agentic-dotnet'

# Extra Claude Code homes (for example the T3 Code provider ClaudePersonal) use the same adapter.
CLAUDE_HOMES=()
while IFS= read -r claude_home; do
  [ -n "$claude_home" ] && CLAUDE_HOMES+=("$claude_home")
done < <(node "${ROOT_DIR}/scripts/claude-homes.js")
for claude_home in ${CLAUDE_HOMES[@]+"${CLAUDE_HOMES[@]}"}; do
  ensure_managed_file "$claude_adapter" "${claude_home}/CLAUDE.md" '.agentic-dotnet'
done
rm -f "$claude_adapter"
ensure_symlink "$GLOBAL_INSTRUCTIONS" "${COPILOT_DIR}/copilot-instructions.md"
ensure_symlink "${ROOT_DIR}/adapters/copilot/mcp-config.json" "${COPILOT_DIR}/mcp-config.json"

if [ ! -d "${USER_HOME}/.omp/agent" ]; then
  mkdir -p "${USER_HOME}/.omp/agent"
  chmod 700 "${USER_HOME}/.omp/agent" 2>/dev/null || true
fi
ensure_symlink "$GLOBAL_INSTRUCTIONS" "${USER_HOME}/.omp/agent/AGENTS.md"
if ! node "${ROOT_DIR}/scripts/omp-mcp-merge.js" "${USER_HOME}/.omp/agent/mcp.json" "$BACKUP_DIR"; then
  warn 'OMP MCP merge failed'
fi

if [ -d "${USER_HOME}/.config/kilo" ]; then
  ensure_symlink "$GLOBAL_INSTRUCTIONS" "${USER_HOME}/.config/kilo/AGENTS.md"

  kilo_plugins=()
  while IFS= read -r plugin; do
    kilo_plugins+=("$plugin")
  done < <(awk '
    /^(core|standard|optional):/ { active=1; next }
    /^[A-Za-z_][A-Za-z0-9_-]*:/ { active=0 }
    active && /^[[:space:]]*-[[:space:]]+/ { sub(/^[[:space:]]*-[[:space:]]+/, ""); print }
  ' "${ROOT_DIR}/config/plugins.yaml")
  skills_paths=()
  for plugin in "${kilo_plugins[@]}"; do
    skills_paths+=("\"${USER_HOME}/.cache/agentic-dotnet/dotnet-skills/plugins/${plugin}/skills\"")
  done
  managed_prefix="${USER_HOME}/.cache/agentic-dotnet/dotnet-skills/plugins/"
  patch=$(printf '{"mcp":{"microsoft-learn":{"type":"remote","url":"https://learn.microsoft.com/api/mcp","enabled":true}},"skills":{"paths":[%s],"managedPrefix":"%s"}}' "$(IFS=,; printf '%s' "${skills_paths[*]}")" "$managed_prefix")
  if command -v node >/dev/null 2>&1; then
    if ! printf '%s' "$patch" | node "${ROOT_DIR}/scripts/kilo-config-merge.js" "${USER_HOME}/.config/kilo/kilo.jsonc" "$BACKUP_DIR"; then
      warn 'Kilo config merge failed'
    fi
  else
    warn 'node is required to merge Kilo config but was not found'
  fi
fi

if [ -d "${USER_HOME}/.config/opencode" ]; then
  ensure_symlink "$GLOBAL_INSTRUCTIONS" "${USER_HOME}/.config/opencode/AGENTS.md"
  if ! node "${ROOT_DIR}/scripts/opencode-config-merge.js" "${USER_HOME}/.config/opencode/opencode.json" "$BACKUP_DIR"; then
    warn 'OpenCode config merge failed'
  fi
fi

if [ -d "${USER_HOME}/.pi/agent" ]; then
  ensure_symlink "$GLOBAL_INSTRUCTIONS" "${USER_HOME}/.pi/agent/AGENTS.md"
  if ! node "${ROOT_DIR}/scripts/pi-config-merge.js" "${USER_HOME}/.pi/agent" "$BACKUP_DIR"; then
    warn 'Pi config merge failed'
  fi
fi

node "${ROOT_DIR}/scripts/cursor-adapter.js"
node "${ROOT_DIR}/scripts/review-adapter.js"
ensure_symlink "${ROOT_DIR}/adapters/code-review/rule.json" "${USER_HOME}/.opencodereview/rule.json"

for skill_dir in "${ROOT_DIR}"/skills/*; do
  [ -d "$skill_dir" ] || continue
  [ -f "$skill_dir/SKILL.md" ] || { warn "missing SKILL.md in $skill_dir"; continue; }
  skill_name=$(basename "$skill_dir")
  ensure_symlink "$skill_dir" "${USER_HOME}/.agents/skills/${skill_name}"
  ensure_symlink "$skill_dir" "${USER_HOME}/.claude/skills/${skill_name}"
  for claude_home in ${CLAUDE_HOMES[@]+"${CLAUDE_HOMES[@]}"}; do
    ensure_symlink "$skill_dir" "${claude_home}/skills/${skill_name}"
  done
done

SKILL_ROOTS=("${USER_HOME}/.agents/skills" "${USER_HOME}/.claude/skills")
for claude_home in ${CLAUDE_HOMES[@]+"${CLAUDE_HOMES[@]}"}; do
  SKILL_ROOTS+=("${claude_home}/skills")
done
for skills_root in "${SKILL_ROOTS[@]}"; do
  find "$skills_root" -mindepth 1 -maxdepth 1 -type l -print0 2>/dev/null | while IFS= read -r -d '' link; do
    target=$(readlink "$link")
    case "$target" in
      "${ROOT_DIR}/skills/"*)
        if [ ! -e "$link" ]; then rm "$link"; note "removed stale managed link $link"; fi
        ;;
    esac
  done
done

if [ -d "$BACKUP_DIR" ] && find "$BACKUP_DIR" -mindepth 1 -print -quit | grep -q .; then
  note "completed with $WARNINGS warning(s); backup: $BACKUP_DIR"
else
  rmdir "$BACKUP_DIR" 2>/dev/null || true
  note "completed with $WARNINGS warning(s)"
fi
