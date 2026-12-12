#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { root, home, copilotHome, plugins, claudeHomes, officialSkillsDirectory, run, stableVersionAtLeast, exists, samePath, treeDigest } = require('./managed');
const { sources, matches } = require('./cursor-adapter');
const { isManagedEntry } = require('./opencode-config-merge');
const { isManagedEntry: isPiManagedEntry, LEARN: piLearn } = require('./pi-config-merge');
const { inspect: inspectT3, findings: t3Findings } = require('./t3code');
const totals = { PASS: 0, WARN: 0, FAIL: 0 };
const timeout = Number(process.env.AGENTIC_DOTNET_CHECK_TIMEOUT_MS || 10000);
if (!Number.isFinite(timeout) || timeout < 100 || timeout > 60000) { throw new Error('Invalid check timeout.'); }

function report(level, message) { totals[level]++; console.log(level.padEnd(5) + ' ' + message); }
function read(file) { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } }
function equalFile(actual, expected, label) {
  const expectedText = read(expected);
  const actualText = read(actual);
  report(expectedText && actualText.includes(expectedText.trim()) ? 'PASS' : 'FAIL', label + ' (file configuration)');
}
function command(name, args, extraEnv) {
  const env = { ...process.env, OCR_NO_UPDATE: '1', ...extraEnv };
  // An undefined value removes the variable. The default Claude home must not set CLAUDE_CONFIG_DIR,
  // because Claude then reads <dir>/.claude.json instead of ~/.claude.json and misses user-scope MCP servers.
  for (const key of Object.keys(env)) { if (env[key] === undefined) { delete env[key]; } }
  return run(name, args, timeout, { env });
}
// configDir selects an extra Claude Code home through CLAUDE_CONFIG_DIR. Without it, the default home applies.
function pluginStatus(harness, configDir) {
  const label = configDir ? harness + ' (' + configDir + ')' : harness;
  const environment = harness === 'claude' ? { CLAUDE_CONFIG_DIR: configDir || undefined } : undefined;
  const args = harness === 'codex' ? ['plugin', 'list', '--marketplace', 'dotnet-agent-skills', '--json'] : ['plugin', 'list', '--json'];
  const result = command(harness, args, environment);
  if (result.status !== 0) {
    report('WARN', label + ' plugin status unknown: unavailable, failed, or timed out');
    return;
  }
  let entries;
  try {
    const state = JSON.parse(result.stdout);
    entries = harness === 'codex' ? state.installed : harness === 'omp' ? state.marketplace : state;
    if (!Array.isArray(entries)) { throw new Error('Invalid status shape'); }
  } catch {
    report('WARN', label + ' plugin status unknown: invalid response');
    return;
  }
  const baseline = JSON.parse(read(path.join(root, 'config/plugin-versions.json')));
  const reviewed = baseline.versions;
  for (const name of plugins()) {
    const entry = entries.find(item => harness === 'codex'
      ? item.name === name && item.marketplaceName === 'dotnet-agent-skills' && item.installed
      : item.id === name + '@dotnet-agent-skills');
    const record = harness === 'omp' ? (entry?.entries || []).find(item => item.scope === 'user') : entry;
    const version = record?.version;
    if (!record || (harness !== 'omp' && entry.enabled !== true)) {
      report('WARN', label + ' plugin not confirmed enabled: ' + name);
    } else {
      report(version === reviewed[name] ? 'PASS' : 'WARN', label + ' ' + name + ' ' + version + ' (CLI status)');
      let exact = false;
      const skillsCache = harness === 'omp'
        ? path.join(record.installPath, 'skills')
        : path.join(configDir || path.join(home, '.' + harness), 'plugins/cache/dotnet-agent-skills', name, version, 'skills');
      try { exact = treeDigest(skillsCache) === baseline.skillDigests?.[name]; } catch {}
      report(exact ? 'PASS' : 'WARN', label + ' ' + name + ' reviewed skill content');
    }
  }
  if (harness === 'omp') {
    const skills = command('omp', ['config', 'get', 'skills.enableAgentsUser', '--json']);
    report(skills.status === 0 && /"value":\s*true/.test(skills.stdout) ? 'PASS' : 'WARN', 'OMP portable skill discovery ' + (skills.status === 0 ? '(skills.enableAgentsUser)' : 'unavailable or unverified'));
    return;
  }
  const mcp = command(harness, ['mcp', 'get', 'microsoft-learn'], environment);
  report(mcp.status === 0 && mcp.stdout.includes('https://learn.microsoft.com/api/mcp') ? 'PASS' : 'WARN', label + ' Microsoft Learn registration (not a connectivity test)');
}

