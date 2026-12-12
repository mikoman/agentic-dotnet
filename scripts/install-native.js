#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { root, plugins, claudeHomes, run } = require('./managed');
let failures = 0;
let currentEnv;
let currentLabel = '';
let currentBackup = null;
const backupRoot = path.join(root, 'backups', 'install-' + new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14));
function warn(message) { console.log('[install] WARN ' + message); }
function options() { return currentEnv ? { env: currentEnv } : {}; }
// Copy the two files that Claude Code changes in a configuration home. Run before the first change.
function backupClaudeHome() {
  if (!currentBackup || currentBackup.done) { return; }
  currentBackup.done = true;
  for (const name of ['.claude.json', 'settings.json']) {
    const source = path.join(currentBackup.directory, name);
    if (!fs.existsSync(source)) { continue; }
    const destination = path.join(backupRoot, source.replace(/^[\\/]+/, '').replace(/^([A-Za-z]):/, '$1'));
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination);
  }
}
function checked(harness, args, mutating = false) {
  if (mutating) { backupClaudeHome(); }
  const result = run(harness, args, 60000, options());
  if (result.status !== 0) { failures++; warn(currentLabel + ' command failed or timed out: ' + args.slice(0, 3).join(' ')); }
  return result;
}
function claudeEnvironment(directory) {
  const env = { ...process.env };
  if (directory) { env.CLAUDE_CONFIG_DIR = directory; } else { delete env.CLAUDE_CONFIG_DIR; }
  return env;
}
const targets = [{ harness: 'codex', label: 'codex' }, { harness: 'claude', label: 'claude', env: claudeEnvironment(null) }];
for (const directory of claudeHomes()) {
  targets.push({ harness: 'claude', label: 'claude (' + directory + ')', env: claudeEnvironment(directory), directory });
}
for (const target of targets) {
  const harness = target.harness;
  currentEnv = target.env;
  currentLabel = target.label;
  currentBackup = target.directory ? { directory: target.directory, done: false } : null;
  const available = run(harness, ['--version'], 15000, options());
  if (available.error?.code === 'ENOENT' || (process.platform === 'win32' && available.status === 1 && !available.stdout)) {
    warn(harness + ' unavailable. Its file adapters are prepared.'); continue;
  }
  if (available.status !== 0) { failures++; warn(harness + ' availability check failed'); continue; }
  const verb = harness === 'codex' ? 'add' : 'install';
  if (checked(harness, ['plugin', verb, '--help']).status !== 0) { continue; }
  const marketplaces = checked(harness, ['plugin', 'marketplace', 'list']);
  if (marketplaces.status !== 0) { continue; }
  if (!marketplaces.stdout.includes('dotnet-agent-skills')) {
    if (checked(harness, ['plugin', 'marketplace', 'add', '--help']).status !== 0) { continue; }
    const args = ['plugin', 'marketplace', 'add', ...(harness === 'claude' ? ['--scope', 'user'] : []), 'dotnet/skills'];
    if (checked(harness, args, true).status !== 0) { continue; }
  }
  const query = harness === 'codex' ? ['plugin', 'list', '--marketplace', 'dotnet-agent-skills', '--json'] : ['plugin', 'list', '--json'];
  const result = checked(harness, query);
  if (result.status !== 0) { continue; }
  let entries;
  try { const state = JSON.parse(result.stdout); entries = harness === 'codex' ? state.installed : state; if (!Array.isArray(entries)) { throw new Error(); } }
  catch { failures++; warn(harness + ' status is invalid. No plugin changes attempted.'); continue; }
  for (const name of plugins()) {
    const existing = entries.find(entry => harness === 'codex' ? entry.name === name && entry.marketplaceName === 'dotnet-agent-skills' && entry.installed : entry.id === name + '@dotnet-agent-skills');
    if (existing) {
      console.log('[install] Preserve ' + target.label + '/' + name + (existing.enabled === false ? ' (disabled)' : ' (installed)'));
      continue;
    }
    checked(harness, ['plugin', verb, ...(harness === 'claude' ? ['--scope', 'user'] : []), name + '@dotnet-agent-skills'], true);
  }
  const mcp = run(harness, ['mcp', 'get', 'microsoft-learn'], 15000, options());
  if (mcp.status === 0) { console.log('[install] Preserve ' + target.label + ' Microsoft Learn registration'); }
  else if (mcp.error || mcp.signal) { failures++; warn(target.label + ' MCP status unknown. No change attempted.'); }
  else {
    if (checked(harness, ['mcp', 'add', '--help']).status !== 0) { continue; }
    const args = harness === 'codex'
      ? ['mcp', 'add', 'microsoft-learn', '--url', 'https://learn.microsoft.com/api/mcp']
      : ['mcp', 'add', '--scope', 'user', '--transport', 'http', 'microsoft-learn', 'https://learn.microsoft.com/api/mcp'];
    checked(harness, args, true);
  }
}
function configureOmp() {
  const available = run('omp', ['--version']);
  if (available.error?.code === 'ENOENT' || (process.platform === 'win32' && available.status === 1 && !available.stdout)) {
    warn('omp unavailable. Its file adapters are prepared.'); return;
  }
  if (available.status !== 0) { failures++; warn('omp availability check failed'); return; }
  const marketplaces = run('omp', ['plugin', 'marketplace', 'list'], 60000);
  if (marketplaces.status !== 0) { failures++; warn('omp marketplace status unknown. No change attempted.'); return; }
  if (!marketplaces.stdout.includes('dotnet-agent-skills')) {
    if (run('omp', ['plugin', 'marketplace', 'add', 'dotnet/skills'], 120000).status !== 0) {
      failures++; warn('omp marketplace registration failed'); return;
    }
  }
  const result = run('omp', ['plugin', 'list', '--json'], 60000);
  if (result.status !== 0) { failures++; warn('omp plugin status unknown. No change attempted.'); return; }
  let entries;
  try {
    const state = JSON.parse(result.stdout);
    entries = state.marketplace;
    if (!Array.isArray(entries)) { throw new Error(); }
  }
  catch { failures++; warn('omp status is invalid. No plugin changes attempted.'); return; }
  for (const name of plugins()) {
    const existing = entries.find(entry => entry.id === name + '@dotnet-agent-skills');
    const installed = existing && Array.isArray(existing.entries) && existing.entries.some(item => item.scope === 'user');
    if (installed) {
      console.log('[install] Preserve omp/' + name + ' (installed)');
      continue;
    }
    if (run('omp', ['plugin', 'install', '--scope', 'user', name + '@dotnet-agent-skills'], 120000).status !== 0) {
      failures++; warn('omp plugin install failed: ' + name);
    }
  }
  console.log('[install] omp Microsoft Learn MCP is managed by scripts/sync.sh in ~/.omp/agent/mcp.json');
}
configureOmp();
process.exitCode = failures ? 1 : 0;
