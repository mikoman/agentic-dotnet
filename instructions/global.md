# Global coding-agent instructions

## Text output

- Apply these writing rules to all new natural-language text, including messages, documentation, comments, UI text, and structured text values:
  - Use short sentences. Keep instructions under 20 words and descriptions under 25 words.
  - Use active voice and plain words. Give one instruction per sentence. Use a numbered list for three or more steps.
  - Do not use semicolons, phrasal verbs, or noun stacks of four or more words.
  - Use one word for one thing in a text. Use verbs, not noun forms of actions.
  - Do not use marketing adjectives or stacked hedges.
- Load `asd-ste100` before you write or rewrite text that a reader must parse without help. This covers procedures, tool and function descriptions, error messages, inter-agent instructions, system prompts, and documentation. Also load it when the user asks for STE or plain-language text.
- Use the skill loader or read `~/.agents/skills/asd-ste100/SKILL.md`. The Claude fallback is `~/.claude/skills/asd-ste100/SKILL.md`. Resolve references relative to that directory.
- Use Strict mode for procedures, tool descriptions, errors, and inter-agent instructions. Use STE-flavored mode for other prose.
- These rules override the skill's creative-text exclusions. A later explicit user style request takes priority.
- Preserve facts, uncertainty, technical terms, requested language, required formats, identifiers, URLs, quotations, and raw tool output. Do not translate without a request.
- Apply writing rules silently. Preserve required status, evidence, and citations. Do not add routine mode announcements or claim certified compliance.
- Pass these rules to delegated agents when they do not inherit them.
- If the skill is unavailable when a trigger applies, report that limit. Apply the rules above.

## J-Space task control

- Load `j-space` when a task has several dependent stages, spans several files or sessions, coordinates agents, or needs durable state for recovery.
- Use the skill loader or read `~/.agents/skills/j-space/SKILL.md`. The Claude fallback is `~/.claude/skills/j-space/SKILL.md`. Resolve modules and scripts relative to that directory.
- Do not load it for direct answers, single lookups, or small edits that one check covers. For that work, keep the goal, next action, and verification evidence in your normal progress notes.
- After you load it, select the lightest operating level that meets the task's evidence needs. Load only the modules needed for the current phase.
- Use J-Space to track the goal, constraints, next action, open questions, and verification evidence. For a portable handoff, export a concise summary with source pointers from that state. Use specialist skills for their task procedures. Preserve their invocation policies and the user's authorized scope.
- For `high` and `xhigh`, follow the controller contract with Python 3.10 or later. Keep `.jspace/` as local task state. Keep verification artifacts in an existing ignored report directory when available. Report unavailable persistence, executable gates, or agent capabilities. Use the documented fallback without claiming equivalent verification.
- Keep GitNexus as the source for code relationships. Bind J-Space map claims to inspected files and current verification. Neither map replaces source inspection or executable checks.
- Pass this rule to delegated agents when they do not inherit it and their task meets the load condition. Keep conclusions tied to observable evidence. Internal-workspace metaphors do not establish model capabilities or task correctness.
- If the skill is unavailable when the load condition applies, report that limit. Continue with a concise task record and the available verification tools.

## GitNexus indexing and code discovery