const canonical = path.join(root, 'instructions/global.md');
report(read(canonical) ? 'PASS' : 'FAIL', 'canonical global instructions');
equalFile(path.join(home, '.codex/AGENTS.md'), canonical, 'Codex instruction adapter');
// Windows can spell the same path with an 8.3 alias or another case. Compare the resolved import target.
function importsCanonical(file) {
  const match = /^@(.+)$/m.exec(read(file));
  try { return Boolean(match) && samePath(match[1].trim(), canonical); } catch { return false; }
}
report(importsCanonical(path.join(home, '.claude/CLAUDE.md')) ? 'PASS' : 'FAIL', 'Claude import adapter (file configuration)');
const extraClaudeHomes = claudeHomes();
for (const directory of extraClaudeHomes) {
  report(importsCanonical(path.join(directory, 'CLAUDE.md')) ? 'PASS' : 'FAIL', 'Claude import adapter ' + directory + ' (file configuration)');
}
equalFile(path.join(copilotHome, 'copilot-instructions.md'), canonical, 'Copilot instruction adapter');
equalFile(path.join(copilotHome, 'mcp-config.json'), path.join(root, 'adapters/copilot/mcp-config.json'), 'Copilot MCP adapter');
equalFile(path.join(home, '.omp/agent/AGENTS.md'), canonical, 'OMP instruction adapter');
{
  let ompMcp = null;
  try { ompMcp = JSON.parse(read(path.join(home, '.omp/agent/mcp.json'))); } catch {}
  const learn = ompMcp && ompMcp.mcpServers && ompMcp.mcpServers['microsoft-learn'];
  report(learn && learn.type === 'http' && learn.url === 'https://learn.microsoft.com/api/mcp' ? 'PASS' : 'FAIL', 'OMP Microsoft Learn MCP (file configuration)');
}
equalFile(path.join(home, '.opencodereview/rule.json'), path.join(root, 'adapters/code-review/rule.json'), 'OCR review rules');

let skillCount = 0;
for (const skill of fs.readdirSync(path.join(root, 'skills'), { withFileTypes: true })) {
  if (!skill.isDirectory()) { continue; }
  const source = path.join(root, 'skills', skill.name);
  const destinations = ['.agents/skills', '.claude/skills'].map(prefix => path.join(home, prefix, skill.name))
    .concat(extraClaudeHomes.map(directory => path.join(directory, 'skills', skill.name)));
  for (const destination of destinations) {
    try {
      if (!samePath(source, destination)) { throw new Error('Wrong target'); }
    } catch { report('FAIL', 'skill link is missing or incorrect: ' + destination); }
  }
  skillCount++;
}
report('PASS', skillCount + ' canonical skill directories inspected');
for (const directory of ['.agents/skills', '.claude/skills'].map(prefix => path.join(home, prefix)).concat(extraClaudeHomes.map(item => path.join(item, 'skills')))) {
  if (!fs.existsSync(directory)) { continue; }
  for (const entry of fs.readdirSync(directory)) {
    const file = path.join(directory, entry);
    if (fs.lstatSync(file).isSymbolicLink() && !fs.existsSync(file)) { report('WARN', 'broken discovery link: ' + file); }
  }
}
for (const [name, source] of sources()) {
  const destination = path.join(home, '.cursor/plugins/local', name);
  if (!fs.existsSync(source)) { report('WARN', 'Cursor source unavailable: ' + name); continue; }
  const { snapshot } = require('./cursor-adapter');
  const valid = exists(destination) && !fs.lstatSync(destination).isSymbolicLink() && matches(destination, snapshot(source));
  report(valid ? 'PASS' : 'FAIL', 'Cursor deployment ' + name + ' (files only)');
}
report('WARN', 'Doctor does not inspect Cursor runtime. Check Customize after changes.');

const gitnexusBaseline = JSON.parse(read(path.join(root, 'config/tools.json'))).gitnexus.minimumVersion;
const gitnexus = command('gitnexus', ['--version']);
const gitnexusVersion = (gitnexus.stdout || '').trim();
if (gitnexus.status !== 0) {
  report('WARN', 'GitNexus version unknown: unavailable, failed, or timed out');
} else if (!stableVersionAtLeast(gitnexusVersion, gitnexusBaseline)) {
  report('WARN', 'GitNexus version is older, prerelease, or unknown. Use a stable version at least ' + gitnexusBaseline + '.');
} else {
  report('PASS', 'GitNexus ' + gitnexusVersion + ' meets the minimum version (not an index health check)');
}

