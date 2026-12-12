# Portable installation

The distribution installs the same canonical configuration on macOS, Linux, and Windows. It does not install Codex, Claude Code, Copilot CLI, Git, Node, .NET, or an IDE. It configures whichever supported harnesses are already present and prepares adapters for absent harnesses.

Node.js 18 or later is required on every platform. See [maintenance](MAINTENANCE.md) for optional OCR installation, reviewed source versions, and validation commands.

The default destination is:

- macOS/Linux: `$HOME/.agentic-dotnet`
- Windows: `$HOME\.agentic-dotnet`

Set `AGENTIC_DOTNET_HOME` or pass `--target`/`-TargetRoot` to choose another destination.

## Build distributable archives

On macOS or Linux:

```sh
./scripts/package.sh
```

This creates a `.tar.gz`, a Windows-friendly `.zip`, and `SHA256SUMS` under `dist/`.

On Windows:

```powershell
.\scripts\package.ps1
```

This creates the zip package and checksum under `dist/`.

## Install on macOS or Linux

Extract the archive, enter its directory, and run:

```sh
./bootstrap.sh
```

Useful options:

- `--dry-run`: list package files that would be installed.
- `--skip-plugins`: install adapters without invoking plugin or MCP CLIs.
- `--no-verify`: skip the final doctor run.
- `--target PATH`: use a non-default central directory.
- `--replace-existing`: after backup, replace conflicting pre-existing harness instruction files. Without this flag they are preserved and reported.

The bootstrap copies only package-owned files, excludes reports/backups/Git metadata, backs up overwritten central files, runs the idempotent installer, and then runs the doctor.

## Install on Windows

Extract the zip, open PowerShell in its directory, and run:

```powershell
powershell -ExecutionPolicy Bypass -File .\bootstrap.ps1
```

PowerShell 7 is recommended, but the scripts target Windows PowerShell 5.1-compatible syntax.

Useful options:

```powershell
.\bootstrap.ps1 -DryRun
.\bootstrap.ps1 -SkipPlugins
.\bootstrap.ps1 -NoVerify
.\bootstrap.ps1 -ReplaceExisting
.\bootstrap.ps1 -TargetRoot D:\Tools\.agentic-dotnet
```

Windows tries file symbolic links first. If the account cannot create them, the sync script uses managed generated files for instruction/MCP adapters and directory junctions for skills. Unrelated existing files are backed up and preserved rather than overwritten.

## Harness behavior

- Codex receives its global `AGENTS.md`, official `dotnet/skills` marketplace plugins, shared personal skills, and Microsoft Learn MCP.
- Claude Code receives a generated import of the canonical instructions, official marketplace plugins, linked personal skills, and Microsoft Learn MCP.
- Copilot CLI receives global instructions, shared personal skills, and the centrally managed MCP configuration. The installer does not invent a `dotnet/skills` marketplace command when the installed Copilot version exposes no supported plugin mechanism.
- Cursor consumes shared skills through `~/.agents/skills`. Both platform scripts generate physical local plugin deployments. The installer prepares reviewed official .NET sources when Cursor is detected. External-target plugin links are not used.
- Kilo consumes shared skills through `~/.agents/skills`; the POSIX installer also configures its instructions, Microsoft Learn MCP, and official .NET skill paths when its config directory exists.
- OMP receives its user `AGENTS.md`, official `dotnet/skills` marketplace plugins through its Claude-compatible marketplace, shared personal skills through `~/.agents/skills`, and Microsoft Learn MCP merged into `~/.omp/agent/mcp.json`.
- OpenCode consumes shared skills through `~/.agents/skills`. When `~/.config/opencode` exists, both platform scripts also link its global `AGENTS.md` and merge the Microsoft Learn MCP server and official .NET skill directories into `opencode.json`. Without the `AGENTS.md` link, OpenCode does not receive the shared instructions.
- T3 Code is a host. It has no configuration of its own. It starts provider agents such as Claude Code, Codex, and OpenCode, and they use the adapters above. The installer prints its providers. The doctor checks them. See the [T3 Code adapter](adapters/t3code/README.md).

Both platform sync scripts expose shared skills to all eight harnesses. Windows Kilo instruction/MCP support remains partial. Cursor deployment files require a fresh-session check in Customize. Files alone do not prove runtime loading.

Missing harnesses produce warnings, not installation failures. Run the bootstrap again after installing a harness; the process is idempotent.

## Shared skills, including Matt Pocock's collection

