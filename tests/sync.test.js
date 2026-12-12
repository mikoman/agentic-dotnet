'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { samePath } = require('../scripts/managed');

test('isolated sync repairs and retires links while preserving unrelated paths', t => {
  const temporary = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'agentic-sync-'));
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
  const source = path.resolve(__dirname, '..');
  const root = path.join(temporary, 'central');
  const userHome = path.join(temporary, 'user');
  fs.mkdirSync(root);
  for (const name of ['scripts', 'instructions', 'adapters', 'config']) {
    fs.cpSync(path.join(source, name), path.join(root, name), { recursive: true });
  }
  const skill = path.join(root, 'skills/code-review');
  fs.cpSync(path.join(source, 'skills/code-review'), skill, { recursive: true });
  const retired = path.join(root, 'skills/retired-skill');
  fs.mkdirSync(retired);
  fs.writeFileSync(path.join(retired, 'SKILL.md'), 'Temporary skill for retirement checks.');
  const external = path.join(temporary, 'external-skill');
  fs.mkdirSync(external);
  for (const prefix of ['.agents/skills', '.claude/skills']) {
    const discovery = path.join(userHome, prefix);
    fs.mkdirSync(discovery, { recursive: true });
    fs.symlinkSync(external, path.join(discovery, 'external-skill'), process.platform === 'win32' ? 'junction' : 'dir');
    fs.mkdirSync(path.join(discovery, 'local-skill'));
    fs.writeFileSync(path.join(discovery, 'local-skill/SKILL.md'), 'User-owned skill.');
  }
  fs.mkdirSync(path.join(userHome, '.codex'), { recursive: true });
  const unrelated = path.join(userHome, '.codex/AGENTS.md');
  fs.writeFileSync(unrelated, 'unrelated instructions');
  const link = path.join(userHome, '.agents/skills/code-review');
  fs.mkdirSync(path.dirname(link), { recursive: true });
  if (process.platform !== 'win32') { fs.symlinkSync(path.join(root, 'missing'), link); }
  const opencodeConfig = path.join(userHome, '.config/opencode/opencode.json');
  const opencodeOriginal = { model: 'local/model', provider: { local: { options: { apiKey: 'TEST-KEY-VALUE' } } } };
  fs.mkdirSync(path.dirname(opencodeConfig), { recursive: true });
  fs.writeFileSync(opencodeConfig, JSON.stringify(opencodeOriginal));
  const piSettings = path.join(userHome, '.pi/agent/settings.json');
  const piOriginal = { defaultProvider: 'local', defaultModel: 'local-model' };
  fs.mkdirSync(path.dirname(piSettings), { recursive: true });
  fs.writeFileSync(piSettings, JSON.stringify(piOriginal));
  const personal = path.join(userHome, '.claude_personal');
  fs.mkdirSync(path.join(personal, 'skills/synced'), { recursive: true });
  fs.writeFileSync(path.join(personal, 'skills/synced/keep.txt'), 'account skill');
  const env = { ...process.env, AGENTIC_DOTNET_HOME: root, AGENTIC_DOTNET_USER_HOME: userHome, COPILOT_HOME: path.join(userHome, 'custom-copilot'), AGENTIC_DOTNET_REPLACE_EXISTING: '0' };
  const powershell = process.platform === 'win32' || process.env.AGENTIC_TEST_PWSH;
  const command = powershell ? (process.env.AGENTIC_TEST_PWSH || 'pwsh') : 'bash';
  const args = powershell ? ['-NoProfile', '-File', path.join(root, 'scripts/sync.ps1')] : [path.join(root, 'scripts/sync.sh')];
  for (let pass = 0; pass < 2; pass++) {
    const result = spawnSync(command, args, { env, encoding: 'utf8', timeout: 30000 });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(samePath(link, skill), true);
    assert.equal(fs.readFileSync(unrelated, 'utf8'), 'unrelated instructions');
    assert.equal(fs.readFileSync(path.join(env.COPILOT_HOME, 'copilot-instructions.md'), 'utf8').includes('# Global coding-agent instructions'), true);
    assert.equal(fs.readFileSync(path.join(userHome, '.omp/agent/AGENTS.md'), 'utf8').includes('# Global coding-agent instructions'), true);
    const ompMcp = JSON.parse(fs.readFileSync(path.join(userHome, '.omp/agent/mcp.json'), 'utf8'));
    assert.deepEqual(ompMcp.mcpServers['microsoft-learn'], { type: 'http', url: 'https://learn.microsoft.com/api/mcp' });
    assert.equal(fs.readFileSync(path.join(userHome, '.config/opencode/AGENTS.md'), 'utf8').includes('# Global coding-agent instructions'), true);
    const opencode = JSON.parse(fs.readFileSync(opencodeConfig, 'utf8'));
    assert.deepEqual(opencode.mcp.servers['microsoft-learn'], { type: 'remote', url: 'https://learn.microsoft.com/api/mcp' });
    assert.deepEqual(opencode.provider, opencodeOriginal.provider);
    assert.equal(opencode.model, opencodeOriginal.model);
    assert.equal(fs.readFileSync(path.join(userHome, '.pi/agent/AGENTS.md'), 'utf8').includes('# Global coding-agent instructions'), true);
    const piMcp = JSON.parse(fs.readFileSync(path.join(userHome, '.pi/agent/mcp.json'), 'utf8'));
    assert.equal(piMcp.mcpServers['microsoft-learn'].url, 'https://learn.microsoft.com/api/mcp');
    assert.deepEqual(JSON.parse(fs.readFileSync(piSettings, 'utf8')), piOriginal);
    assert.equal(fs.lstatSync(path.join(userHome, '.cursor/plugins/local/agentic-dotnet')).isSymbolicLink(), false);
    // Windows can spell the same path with an 8.3 alias or another case. Compare the resolved import target.
    const imported = /^@(.+)$/m.exec(fs.readFileSync(path.join(personal, 'CLAUDE.md'), 'utf8'));
    assert.ok(imported, 'missing @ import in the extra Claude home');
    assert.equal(samePath(imported[1].trim(), path.join(root, 'instructions/global.md')), true);
    assert.equal(samePath(path.join(personal, 'skills/code-review'), skill), true);
    assert.equal(fs.readFileSync(path.join(personal, 'skills/synced/keep.txt'), 'utf8'), 'account skill');
  }
  fs.rmSync(retired, { recursive: true });
  fs.rmSync(external, { recursive: true });
  const result = spawnSync(command, args, { env, encoding: 'utf8', timeout: 30000 });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.throws(() => fs.lstatSync(path.join(personal, 'skills/retired-skill')), { code: 'ENOENT' });
  for (const prefix of ['.agents/skills', '.claude/skills']) {
    const discovery = path.join(userHome, prefix);
    assert.throws(() => fs.lstatSync(path.join(discovery, 'retired-skill')), { code: 'ENOENT' });
    assert.equal(fs.lstatSync(path.join(discovery, 'external-skill')).isSymbolicLink(), true);
    assert.equal(fs.readFileSync(path.join(discovery, 'local-skill/SKILL.md'), 'utf8'), 'User-owned skill.');
    assert.equal(samePath(path.join(discovery, 'code-review'), skill), true);
  }
});