const sdk = command('dotnet', ['--list-sdks']);
report(sdk.status === 0 && sdk.stdout.trim() ? 'PASS' : 'WARN', 'installed .NET SDK discovery');
pluginStatus('codex');
pluginStatus('claude');
for (const directory of extraClaudeHomes) { pluginStatus('claude', directory); }
pluginStatus('omp');
const copilot = command('copilot', ['skill', 'list', '--json']);
report(copilot.status === 0 ? 'PASS' : 'WARN', 'Copilot skill discovery ' + (copilot.status === 0 ? '(CLI response)' : 'unavailable or unverified'));
const ompList = command('omp', ['skill', 'list', '--json']);
if (ompList.status !== 0) {
  report('WARN', 'OMP skill discovery (runtime list) unavailable or unverified');
} else {
  let missing = [];
  try {
    const listed = new Set(JSON.parse(ompList.stdout).skills.map(item => item.name));
    missing = fs.readdirSync(path.join(root, 'skills'), { withFileTypes: true })
      .filter(item => item.isDirectory() && fs.existsSync(path.join(root, 'skills', item.name, 'SKILL.md')) && !listed.has(item.name))
      .map(item => item.name);
  } catch { missing = null; }
  report(missing && missing.length === 0 ? 'PASS' : 'WARN', 'OMP skill discovery (runtime list)' + (missing === null ? ': invalid response' : missing.length ? ': missing ' + missing.join(', ') : ''));
}
const ocr = command('ocr', ['version']);
report(ocr.status === 0 ? 'PASS' : 'WARN', 'OCR executable ' + (ocr.status === 0 ? 'available' : 'unavailable'));
report('WARN', 'OCR model-provider access is not tested. Credentials are not inspected.');

if (fs.existsSync(path.join(home, '.config/kilo'))) {
  equalFile(path.join(home, '.config/kilo/AGENTS.md'), canonical, 'Kilo instruction adapter');
  for (const name of plugins()) {
    report(fs.existsSync(path.join(home, '.cache/agentic-dotnet/dotnet-skills/plugins', name, 'skills')) ? 'PASS' : 'WARN', 'Kilo official skill files: ' + name);
  }
}

const opencodeHome = path.join(home, '.config/opencode');
const opencodeConfigured = fs.existsSync(opencodeHome);
if (opencodeConfigured) {
  equalFile(path.join(opencodeHome, 'AGENTS.md'), canonical, 'OpenCode instruction adapter');
  let opencodeConfig = null;
  try { opencodeConfig = JSON.parse(read(path.join(opencodeHome, 'opencode.json'))); } catch {}
  const servers = opencodeConfig && opencodeConfig.mcp && opencodeConfig.mcp.servers;
  const learn = servers && servers['microsoft-learn'];
  report(learn && learn.type === 'remote' && learn.url === 'https://learn.microsoft.com/api/mcp' ? 'PASS' : 'FAIL', 'OpenCode Microsoft Learn MCP (file configuration)');
  let listed = [];
  if (opencodeConfig && Array.isArray(opencodeConfig.skills)) {
    listed = opencodeConfig.skills;
  } else if (opencodeConfig && opencodeConfig.skills && Array.isArray(opencodeConfig.skills.paths)) {
    listed = opencodeConfig.skills.paths;
  }
  for (const name of plugins()) {
    const directory = officialSkillsDirectory(name);
    if (!fs.existsSync(directory)) {
      report('WARN', 'OpenCode official skill files missing in cache: ' + name);
    } else {
      report(listed.includes(directory) ? 'PASS' : 'WARN', 'OpenCode official skill source ' + name + (listed.includes(directory) ? '' : ' is not listed. Run sync.'));
    }
  }
  for (const entry of listed) {
    if (isManagedEntry(entry) && !fs.existsSync(entry)) {
      report('FAIL', 'OpenCode lists a missing official skills path. OpenCode then loads no skills: ' + entry);
    }
  }
  const opencodeMinimum = JSON.parse(read(path.join(root, 'config/tools.json'))).opencode.minimumVersion;
  const opencode = command('opencode', ['--version']);
  const opencodeVersion = /(\d+\.\d+\.\d+)/.exec(opencode.stdout || '');
  if (opencode.status !== 0 || !opencodeVersion) {
    report('WARN', 'OpenCode version unknown: unavailable, failed, or timed out');
  } else if (stableVersionAtLeast(opencodeVersion[1], opencodeMinimum)) {
    report('PASS', 'OpenCode ' + opencodeVersion[1] + ' meets the minimum version (not a runtime skill check)');
  } else {
    report('WARN', 'OpenCode ' + opencodeVersion[1] + ' is older than ' + opencodeMinimum + '. The MCP and skills entries target OpenCode 2.x.');
  }
}

