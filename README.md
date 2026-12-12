# agentic-dotnet

[![Build status](https://github.com/mikoman/agentic-dotnet/actions/workflows/validate.yml/badge.svg)](https://github.com/mikoman/agentic-dotnet/actions/workflows/validate.yml)

`agentic-dotnet` keeps your local coding-agent configuration in one directory. It supports Codex, Claude Code, GitHub Copilot CLI, Cursor, Kilo, OMP, OpenCode, and Pi. It also checks the agents that the T3 Code desktop host starts.

A **harness** is the application that runs an agent. This repository gives supported harnesses shared instructions, reusable skills, and selected external tools. A **host** such as T3 Code starts harnesses and has no configuration of its own.

The package contains:

- One instruction source for text output, development across languages, and conditional .NET/C# rules.
- 22 shared skills: ASD-STE100, J-Space, Impeccable, Alibaba-based code review, and 18 Matt Pocock skills.
- A list of official .NET plugins to install where the harness supports them.
- A minimal Model Context Protocol (MCP) policy for external tools.
- Install, sync, check, and package scripts for macOS, Linux, and Windows.

The package configures existing applications. Install your agent applications, development tools, and account credentials separately.

## Contents

- [Requirements](#requirements)
- [Install](#install)
- [Harness support](#harness-support)
- [Check the installation](#check-the-installation)
- [Use the shared skills](#use-the-shared-skills)
- [Work in other languages](#work-in-other-languages)
- [Use GitNexus](#use-gitnexus)
- [Change the configuration](#change-the-configuration)
- [Update and recover](#update-and-recover)
- [Solve common problems](#solve-common-problems)
- [Build packages and contribute](#build-packages-and-contribute)

## Requirements

Choose the harnesses that you want to use. You do not need all eight.

| Requirement | When you need it |
| --- | --- |
| An installed agent application | To use the shared instructions and skills. |
| Git | To clone or update this repository. The POSIX installer also uses Git for the official .NET cache. |
| Bash and standard Unix tools | To run the macOS/Linux scripts. |
| PowerShell | To run the Windows scripts. Use PowerShell 7 where possible. The scripts target Windows PowerShell 5.1 syntax. |
| Network access | To download the package, install official plugins, or use Microsoft Learn MCP. |
| Node.js 18 or later | Required by shared install, sync, doctor, update, and package checks on all platforms. |
| Python 3 | To run the ASD-STE100 linter or Codex's GitHub skill installer. J-Space controllers require Python 3.10 or later. |
| A suitable .NET SDK | To work on .NET applications. This package does not install an SDK. |

The CLI installer commands require the relevant executables on `PATH`. Sign in to each harness through its normal account process.

## Install

The default central directory is `$HOME/.agentic-dotnet` on macOS/Linux and `$HOME\.agentic-dotnet` on Windows.

Keep this directory after installation. Harness links refer to its files.

### Install from Git

Use these commands for a new installation. If the central directory already exists, follow [Update and recover](#update-and-recover).

**macOS/Linux:**

```sh
git clone https://github.com/mikoman/agentic-dotnet.git "$HOME/.agentic-dotnet"
cd "$HOME/.agentic-dotnet"
./bootstrap.sh
```

**Windows:**

```powershell
git clone https://github.com/mikoman/agentic-dotnet.git "$HOME\.agentic-dotnet"
Set-Location "$HOME\.agentic-dotnet"
powershell -ExecutionPolicy Bypass -File .\bootstrap.ps1
```

Bootstrap installs the central files, runs the installer, and runs the doctor check. If the checkout already occupies the target directory, bootstrap uses it directly.

If you run bootstrap from another directory, it copies the package to the central directory. Edit the installed central copy afterward.

### Install from a release

1. Open [GitHub Releases](https://github.com/mikoman/agentic-dotnet/releases).
2. Download the `.tar.gz` for macOS/Linux or the `.zip` for Windows.
3. Download `SHA256SUMS` from the same release.
4. Compare the archive's SHA-256 hash with its entry in `SHA256SUMS`.
5. Extract the archive.
6. Open a terminal in the extracted directory.
7. Run the bootstrap command for your platform from the previous section.

For release `v1.5.0`, these commands calculate the archive hash:

```sh
# macOS
shasum -a 256 agentic-dotnet-1.5.0.tar.gz

# Linux
sha256sum agentic-dotnet-1.5.0.tar.gz
```

```powershell
Get-FileHash .\agentic-dotnet-1.5.0.zip -Algorithm SHA256
```

Use the actual archive name for another release. Continue only when the hash matches.

### Installation options

| macOS/Linux option | Windows option | Effect |
| --- | --- | --- |
| `--dry-run` | `-DryRun` | List planned file copies without changing files or harness configuration. |
| `--skip-plugins` | `-SkipPlugins` | Skip plugin and MCP CLI commands. Sync still prepares skills, instruction adapters, and MCP configuration files. |
| `--no-verify` | `-NoVerify` | Skip the final doctor check. |
| `--target PATH` | `-TargetRoot PATH` | Choose the central directory. |
| `--replace-existing` | `-ReplaceExisting` | Permit replacement of conflicting regular harness files after backup. |

For example, install shared skills and adapters without plugin CLI commands:

```sh
./bootstrap.sh --skip-plugins
```

```powershell
.\bootstrap.ps1 -SkipPlugins
```

This option is not a complete offline mode. It does not disable MCP configuration or network access during later skill use.

### Use a custom central directory

Set `AGENTIC_DOTNET_HOME` to the chosen path before bootstrap. For example:

```sh
export AGENTIC_DOTNET_HOME="$HOME/Tools/agentic-dotnet"
./bootstrap.sh
```

```powershell
$env:AGENTIC_DOTNET_HOME = 'D:\Tools\agentic-dotnet'
.\bootstrap.ps1
```

Keep the same setting for later bootstrap runs. If you also pass a target option, use the same path in both settings.

### Preserve existing configuration

Review each warning before using the replacement option. Sync normally preserves unrelated regular files and reports conflicts. It can replace existing links at managed paths.

Bootstrap saves changed central files under `backups/bootstrap-<timestamp>/package-overwrite/`. Sync saves conflicting harness paths under `backups/sync-<timestamp>/`.

After you inspect a conflict and its backup, you can permit replacement:

```sh
./bootstrap.sh --replace-existing
```

```powershell
.\bootstrap.ps1 -ReplaceExisting
```

## Harness support

The scripts use links, imports, or generated adapters to distribute the central instructions. They keep one physical copy of each shared skill.

| Harness | Instruction and tool setup | Shared skill path |
| --- | --- | --- |
| Codex | Global `AGENTS.md`, official .NET marketplace plugins, and Microsoft Learn MCP. | `~/.agents/skills/<skill-name>` |
| Claude Code | Global `CLAUDE.md` import, official .NET marketplace plugins, and Microsoft Learn MCP. | `~/.claude/skills/<skill-name>` |
| GitHub Copilot CLI | Global instructions and Microsoft Learn MCP configuration. This installer does not automate official .NET plugin installation for Copilot. | `~/.agents/skills/<skill-name>` |
| Cursor | Both platforms generate a physical local instruction/MCP plugin. The installer deploys reviewed official plugins when Cursor is detected. | `~/.agents/skills/<skill-name>` |
| Kilo | POSIX scripts prepare global instructions, Microsoft Learn MCP, and official .NET skill paths. | `~/.agents/skills/<skill-name>` |
| OMP | Global `AGENTS.md`, official .NET marketplace plugins, and Microsoft Learn MCP merged into `~/.omp/agent/mcp.json`. | `~/.agents/skills/<skill-name>` |
| OpenCode | Global `AGENTS.md`, Microsoft Learn MCP, and official .NET skill directories merged into `~/.config/opencode/opencode.json`. | `~/.agents/skills/<skill-name>` |
| Pi | Global `AGENTS.md`, Microsoft Learn MCP merged into `~/.pi/agent/mcp.json`, and official .NET skill directories merged into `~/.pi/agent/settings.json`. | `~/.agents/skills/<skill-name>` |
| T3 Code | A host. It starts Claude Code, Codex, OpenCode, and other providers. Each provider uses its own row above. Doctor checks the providers that T3 Code runs. | Not applicable |

`~` means your home directory. Windows uses the equivalent paths under your user profile.

Windows tries symbolic links first. Without link permission, sync uses generated instruction files and directory junctions for skills.

Both platform scripts expose the shared skills to all eight harnesses. The PowerShell scripts configure the remaining instructions, plugins, and MCP integration for Codex, Claude Code, OMP, OpenCode, Pi, and Copilot CLI.

Cursor plugins are generated deployment copies under `~/.cursor/plugins/local`. Their source remains central or in the reviewed official cache. External-target plugin symlinks are not used. Sync backs up managed deployments and refuses unreviewed local edits. Check Customize after a reload to confirm runtime loading.

Windows Kilo instruction/MCP setup remains partial. Shared skill paths alone do not establish full Kilo support.

Copilot adapters honor `COPILOT_HOME`. Claude `2.1.277+` can load `AGENTS.md` under its documented conditions. The existing `CLAUDE.md` import remains a compatibility adapter. See [Claude memory rules](https://code.claude.com/docs/en/memory).

On macOS/Linux, Kilo setup requires an existing `~/.config/kilo` directory. Official Kilo skills use a shared cache through `skills.paths`. Kilo does not receive the official plugins' language servers through this mechanism.

OMP consumes the central sources through its native mechanisms. `~/.omp/agent/AGENTS.md` links the global instructions and shadows other user-level context files. OMP discovers shared skills from `~/.agents/skills` through its `agents` provider (`skills.enableAgentsUser`). Official .NET plugins install through OMP's Claude-compatible plugin marketplace as `dotnet-agent-skills`. Sync merges the Microsoft Learn MCP entry into `~/.omp/agent/mcp.json` and preserves other servers and settings. Named OMP profiles (`omp --profile <name>`) use a separate agent directory and are not configured by these scripts.

OpenCode consumes the central sources through its native mechanisms. Setup needs an existing `~/.config/opencode` directory. The file `~/.config/opencode/AGENTS.md` links the global instructions. Without that link, OpenCode does not send the shared instructions to the model. The `@` import in `~/.claude/CLAUDE.md` does not reach OpenCode. OpenCode discovers shared skills from `~/.agents/skills`. Sync merges the Microsoft Learn MCP entry and the official .NET skill directories into `opencode.json`. It lists only skill directories that exist, because OpenCode 2.2.5 loads no skills when the first listed path is missing. The merge preserves all other settings, including provider keys. It stops with a warning when the file is not strict JSON. A running OpenCode background service keeps its old configuration until you run `opencode reload`.

Pi consumes the central sources through its native mechanisms. Setup needs an existing `~/.pi/agent` directory. The file `~/.pi/agent/AGENTS.md` links the global instructions. Pi discovers shared skills from `~/.agents/skills`. Pi has no `dotnet/skills` marketplace, so sync lists the official .NET skill directories in the `skills` array of `~/.pi/agent/settings.json`. It lists only directories that exist. Sync also merges the Microsoft Learn MCP entry into `~/.pi/agent/mcp.json`. The merge preserves all other settings and servers. It stops with a warning when a file is not strict JSON. Sync does not follow `PI_CODING_AGENT_DIR`. See the [Pi adapter notes](adapters/pi/README.md).

Missing applications produce warnings. Install the application separately. Then run bootstrap again.

### T3 Code

T3 Code is a desktop host. It has no instruction, skill, or MCP settings of its own. It starts provider agents, and each agent reads its own user configuration. Sync and install prepare that configuration. So T3 Code uses the shared sources through its providers.

| T3 provider | Prepared by |
| --- | --- |
| `claudeAgent` | The Claude Code row in the table above. An instance with a custom `homePath` gets the same setup when `config/claude-homes.json` lists that home (see below). |
| `codex` | The Codex row. |
| `opencode` | The OpenCode row. This provider needs the `AGENTS.md` link to receive the shared instructions. |
| `cursor` | The Cursor row. |

Install prints the T3 Code version and the providers that it runs. Doctor reads the T3 settings file and provider caches. It reads only non-secret fields. It reports providers that have no adapter, providers that use a custom home path, and shared skills that the T3 skill cache lacks.

To use the package with T3 Code:

1. Install T3 Code and open it once.
2. Run `./bootstrap.sh` or `.\bootstrap.ps1`.
3. Start a new thread in T3 Code.
4. Run the doctor.

T3 Code lists skills for Claude Code and Codex. It lists none for OpenCode, but OpenCode still loads them. A remote T3 environment runs providers on its own machine. Run this package on the machine that hosts the T3 server. See the [T3 Code adapter](adapters/t3code/README.md) for limits.

### Extra Claude Code homes

A T3 Code provider such as ClaudePersonal runs Claude Code with its own configuration directory (`CLAUDE_CONFIG_DIR`, for example `~/.claude_personal`). That home does not read `~/.claude`. List each such home in `config/claude-homes.json`. Sync skips homes that do not exist. For each listed home:

- Sync writes `CLAUDE.md` with the managed import of `instructions/global.md`. It links every canonical skill into `<home>/skills`. It keeps other entries, such as `skills/synced`.
- Install runs the Claude Code plugin commands with `CLAUDE_CONFIG_DIR` set to that home. It adds the `dotnet-agent-skills` marketplace, installs the plugins from `config/plugins.yaml`, and adds Microsoft Learn MCP once. It saves `.claude.json` and `settings.json` under `backups/install-<timestamp>/` before the first change.
- Doctor checks the import, the skill links, the plugins, and the MCP entry for each home.

Start a new thread after sync. A running session keeps its old instructions. The home `~/.claude-openrouter` is not listed. It uses a gateway with its own settings, so add it only after you review them.

### Hosted and remote agents

Local links do not make skills available to cloud agents or remote machines. Configure their instructions and skills through a supported repository, account, organization, or marketplace mechanism.

## Check the installation

Run the doctor from the central directory:

```sh
./scripts/doctor.sh
```

```powershell
.\scripts\doctor.ps1
```

The doctor checks adapters, shared skill paths, and available plugin/MCP status. It reports `PASS`, `WARN`, and `FAIL` results. A warning can indicate an absent application or an unavailable status check. Inspect every failure before using the configuration.

On macOS/Linux, supply a development directory to scan for duplicate agent configuration:

```sh
./scripts/doctor.sh /path/to/development/root
```

This scan reports files. It does not delete application files. Without a directory argument, the doctor skips this scan.

Then check the running harness:

1. Start a fresh agent session.
2. Check that its skill list contains `asd-ste100`, `j-space`, and `grilling`.
3. Ask it to identify the shared text-output and J-Space rules. A direct question should not load `j-space`.
4. Check a normal answer for clear sentences and preserved technical meaning.

In Copilot CLI, use `/skills reload`, `/skills list`, and `/skills info asd-ste100`. See the [Copilot skill guide](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills).

In OMP, run `omp skill list` and `omp plugin list`. The skill list should include `asd-ste100`, `j-space`, and `grilling` with the `agents:user` source. The plugin list should show each `*@dotnet-agent-skills` entry.

In Cursor, open the Skills view under Customize. See the [Cursor skill guide](https://cursor.com/docs/skills). Use the current skill picker or reload command in other harnesses.

In Pi, run `pi mcp list` to check the Microsoft Learn connection. Start a new session and type `/skill:` to see the skill commands. The list should include `asd-ste100`, `j-space`, `grilling`, and the official .NET skills. Pi shows skills only when the `read` tool is available.

In OpenCode, start a new session. Ask it to identify the shared text-output rule. Run `opencode reload` first when a background service is running.

In T3 Code, start a new thread with each provider that you use. Ask it to identify the shared rules. The doctor reports the T3 skill caches for Claude Code and Codex.

Correct file paths prove configuration. They do not prove that every running agent loaded or followed the instructions.

## Use the shared skills

The repository includes 22 skills. Bootstrap installs their files without a separate download from each skill author.

| Collection | Purpose | Start here |
| --- | --- | --- |
| ASD-STE100 | Clear text for people and agents. The shared instructions load it for procedures, tool descriptions, errors, agent instructions, and documentation. | [Source and use](skills/ASD-STE100.md) |
| J-Space Cognition Suite | Task state, source evidence, verification, and recovery for multi-stage tasks. | [Source and use](skills/J-SPACE.md) |
| Matt Pocock, 18 skills | Specialist planning, debugging, testing, teaching, and agent-document workflows. | [Inventory and overlap review](skills/MATTPOCOCK.md) |
| Alibaba-based code review | Scope-aware Git review, with direct source review when OCR is unavailable. | [Source, tools, and privacy](skills/CODE-REVIEW.md) |
| Impeccable 4.3.1 | Interface design, audits, and visual changes. | [Source and runtime](skills/IMPECCABLE.md) |

### ASD-STE100

The [text-output rule](instructions/global.md#text-output) applies a compact set of writing rules to all authored text. That covers answers, questions, progress messages, documentation, comments, commit messages, and UI text. Agents load the full `asd-ste100` skill for procedures, tool descriptions, errors, agent instructions, system prompts, and documentation. They also load it when the user asks for STE text.

The skill is about 16 KB. Loading it only for those triggers keeps it out of short answers. Anthropic and OpenAI both advise a short always-on instruction file, with procedures loaded on demand.

Agents use Strict mode for procedures and tool instructions. They use STE-flavored mode for other prose. They must preserve facts, uncertainty, technical terms, and the requested language.

Delegated agents must receive the same requirement when their harness does not pass the central instructions to them. A later explicit user style request can override the style.

To check a document with the included linter:

```sh
python3 skills/asd-ste100/scripts/ste-lint.py path/to/document.md
```

On Windows, use `py` instead of `python3`. The linter uses simple text patterns. Review each finding before changing text, identifiers, or URLs.

The skill guides writing. It does not intercept responses or prove certified ASD-STE100 compliance.

### J-Space

The [J-Space rule](instructions/global.md#j-space-task-control) loads `j-space` when a task has several dependent stages, spans several files or sessions, coordinates agents, or needs durable state. Direct answers, single lookups, and small edits do not load it.
After loading, agents select its lightest suitable level.

The complete suite includes 13 modules and Python helpers for persistent state and verification gates.
Its controllers need Python 3.10 or later. Installation prepares discovery through the existing shared skill paths.
Check [source and verification details](skills/J-SPACE.md) for the pinned revision, runtime checks, and limits.

### Matt Pocock skills

Request a retained skill by name, such as `$grilling` or `$tdd` in Codex. J-Space supplies task control for larger tasks.
Use `grilling` with `domain-modeling` when a planning interview needs glossary or ADR updates.
The [overlap review](skills/MATTPOCOCK.md#overlap-review) records the six removed skills and their replacements.

Before adopting the engineering workflows, run `setup-matt-pocock-skills` inside the application repository. That skill configures the project's issue tracker, triage labels, and domain documents.

Central installation does not run this project setup. Miscellaneous and unfinished upstream skills remain opt-in. Install the complete shared collection once to avoid duplicate plugins or separate harness copies.

### Impeccable

Use `$impeccable` in Codex or a command such as `/impeccable audit` in a compatible harness.

The shared skill does not enable project hooks automatically. If a project needs edit-detection hooks, follow the included [hook guide](skills/impeccable/reference/hooks.md). Review the project changes and any harness trust prompt.

### Skill dependencies

A skill can need tools that bootstrap does not install. Impeccable uses a versioned native engine. Its launcher can download that engine on first use. The `wizard` and `diagnosing-bugs` templates need Bash, including Git Bash or WSL on Windows.

Tracker workflows need the chosen tracker tool and account access. Matt Pocock's setup also supports local Markdown files.

## Work in other languages

The directory name `agentic-dotnet` does not limit the languages you can use. The [shared instructions](instructions/global.md#task-and-skill-selection) select skills by task and affected component.

The agent follows this process before code changes:

1. Identify the component's language, framework, runtime, and build tools from its files.
2. Inspect the available skill names and descriptions in the current harness.
3. Load relevant skills according to their invocation rules.
4. State the selected skills and planned validation commands.
5. Use the repository's tools to check the change.

The shared library already contains workflows for debugging, reviews, module design, and research. Those workflows can apply across languages. Check their examples and tool requirements against the repository. See the [skill inventory](skills/MATTPOCOCK.md) for their invocation rules.

These examples describe selection, not an additional installation list:

| Affected work | Skill selection and validation |
| --- | --- |
| C# API or EF Core code | Use the relevant official .NET skill. Check the affected .NET projects. |
| TypeScript UI in a repository with a C# backend | Use a suitable UI or TypeScript skill when available. Use the frontend's scripts and lockfile to select checks. |
| Python, Rust, or Go code | Use a relevant installed skill or general workflow. Use that component's tools and primary documentation. |
| A change to both frontend and backend | Select skills separately for each component. Check both components and their shared contract. |

Installed skills remain available. The instructions select which skills the agent uses for a task. They do not unload plugins or remove skill descriptions from the harness. Actual selection depends on the running agent.

The .NET rules apply only to affected .NET components. Microsoft Learn MCP remains available for Microsoft APIs and services. Other work uses the relevant maintainers' documentation.

The [project style and structure rules](instructions/global.md#project-style-and-structure) require code that matches the affected project. Project conventions take priority over style examples in official .NET skills and other external guidance. This includes braces, multiline blocks, naming, and file structure. Agents must compare their changes with local examples before finishing.

If no suitable skill exists, the agent can continue with repository conventions and primary documentation. Additional skill installation requires task authorization. Use [Add or update a skill](#add-or-update-a-skill) to add a selected skill globally.

The installer still uses the .NET plugin selection in `config/plugins.yaml`. It does not automatically install another language's plugins when you open a project.

## Use GitNexus

GitNexus builds an index of code relationships. The [central GitNexus rules](instructions/global.md#gitnexus-indexing-and-code-discovery) tell agents when to index, search, and refresh a checkout.

This package distributes those rules. It does not install GitNexus or register a GitNexus MCP server. `config/tools.json` records the minimum stable version, **1.6.12**. Doctor warns about older, prerelease, missing, or unrecognized versions. A version check does not prove index health.

For a separate CLI installation, follow the [official installation guide](https://github.com/abhigyanpatwari/GitNexus#quick-start). GitNexus 1.6.12 requires Node.js `^22.18.0 || >=24.11.0`. Its requirement is separate from this package's Node.js 18 minimum. Inspect the installed version before an upgrade. To install the reviewed stable version on macOS, Linux, or Windows:

```sh
npm install --global gitnexus@1.6.12
gitnexus --version
```

From the relevant repository or worktree, use:

```sh
gitnexus analyze --index-only
gitnexus status
```

Always keep `--index-only`. Plain indexing and setup commands can create competing instructions, skills, or hooks.

Keep each index in its own checkout. Check freshness after source changes or branch changes. When GitNexus is unavailable or cannot index relevant files, use source searches and compiler tools.

For invalid UTF-8 or FTS errors, follow the bounded recovery procedure in the [central GitNexus rules](instructions/global.md#gitnexus-indexing-and-code-discovery). The [upstream incremental-index issue](https://github.com/abhigyanpatwari/GitNexus/issues/3031) records a matching failure. It does not by itself prove that source files have invalid encoding. [Version 1.6.12](https://github.com/abhigyanpatwari/GitNexus/releases/tag/v1.6.12) includes index-lock and database-checkpoint fixes. It is not a guarantee against every FTS failure.

`npx gitnexus` can resolve an existing executable. Switching from `gitnexus` to `npx gitnexus` does not by itself establish a different version or fix an index. Restart long-running GitNexus MCP sessions after an upgrade so they load the new executable.

The CLI supports this workflow without MCP. Review the upstream [license](https://github.com/abhigyanpatwari/GitNexus/blob/main/LICENSE) and [commercial options](https://github.com/abhigyanpatwari/GitNexus#enterprise) before commercial adoption.

## Change the configuration

Edit the central source for the behavior you want to change:

| Path | Purpose |
| --- | --- |
| `instructions/global.md` | Text output, GitNexus, shared development rules, skill selection, and conditional .NET/C# instructions. |
| `skills/<skill-name>/` | One complete copy of a personal or third-party skill. |
| `config/plugins.yaml` | Official .NET plugin selection and harness policy. |
| `config/mcp.yaml` | External tool policy without credentials. |
| `adapters/` | Links, imports, and generated harness files. |
| `scripts/` | Install, sync, check, and package commands. |
| `backups/` | Local recovery files outside Git. |
| `reports/` | Local reports outside Git. |
| `dist/` | Generated archives outside Git. |

Keep shared behavior in `instructions/global.md`. Sync regenerates adapters, so direct edits to generated files can disappear.

### Select official .NET plugins

The installer reads the `core`, `standard`, and `optional` groups in [config/plugins.yaml](config/plugins.yaml). **It installs entries from all three groups.** The `optional` group is not an interactive prompt.

The current selection contains:

- `dotnet`, `dotnet-aspnetcore`, `dotnet-data`, and `dotnet-nuget`.
- `dotnet-msbuild`, `dotnet-diag`, `dotnet-upgrade`, `dotnet-maui`, `dotnet-blazor`, and `dotnet-ai`.

The installer excludes the `excluded_by_default` group. That group contains testing, advanced, template-engine, .NET 11, and Windows Forms plugins.

Edit the selection before installation if you need a smaller set. Deleting an entry does not uninstall an existing marketplace plugin. Use the harness's supported uninstall command when needed.

Official content stays in the harness marketplace or shared cache. Keep it outside the personal `skills/` directory. See the [official .NET skills project](https://github.com/dotnet/skills).

### Configure external tools

The current MCP setup uses Microsoft Learn at `https://learn.microsoft.com/api/mcp`. It preserves existing GitHub integration and avoids duplicate GitHub servers.

The [MCP policy](config/mcp.yaml) excludes global filesystem, shell, generic search, database, production-infrastructure, and Playwright defaults.

The scripts and adapters implement this policy. Editing the YAML alone does not generate arbitrary server configurations. Follow [INSTALL_NEW_HARNESS.md](INSTALL_NEW_HARNESS.md) when extending tool integration.

Keep credentials outside this repository. Use each harness's normal authentication mechanism.

### Add or update a skill

1. Inspect the skill instructions, scripts, hooks, and supporting files.
2. Check for an existing skill with the same name.
3. Choose a specific upstream commit for a third-party skill.
4. Place the complete directory under `skills/<skill-name>/`.
5. Retain its license and source record.
6. Run the platform sync script.
7. Run the platform installer with its plugin-skip option.
8. Run the doctor.
9. Start a fresh harness session.

For your own skill, create `skills/<skill-name>/SKILL.md`. Keep its references and scripts in the same directory.

For GitHub downloads, use Codex's bundled installer with an explicit central destination. Replace the uppercase placeholders before running this example:

```sh
python3 "$HOME/.codex/skills/.system/skill-installer/scripts/install-skill-from-github.py" \
  --repo OWNER/REPOSITORY \
  --ref COMMIT_SHA \
  --path PATH/TO/SKILL \
  --dest "$HOME/.agentic-dotnet/skills"
```

Use your actual Codex and central paths if they differ. Without Codex, copy the reviewed skill directory from a downloaded or cloned upstream revision.

The installer refuses an existing destination. Save the installed directory under `backups/` before replacing it. Preserve local changes during an update.

See [PORTABLE_INSTALL.md](PORTABLE_INSTALL.md#shared-skills-including-matt-pococks-collection) for Windows commands, selected downloads, licenses, and update steps.

### Apply central changes

From the central directory, run:

```sh
./scripts/sync.sh
./scripts/install.sh
./scripts/doctor.sh
```

```powershell
.\scripts\sync.ps1
.\scripts\install.ps1
.\scripts\doctor.ps1
```

Sync updates instructions and shared links. Install also configures supported plugins and tools. Doctor checks the result.

For a skill-only update, `install.sh --skip-plugins` or `install.ps1 -SkipPlugins` avoids plugin CLI commands. Start a fresh session after changes.

### Review tools and explicit updates

The global instructions select the central `code-review` skill for review tasks. Requesting a review does not authorize fixes, commits, or publication. OCR preview includes staged, unstaged, and untracked files without a provider call.

Install the optional, reviewed OCR executable with `./scripts/install.sh --with-ocr` or `.\scripts\install.ps1 -WithOcr`. Provider setup is separate. Do not send repository code to a new provider without approval. The skill can review source directly without OCR access.

Audit installed official plugin versions with `./scripts/update.sh` or `.\scripts\update.ps1`. Add `--apply` or `-Apply` to update enabled native plugins after backup. Native marketplaces choose available versions. Doctor compares the result with `config/plugin-versions.json` and reports version drift. Sync does not update native plugins.

See [maintenance and validation](MAINTENANCE.md) for source pins, release checks, and verification limits.

### Keep project facts in the project

Use a project `AGENTS.md` for facts that source code and tooling cannot explain. Examples include unusual build commands, generated-code boundaries, database-first behavior, and deployment constraints.

Keep `.editorconfig`, analyzers, compiler settings, and MSBuild configuration authoritative. Avoid repeating their rules in agent instructions.

To connect another harness, use [INSTALL_NEW_HARNESS.md](INSTALL_NEW_HARNESS.md) as the installation contract.

## Update and recover

### Update a Git installation

Open the central checkout. Check local changes before pulling:

```sh
git status --short
git pull --ff-only
```

Preserve any local changes before resolving an update conflict. Run the platform bootstrap after the pull:

```sh
./bootstrap.sh
```

```powershell
.\bootstrap.ps1
```

For a custom directory, retain the same `AGENTIC_DOTNET_HOME` value.

### Update an archive installation

1. Download the new archive and its checksums.
2. Check the archive hash.
3. Extract it into a separate directory.
4. Run its bootstrap against the existing central directory.

Bootstrap saves overwritten central files under `backups/`. It does not automatically delete obsolete files or uninstall retired plugins.

### Restore a previous configuration

1. Inspect the relevant timestamped directory under `backups/`.
2. Save any newer changes that you need to retain.
3. Restore only the affected central or harness paths.
4. Run sync if you restored central source files.
5. Run the doctor.

If you restore an unrelated harness file, sync can report a conflict again. Review that conflict before permitting replacement.

There is no automatic uninstall script. To disconnect a harness:

1. Delete only this package's managed links or adapters.
2. Restore its previous configuration from the matching backup.
3. Check remaining references before moving or deleting the central directory.

## Solve common problems

| Symptom | Action |
| --- | --- |
| A harness is missing. | Install it separately. Check its executable on `PATH`. Run bootstrap again. |
| A skill does not appear. | Check its central `SKILL.md` and shared link. Run sync. Start a fresh session. |
| The writing rule does not apply. | Check the instruction adapter and `asd-ste100` path. Check a fresh session. |
| Sync preserves a conflicting file. | Inspect the file and its backup. Use the replacement option only after review. |
| A link is broken. | Check that the central directory still exists at the configured path. Run sync. |
| Windows cannot create a skill link. | Check symbolic-link or directory-junction permissions. Inspect the sync warning. |
| A plugin or MCP check fails. | Check the harness CLI version, account access, and network connection. Inspect the installer output. |
| Kilo configuration does not update. | Check Node.js and the existing Kilo config directory on macOS/Linux. |
| OpenCode misses the rules. | Check that `~/.config/opencode` exists. Run sync. Run `opencode reload` or restart OpenCode. |
| OpenCode loads no skills. | Check the `skills` list in `opencode.json`. A missing first path stops all loading. Run sync. |
| T3 Code shows no skills for OpenCode. | T3 Code does not list OpenCode skills. Run the doctor to check the OpenCode files. |
| Doctor warns about a T3 custom home path. | Sync configures default homes only. Configure that home separately. |
| Pi misses the rules or skills. | Check that `~/.pi/agent` exists. Run sync. Run `/reload` or start a new Pi session. A custom `PI_CODING_AGENT_DIR` is not configured. |
| An OMP named profile misses the rules. | The scripts target the default profile (`~/.omp/agent`). Rerun sync for the profile's own agent directory or launch without `--profile`. |
| An update leaves an old plugin. | Uninstall that plugin through its harness. Selection changes do not uninstall existing plugins. |

Keep backups and local reports outside Git. Never include credentials, private keys, or tokens in a public issue. Follow [SECURITY.md](SECURITY.md) for security reports.

## Build packages and contribute

The package scripts write archives and `SHA256SUMS` under `dist/`.

**macOS/Linux:**

```sh
COPYFILE_DISABLE=1 ./scripts/package.sh
```

This creates a `.tar.gz` and, when `zip` is available, a `.zip`. `COPYFILE_DISABLE=1` prevents macOS from adding AppleDouble metadata to the tar archive.

**Windows:**

```powershell
.\scripts\package.ps1
```

This creates a `.zip` and its checksum. Use a clean release checkout for distribution. Packaging and bootstrap copy only the explicit files in `config/release-files.json`. Untracked files are not included automatically. Review that allowlist when adding distributable files.

GitHub Actions checks Bash, PowerShell, skill metadata, isolated synchronization, package safety, bootstrap dry runs, packaging, and checksums. These checks run on macOS, Linux, and Windows. They do not prove live behavior in every harness.

| Document | Use it for |
| --- | --- |
| [PORTABLE_INSTALL.md](PORTABLE_INSTALL.md) | Detailed installation, shared skills, and platform behavior. |
| [INSTALL_NEW_HARNESS.md](INSTALL_NEW_HARNESS.md) | Connecting another harness or developer tool. |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Contribution rules and required checks. |
| [RELEASING.md](RELEASING.md) | Version changes, release tags, and publication. |
| [CHANGELOG.md](CHANGELOG.md) | Changes in each release. |
| [SECURITY.md](SECURITY.md) | Reporting security problems without exposing secrets. |

Release tags must match [VERSION](VERSION). The release workflow builds and publishes archives from the tagged commit.

Bundled third-party skills retain their own license files. Check those licenses before redistributing or changing the skills.