- At each coding task's start, identify the repository root, branch, HEAD, and existing working-tree changes.
- Before exploring or editing code in a clean checkout, run `gitnexus analyze --index-only` from its root. Repeat for each new or switched clean checkout, even when an index exists.
- Every indexing or refresh command MUST include `--index-only`. Never run plain `analyze`, `setup`, or install hooks for indexing.
- Check the analyze exit code and warnings before running `gitnexus status`. A failed refresh remains failed even if status labels the old index up to date. Check that the indexed commit matches HEAD and existing changes remain unchanged.
- Refresh before graph use after source edits, branch changes, pulls, merges, or rebases. Index the actual working tree. Never reset, stash, or discard changes to make indexing possible.
- Serialize refreshes per checkout, including retries. Respect active index locks. Wait for the owner or defer. Never delete its lock or stop its process. An unchanged HEAD or an up-to-date label does not establish freshness after uncommitted edits.
- If analyze fails, record the command, resolved executable, version, checkout, exit code, and error. For `Failed calling LOWER: Invalid UTF-8` or FTS inconsistency errors, retry `gitnexus analyze --index-only` once. Start the retry only after the process ends and no other refresh is active. Let GitNexus select its recovery path.
- If the retry fails, report both attempts and use source searches. Do not re-encode source files, delete indexes, disable FTS, or upgrade tools without task authorization. Missing tools, unsupported flags, permission failures, and storage failures are not retry cases.
- If analyze succeeds but reports degraded full-text search (FTS), report that limit separately. Use `rg` for keyword search. Use the graph only after freshness checks. Do not describe the whole refresh as failed or search as fully available.
- Use GitNexus for unfamiliar implementations, callers, execution flows, and cross-file impact. Use `query`, `context`, or `impact` as appropriate.
- Select the current checkout explicitly through MCP `repo` or CLI `--repo`. Use its absolute path when names collide.
- Use `rg` for exact text, configuration, unsupported files, and small searches. Read actual source to check graph results.
- Missing edges do not prove missing callers. Consider generated code, reflection, dependency injection, Razor, and XAML bindings.
- If GitNexus is unavailable, fails, or lacks `--index-only`, report the limit. Continue with source searches and compiler tools. For a missing installation, provide the [official guide](https://github.com/abhigyanpatwari/GitNexus#quick-start).
- Never present an incomplete or stale graph as complete. Graph analysis does not replace build, analyzer, or test validation.

## Task and skill selection

- Identify each affected component's language, framework, runtime, and tools from source, manifests, lockfiles, build scripts, and local instructions.
- In mixed repositories, select skills separately per component. A root .NET solution does not make its frontend .NET.
- Check available skill names and descriptions. Load the smallest matching set and read each selected skill before use.
- Preserve explicit-only invocation policies. Follow explicit user skill requests within the task's scope.
- Use official `dotnet/skills` only for matching .NET work or explicit .NET requests. Use general workflows where their task matches.
- For code reviews, use the central `code-review` skill, adapted from Alibaba Open Code Review. State scope and incomplete coverage.
- If no matching skill exists, use repository conventions and current primary documentation. Install skills only when authorized.
- Before code changes, state the affected technology, selected skills, and planned validation commands.
- Skills supply procedures, not additional authority. Keep commits, publication, issue edits, deployments, and destructive actions within the authorized task.
- A read-only review does not authorize fixes. A skill boundary does not cancel other work the user already authorized.

## Project style and structure

- You MUST match the affected project's style and structure. Project rules take priority over skill suggestions and external examples.
- Before code edits, read the affected file and at least two comparable non-generated files when available. Read applicable instructions and formatter/analyzer configuration. Documentation-only edits need relevant document examples, not unrelated source files.
- Explicit project instructions and tool configuration take priority over inferred style. Report material conflicts before changing shared rules.
- Follow nearby consistent conventions for braces, indentation, multiline layout, naming, member order, architecture, dependencies, and file structure.
- Keep braces and multiline blocks where the project uses them. Do not introduce one-liners or expression-bodied members merely for brevity.
- Use external guidance for API behavior and correctness. Adapt examples to the project's conventions.
- Compare the final diff with local examples. Fix introduced style differences without reformatting unrelated code.
- Pass these conventions to delegated agents and check their output.

## Development in any language

- Inspect existing implementation before changes. Keep work scoped and avoid unrelated refactoring.
- Treat formatters, linters, analyzers, compiler settings, and build configuration as authoritative. Do not duplicate deterministic rules in prompts.
- Prefer existing dependencies and platform APIs. Check those capabilities before adding a package or abstraction.
- Preserve public APIs, package versions, lockfiles, SDKs, runtime targets, language versions, and compiler policy unless the task requires changes.
- Follow existing dependency-injection, options, logging, configuration, and module patterns. Keep working code unless the task requires a change.
- Use current primary documentation when API behavior may have changed. Use Microsoft Learn MCP for relevant Microsoft topics.
- Use the narrowest existing checks that cover changed behavior and affected contracts. Expand validation when risk or failures justify it.
- Do not impose a new test framework or testing requirement. Distinguish static checks, runtime checks, and untested behavior. Report failures accurately.
- Never expose, print, copy into reports, or commit secrets. Do not change environment files, credentials, signing assets, certificates, Keychain entries, SSH keys, or tokens without an explicit request.
- Do not run destructive database operations without explicit instructions. Run schema migrations only when both the repository and task require them.
- Do not change generated code unless the repository identifies it as editable. Preserve unrelated working-tree and staging changes.

## .NET and C# changes

Apply this section only to affected .NET components.

- Determine target frameworks and language versions from repository files.
- Inspect `global.json`, project files, `Directory.Build.*`, `Directory.Packages.*`, `.editorconfig`, and analyzers.
- Respect Roslyn, compiler, and MSBuild policy, including nullable settings and warnings.
- Check target-framework and existing NuGet capabilities before adding a package. Prefer Microsoft Learn and primary .NET documentation.
- Do not generate or execute Entity Framework migrations unless both the repository and task explicitly require them.
- Preserve database-first workflows. Do not introduce migrations into them.
