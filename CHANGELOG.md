# Changelog

All notable changes to this project are documented here.

## Unreleased

- Updated Impeccable from `skill-v4.3.1` to `skill-v4.13.16` (commit `df119e7`). The bundled engine moves from `0.1.5` to `0.1.51`. The launcher now verifies engine downloads against pinned digests in `scripts/engine-checksums.txt`. The release adds 12 files: mode and critique references, a motion reviewer agent, and the checksum list. Local `SKILL.md` changes are kept. The earlier copy is backed up under `backups/`.

## 1.5.0 - 2026-12-12

- Changed `asd-ste100` and `j-space` from always-loaded to on-demand. Together they added about 28 KB to every session. A compact set of writing rules in `instructions/global.md` now applies to all text. The full `asd-ste100` skill loads for procedures, tool descriptions, errors, agent instructions, system prompts, and documentation. `j-space` loads for multi-stage, multi-file, multi-session, or multi-agent tasks. Updated the install contract, guides, and source records.
- Moved the reviewed `dotnet/skills` baseline from `4be92ce` to `11b7f5f` (2026-12-11). The selected plugins changed only in skill text, references, agent notes, and versions. They add no hooks, MCP servers, or scripts. New skills include `csharp-expert`, `dotnet-breaking-changes`, `troubleshoot-binlog-mcp`, and `eliminate-redundant-restores`.
- Added `dotnet-winforms` to `excluded_by_default`. It is a new Windows-only upstream plugin.
- `scripts/update.js` now updates the extra Claude Code homes too. It retries a failed marketplace refresh once and then continues with a warning.
- `scripts/update.js` now audits and upgrades OMP plugins against the reviewed baseline. It backs up each OMP plugin first. It never passes `--dry-run` to a targeted OMP upgrade, because OMP applies that upgrade anyway.
- Doctor and the sync test now compare the resolved `@` import target of each `CLAUDE.md`. On Windows the same path can use an 8.3 alias or another case.
- Fixed doctor and update for the default Claude home. They now leave `CLAUDE_CONFIG_DIR` unset there. Setting it to `~/.claude` made Claude read `~/.claude/.claude.json` and miss user-scope MCP servers.
- Pinned GitHub Actions to commit SHAs (`actions/checkout` v7.0.1, `actions/setup-node` v7.2.0). Added a weekly Dependabot check for those pins.
- Removed four synonym-rotation findings from `instructions/global.md`. The ASD-STE100 linter now reports zero violations.
- Added extra Claude Code homes. `config/claude-homes.json` lists them. The first entry is `~/.claude_personal`, the home of the T3 Code provider ClaudePersonal. Sync writes the managed `CLAUDE.md` import and the shared skill links into each existing home. Install adds the official .NET marketplace, the declared plugins, and Microsoft Learn MCP through `CLAUDE_CONFIG_DIR`. It backs up `.claude.json` and `settings.json` first. Doctor checks each home. Unrelated skills such as `skills/synced` stay in place.
- Added Pi integration. A link at `~/.pi/agent/AGENTS.md` gives Pi the shared instructions. Pi discovers the shared skills from `~/.agents/skills`.
- Added a Pi config merge. It adds the Microsoft Learn MCP server to `~/.pi/agent/mcp.json` and the official .NET skill directories to the `skills` array in `~/.pi/agent/settings.json`. It keeps all other settings and servers. It lists only existing skill directories. Backups use mode 0600.
- Added Pi steps to install, sync, and doctor on both platforms. Added Pi adapter notes, tests, and release allowlist entries.

## 1.4.0 - 2026-11-16

- Added OpenCode integration. A link at `~/.config/opencode/AGENTS.md` now gives OpenCode the shared instructions. Without it, OpenCode 2.2.5 did not send them to the model.
- Added an OpenCode config merge. It adds the Microsoft Learn MCP server and the official .NET skill directories to `opencode.json`. It keeps all other settings and provider keys. It lists only existing skill directories, because OpenCode 2.2.5 loads no skills when the first path is missing. Backups use mode 0600.
- Added T3 Code support. T3 Code is a host with no configuration of its own. It uses the shared sources through its providers. Install prints its version and providers. Doctor checks the providers, their skill caches, and custom home paths. Doctor reads only non-secret fields.
- Added a minimum OpenCode version (2.0.0) to `config/tools.json`. Doctor warns about older versions.
- Added OpenCode and T3 Code adapter notes, tests, and release allowlist entries. Updated the documentation for seven harnesses and one host.
- Fixed `bootstrap.sh` on macOS Bash 3.2. An empty option list stopped it with an unbound variable error.