This package includes [ASD-STE100](skills/ASD-STE100.md), [J-Space](skills/J-SPACE.md), [Impeccable](skills/IMPECCABLE.md), [Alibaba-based code review](skills/CODE-REVIEW.md), and 18 Matt Pocock skills. The retained inventory, overlap decisions, pins, invocation settings, and local changes are in [skills/MATTPOCOCK.md](skills/MATTPOCOCK.md). Miscellaneous and in-progress skills remain excluded.

### Restore on another machine

Clone this repository or extract a package built from a revision containing the collection, then run the platform bootstrap above. All bundled skill files are included, so restoring them needs no separate upstream download, Node package, or Matt Pocock plugin installation. `--skip-plugins` / `-SkipPlugins` still installs the bundled skills and their links.

There is one physical copy under `<central-root>/skills/<skill-name>/`. Both sync scripts expose it through:

| Harness | Discovery path, relative to the user's home directory |
| --- | --- |
| Codex | `.agents/skills/<skill-name>` |
| Claude Code | `.claude/skills/<skill-name>` |
| GitHub Copilot CLI | `.agents/skills/<skill-name>` |
| Cursor | `.agents/skills/<skill-name>` |
| Kilo | `.agents/skills/<skill-name>` |
| OMP | `.agents/skills/<skill-name>` |
| OpenCode | `.agents/skills/<skill-name>` |

