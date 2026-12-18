# Impeccable source and local changes

- Source: [pbakaus/impeccable](https://github.com/pbakaus/impeccable).
- Release: `skill-v4.13.16`.
- Commit: `df119e726bdb4cb2d3a86a9c45b91eaaaabb5135`.
- Installed copy: the upstream `.agents/skills/impeccable` directory.
- Bundled engine requirement: `0.1.51`, recorded in `scripts/VERSION`.
- License: Apache-2.0. The central directory retains `LICENSE` and `NOTICE.md`.
- Local changes: shorter trigger description and task-scoped design wording. The entry no longer claims to grant permission. The first two core principles replace the upstream "Finish the job" and "Scale ambition" bullets.

The complete released skill replaces the earlier Node-helper package. The launcher can download a pinned engine on first use.
It gets the engine from the `engine-v<version>` GitHub release. It verifies each download against the digests in `scripts/engine-checksums.txt`.
It uses a Windows launcher when a POSIX shell is unavailable.
No project hooks are enabled by central installation. The launcher can print an offer to install Codex hooks. Central installation does not accept it.
The `NOTICE.md` font credits for the upstream browser extension are not copied, because the skill does not ship those fonts.

Keep the canonical copy in `skills/impeccable`. Do not run a provider installer that creates additional harness copies.
Review the complete file diff, binary download behavior, permissions, and license before another update.