## 1.3.1 - 2026-10-27

- Removed six redundant Matt Pocock skills after reviewing overlap with J-Space and the shared workflows. Retained 18 specialist skills.
- Updated skill routing, source records, installation examples, invocation checks, and the release allowlist for the reduced collection.
- Added PowerShell cleanup of stale managed skill links. Added sync checks that preserve unrelated links and regular skill directories.

## 1.3.0 - 2026-10-27

- Added the complete pinned J-Space Cognition Suite, including 13 modules, seven references, Python helpers, and licensing files.
- Required J-Space across task and skill workflows through the canonical instructions. Preserved specialist procedures and invocation policies.
- Added the suite to portable release packages and documented its source, Python requirement, verification, and runtime limits.
- Excluded local `.jspace/` task state from Git.

## 1.2.2 - 2026-10-02

- Added one controlled retry for GitNexus invalid UTF-8 and FTS indexing failures. Preserved `--index-only` and serialized indexing.
- Required agents to distinguish failed refreshes, old status results, and successful indexes with degraded search.
- Added a GitNexus 1.6.12 minimum-version check to the shared doctor command, with version-comparison tests. GitNexus installation remains separate.
- Documented the reviewed CLI version, Node.js requirements, recovery limits, and long-running MCP restart requirement.

## 1.2.1 - 2026-10-01

- Added OMP harness integration: global `AGENTS.md` link into `~/.omp/agent`, shared skills through `~/.agents/skills`, official `dotnet/skills` plugins through OMP's Claude-compatible marketplace, and Microsoft Learn MCP merged into `~/.omp/agent/mcp.json` with other entries preserved.
- Included OMP merge tests in release packages and Windows release checks.

## 1.2.0 - 2026-10-01

- Replaced code review with a pinned Alibaba Open Code Review adaptation and generated shared review rules.
- Updated Impeccable to release 4.3.1. Recorded local scope changes and its native engine dependency.
- Clarified task authorization, review scope, language selection, and workflow boundaries.
- Added reviewed plugin versions and an explicit update command with backups.
- Replaced Cursor external plugin links with checked, backed-up deployments.
- Added bounded doctor checks and custom Copilot home support.
- Restricted packages and bootstrap to a reviewed file allowlist.
- Added shared Node.js validation and isolated installation tests for POSIX and Windows CI.
- Required Node.js 18 or later for the shared maintenance scripts.
- Fixed path comparisons for Windows short-name aliases in skill checks and installation tests.
- Updated GitHub Actions to their Node.js 24 runtime versions. Project tests still use Node.js 22.

## 1.1.3 - 2026-09-10

- Added ASD-STE100 version 0.4.0 from a pinned upstream commit, with its MIT license, references, examples, and linter.
- Required the skill for all authored text through the canonical instructions and shared harness adapters.
- Required parent agents to pass the text-output rule to delegated agents when the harness does not pass it to them.
- Updated the installation guides with shared skill paths, checks, and platform limits.

## 1.1.2 - 2026-09-09

- Added mandatory GitNexus indexing and code-discovery guidance to the shared harness instructions, including `analyze --index-only`, branch/worktree freshness checks, and source-search fallbacks.
- Added the 25 Matt Pocock engineering and productivity skills to the canonical shared skills tree.
- Added the Impeccable global skill for frontend design workflows.
- Documented portable third-party skill installation and shared discovery across supported local harnesses.
- Added GitNexus CLI installation instructions and upstream links to the shared workflow documentation.

## 1.1.0 - 2026-08-31

- Added portable bootstrap installers for macOS, Linux, and Windows.
- Added native PowerShell sync, install, doctor, and packaging scripts.
- Added backed-up conflict preservation and explicit replacement mode.
- Added versioned tar/zip packaging with SHA-256 checksums.
- Removed machine-specific paths from distributable configuration.
- Added Kilo integration through shared instructions, skills paths, and Microsoft Learn MCP.

## 1.0.0 - 2026-08-31

- Created the canonical global .NET/C# instruction source.
- Added declarative official-plugin and MCP policies.
- Added Codex, Claude Code, Cursor, and Copilot adapters.
- Installed the selected official .NET Agent Skills.
- Added idempotent install, sync, doctor, and conservative repository-cleanup scripts.