These are symlinks, or directory junctions on Windows when required. Current [Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills), [Cursor](https://cursor.com/docs/skills), and [Kilo](https://kilo.ai/docs/customize/skills) documentation describes shared skill discovery. Installing the same collection again through a native plugin or a per-harness installer would create competing installations.

### ASD-STE100 and the text-output rule

`asd-ste100` follows the same central storage and discovery paths. The [canonical text-output rule](instructions/global.md#text-output) applies compact writing rules to all authored text. It loads the full skill for procedures, tool descriptions, errors, inter-agent instructions, system prompts, and documentation.
The [canonical J-Space rule](instructions/global.md#j-space-task-control) loads `j-space` for multi-stage, multi-file, multi-session, or multi-agent tasks. Other skills retain their normal triggers.

The [task and skill selection rules](instructions/global.md#task-and-skill-selection) apply across languages. Agents select skills for the affected component and task. .NET rules apply only to .NET components. Both platform adapters consume the same canonical file. Installed plugins remain available, but installation does not require their use for every task. See [Work in other languages](README.md#work-in-other-languages).

The requirement also applies to delegated agents. The parent agent must include it in their task instructions if the harness does not pass it to them.

After sync, start a fresh session in each installed harness. Check that it can identify the text-output rule and load `asd-ste100`. Check a normal answer for short sentences, clear actions, and preserved uncertainty. Ask for a tool description and check that the session loads the skill. A configured path alone does not prove that a running session loaded the rule.

The Windows Kilo limits above still apply. Shared skill discovery alone cannot impose a global writing rule. Hosted agents need their own supported instruction and skill distribution. See [the source and verification guide](skills/ASD-STE100.md).

### J-Space across task workflows

The package includes the complete [J-Space Cognition Suite](skills/J-SPACE.md) at a pinned revision.
Both sync scripts expose `j-space` through the same paths as other shared skills.
Agents load it for multi-stage, multi-file, multi-session, or multi-agent tasks and select the lightest suitable level. Direct answers and small edits do not load it.
Specialist skills retain their procedures and invocation policies.

The executable controllers require Python 3.10 or later. Use `python3` on macOS/Linux or `py -3` on Windows.
Keep controller state local. Installation does not register automatic event hooks.
Start a fresh session and check skill discovery and one representative task in each installed harness.

### Use the skills when needed

In Codex, the new skills are available on the next turn; if an existing session retains an old list, start a new session. Other harnesses may need a new session or reload. In Copilot CLI use `/skills reload`, `/skills list`, and `/skills info grilling`; in Cursor check Customize → Skills; in Kilo use `/reload` or start a new session; in OMP run `omp skill list` or start a new session. In OpenCode, run `opencode reload` when a background service runs. Then start a new session. In T3 Code, start a new thread. Check the skill picker/list where the installed harness provides one.

Request a retained specialist by name. Use `grilling` with `domain-modeling` when an interview needs glossary or ADR updates. J-Space controls execution and continuation state for larger tasks.
Before adopting tracker and domain-document conventions, invoke `setup-matt-pocock-skills` **inside the application repository**.
It configures project-local `docs/agents/*.md` and an existing `AGENTS.md` or `CLAUDE.md`. The global installation makes the skills available.

The included Bash templates in `wizard` and `diagnosing-bugs` need Bash when invoked, including Git Bash or WSL on Windows. Tracker workflows need the chosen tracker tooling and authorization; local Markdown is supported. Skill discovery alone does not install those dependencies or execute the templates.

### Add selected skills later

First inspect the desired skill and its supporting files at a specific upstream commit, check for name collisions, and identify any companion skills it invokes. Keep each skill as a complete directory directly under the central `skills/` tree. For example, these commands restore `tdd` only if its central directory is missing; it is already included in this package.

macOS/Linux, with Codex's bundled installer:

```sh
agentic_root="${AGENTIC_DOTNET_HOME:-$HOME/.agentic-dotnet}"
matt_ref=3cca18b368ae95cdbdebbff572ccafa662551015
python3 "$HOME/.codex/skills/.system/skill-installer/scripts/install-skill-from-github.py" \
  --repo mattpocock/skills --ref "$matt_ref" \
  --path skills/engineering/tdd \
  --dest "$agentic_root/skills" && \
curl --fail --location "https://raw.githubusercontent.com/mattpocock/skills/$matt_ref/LICENSE" \
  --output "$agentic_root/skills/tdd/LICENSE"
```

Windows:

```powershell
$AgenticRoot = if ($env:AGENTIC_DOTNET_HOME) { $env:AGENTIC_DOTNET_HOME } else { Join-Path $HOME '.agentic-dotnet' }
$MattRef = '3cca18b368ae95cdbdebbff572ccafa662551015'
py "$HOME\.codex\skills\.system\skill-installer\scripts\install-skill-from-github.py" `
  --repo mattpocock/skills --ref $MattRef `
  --path skills/engineering/tdd `
  --dest (Join-Path $AgenticRoot 'skills')
if ($LASTEXITCODE -ne 0) { throw 'Skill installation failed; preserve the existing directory and inspect the error.' }
Invoke-WebRequest "https://raw.githubusercontent.com/mattpocock/skills/$MattRef/LICENSE" `
  -OutFile (Join-Path $AgenticRoot 'skills/tdd/LICENSE')
```

Use the actual configured Codex home if it differs from the default. Replace the `--path` value and licence destination with the chosen skill's paths. Multiple directories can follow `--path`. For an explicitly requested miscellaneous skill, an example at this pinned commit is `skills/misc/scaffold-exercises`; for an unfinished skill, use its reviewed `skills/in-progress/<name>` path. Include `LICENSE` from the same upstream revision in every added skill directory. Record the added skill, source path, and commit in `skills/MATTPOCOCK.md`.

If Codex or Python is unavailable, clone/download the pinned upstream revision into a temporary directory, copy only the selected complete skill directories and upstream licence into the canonical tree, and retain the same source record. Do not copy upstream's `.agents`, plugin registration, repository hooks, or Git metadata into the central repository.

### Update, sync, and verify

The downloader refuses existing destination directories. For an update, download the reviewed revision to a staging directory first, compare it with the installed skills, and move each replaced central directory into `backups/mattpocock-update-<timestamp>/` before installing its replacement. Preserve local edits, update the source record and licences, and select any new/retired skills explicitly. Normal bootstrap restores the vendored snapshot; it does not track upstream `main` or run `npx skills update`.

Both sync scripts remove stale managed skill links after a central skill directory is removed. They preserve unrelated links and regular directories.

After an addition, removal, or update, run all three scripts from the central root:

```sh
./scripts/sync.sh
./scripts/install.sh
./scripts/doctor.sh
git diff --check
git status --short
```

```powershell
.\scripts\sync.ps1
.\scripts\install.ps1
.\scripts\doctor.ps1
git diff --check
git status --short
```

Verify every selected skill's `SKILL.md` and supporting files through both shared link trees, then reload the installed harnesses. Preserve unrelated skills when a discovery path conflicts. Commit the skill files, licences, source record, and documentation to this central Git repository; keep backups and staging data out of Git. Hosted/cloud agents require their own supported distribution mechanism and cannot rely on these local links.

## Updates and recovery

Run the bootstrap from a newer extracted package to update package-owned files. Existing central files that differ are copied into:

`~/.agentic-dotnet/backups/bootstrap-<timestamp>/package-overwrite/`

Harness configuration replaced by sync is backed up separately under:

`~/.agentic-dotnet/backups/sync-<timestamp>/`

The installer never stores credentials in this repository and does not modify application repositories.
