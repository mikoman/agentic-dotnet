# Pi adapter

This package connects Pi (`@earendil-works/pi-coding-agent`) through its native configuration mechanisms. It stores no copied adapter here.

- Global instructions: `~/.pi/agent/AGENTS.md` is a symlink to `instructions/global.md`. Pi loads `AGENTS.md` from its agent directory in every working directory. Windows uses a managed generated file when symbolic links are unavailable.
- Personal skills: Pi discovers `~/.agents/skills` natively. `scripts/sync.sh` links personal skills from `skills/` there, so every harness shares them.
- Official .NET skills: Pi has no native `dotnet/skills` plugin marketplace. The `skills` array in `~/.pi/agent/settings.json` carries them instead. `scripts/pi-config-merge.js` adds the skills directory of each plugin in `config/plugins.yaml`. The directories come from the official cache (`~/.cache/agentic-dotnet/dotnet-skills`). The merge lists only directories that exist. Each run removes stale managed entries.
- Microsoft Learn MCP: configured once in `~/.pi/agent/mcp.json` under `mcpServers.microsoft-learn`. `scripts/pi-config-merge.js` writes it from the policy in `config/mcp.yaml`. The merge keeps your `enabled`, `exposure`, `toolExposure`, and `timeout` values for that server.

Limitations:

- Sync configures Pi only when `~/.pi/agent` exists. It does not follow `PI_CODING_AGENT_DIR` or `--agent-dir`.
- The merge keeps every other setting and server. It stops with a warning when a file is not strict JSON. The file then stays unchanged.
- Pi shows skills only when the `read` tool is available. A session with `--no-tools` lists no skills.
- Pi does not use the LSP servers in `dotnet/skills` plugins. Pi exposes only `SKILL.md` skills.
- A running Pi session keeps its old configuration. Run `/reload` or start a new session.
- Backups of `mcp.json` and `settings.json` under `backups/` use mode 0600. Git ignores them. Keep them local.