const piHome = path.join(home, '.pi/agent');
if (fs.existsSync(piHome)) {
  equalFile(path.join(piHome, 'AGENTS.md'), canonical, 'Pi instruction adapter');
  let piMcp = null;
  try { piMcp = JSON.parse(read(path.join(piHome, 'mcp.json'))); } catch {}
  const learn = piMcp && piMcp.mcpServers && piMcp.mcpServers['microsoft-learn'];
  report(learn && learn.url === piLearn.url && learn.enabled !== false ? 'PASS' : 'FAIL', 'Pi Microsoft Learn MCP (file configuration)');
  let piSettings = null;
  try { piSettings = JSON.parse(read(path.join(piHome, 'settings.json'))); } catch {}
  const listed = piSettings && Array.isArray(piSettings.skills) ? piSettings.skills : [];
  for (const name of plugins()) {
    const directory = officialSkillsDirectory(name);
    if (!fs.existsSync(directory)) {
      report('WARN', 'Pi official skill files missing in cache: ' + name);
    } else {
      report(listed.includes(directory) ? 'PASS' : 'WARN', 'Pi official skill source ' + name + (listed.includes(directory) ? '' : ' is not listed. Run sync.'));
    }
  }
  for (const entry of listed) {
    if (isPiManagedEntry(entry) && !fs.existsSync(entry)) {
      report('WARN', 'Pi lists a missing official skills path. Run sync: ' + entry);
    }
  }
  const missingShared = ['asd-ste100', 'j-space', 'grilling'].filter(name => !fs.existsSync(path.join(home, '.agents/skills', name, 'SKILL.md')));
  report(missingShared.length === 0 ? 'PASS' : 'FAIL', 'Pi portable skill discovery (~/.agents/skills)' + (missingShared.length ? ': missing ' + missingShared.join(', ') : ''));
  const pi = command('pi', ['--version']);
  const piVersion = /(\d+\.\d+\.\d+)/.exec(pi.stdout || '');
  report(pi.status === 0 && piVersion ? 'PASS' : 'WARN', piVersion ? 'Pi ' + piVersion[1] + ' found (not a runtime skill check)' : 'Pi version unknown: unavailable, failed, or timed out');
}

for (const [level, message] of t3Findings(inspectT3(), { requiredSkills: ['asd-ste100', 'j-space', 'grilling'], managedHomes: extraClaudeHomes, opencodeConfigured, opencodeDirectory: opencodeHome })) {
  report(level, message);
}

const devRoot = process.argv[2] || process.env.AGENTIC_DOTNET_DEV_ROOT;
if (devRoot) {
  const skip = new Set(['.git', '.gitnexus', 'bin', 'obj', 'node_modules', 'packages', 'vendor', '.venv', 'venv', 'worktrees']);
  let found = 0;
  function scan(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.isSymbolicLink() || skip.has(entry.name)) { continue; }
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) { scan(file); continue; }
      if (/\.instructions\.md$/.test(entry.name) || /[/\\](\.cursor[/\\]rules|\.agents[/\\]skills|\.claude[/\\]skills)[/\\]/.test(file) || file.endsWith('copilot-instructions.md')) {
        report('WARN', 'repository instruction requires review: ' + file); found++;
      } else if (['AGENTS.md', 'CLAUDE.md'].includes(entry.name) && read(file) === read(canonical)) {
        report('WARN', 'copied global instructions: ' + file); found++;
      }
    }
  }
  try { scan(path.resolve(devRoot)); if (!found) { report('PASS', 'no known repository instruction duplicates'); } }
  catch { report('WARN', 'repository scan incomplete'); }
} else { report('WARN', 'repository duplicate scan skipped. Supply a development root.'); }

console.log('\nSummary: ' + totals.PASS + ' pass, ' + totals.WARN + ' warn, ' + totals.FAIL + ' fail');
process.exitCode = totals.FAIL ? 1 : 0;
