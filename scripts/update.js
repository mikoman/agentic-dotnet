#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { root, home, run, plugins, claudeHomes, treeDigest } = require('./managed');
const apply = process.argv.includes('--apply');
const selected = process.argv.find(value => value.startsWith('--harness='))?.split('=')[1];
if (selected && !['codex', 'claude', 'omp'].includes(selected)) { throw new Error('Unsupported harness.'); }
const baseline = JSON.parse(fs.readFileSync(path.join(root, 'config/plugin-versions.json'), 'utf8'));
const versions = baseline.versions;
// A target is one harness home. Extra Claude Code homes from config/claude-homes.json use CLAUDE_CONFIG_DIR.
function configDir(target) { return target.directory || path.join(home, '.' + target.harness); }
function cacheDir(target, name, version) { return path.join(configDir(target), 'plugins/cache/dotnet-agent-skills', name, version); }
function exec(target, args, timeout) {
  if (target.harness !== 'claude') { return run(target.harness, args, timeout); }
  // Leave CLAUDE_CONFIG_DIR unset for the default home. Claude then keeps using ~/.claude.json.
  const env = { ...process.env };
  if (target.directory) { env.CLAUDE_CONFIG_DIR = target.directory; } else { delete env.CLAUDE_CONFIG_DIR; }
  return run('claude', args, timeout, { env });
}
function contentMatches(target, name, version) {
  if (!baseline.skillDigests?.[name]) { return false; }
  try { return treeDigest(path.join(cacheDir(target, name, version), 'skills')) === baseline.skillDigests[name]; }
  catch { return false; }
}
const targets = [];
for (const harness of selected ? [selected].filter(name => name !== 'omp') : ['codex', 'claude']) {
  targets.push({ harness, label: harness });
  if (harness === 'claude') {
    for (const directory of claudeHomes()) { targets.push({ harness, directory, label: 'claude (' + directory + ')' }); }
  }
}
// A marketplace refresh clones upstream. Codex stops its clone after 30 seconds, so retry once.
// After a second failure, continue with the current snapshot. The version check below reports any plugin that stays old.
function refreshMarketplace(target, args) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    if (exec(target, args, 120000).status === 0) { return; }
  }
  console.log('[update] WARN marketplace refresh failed twice: ' + target.label + '. Continue with the current snapshot.');
  process.exitCode = 1;
}
const plan = [];
for (const target of targets) {
  const harness = target.harness;
  const args = harness === 'codex' ? ['plugin', 'list', '--marketplace', 'dotnet-agent-skills', '--json'] : ['plugin', 'list', '--json'];
  const result = exec(target, args);
  if (result.status !== 0) { console.log('[update] WARN status unavailable: ' + target.label); continue; }
  const state = JSON.parse(result.stdout);
  const entries = harness === 'codex' ? state.installed : state;
  for (const name of plugins()) {
    const entry = entries.find(item => harness === 'codex' ? item.name === name && item.marketplaceName === 'dotnet-agent-skills' : item.id === name + '@dotnet-agent-skills');
    if (!entry) { console.log('[update] Not installed: ' + target.label + '/' + name); continue; }
    if (entry.enabled !== true) { console.log('[update] Preserve disabled plugin: ' + target.label + '/' + name); continue; }
    if (entry.version !== versions[name] || !contentMatches(target, name, entry.version)) {
      plan.push({ target, harness, label: target.label, name, installed: entry.version, reviewed: versions[name], reason: entry.version === versions[name] ? 'skill content drift' : 'version drift' });
    }
  }
}
console.log(JSON.stringify({ mode: apply ? 'apply' : 'audit', changes: plan.map(({ target, ...item }) => item) }, null, 2));
if (apply && plan.length) {
  const backup = path.join(root, 'backups/plugins-' + new Date().toISOString().replace(/[:.]/g, '-'));
  fs.mkdirSync(backup, { recursive: true });
  fs.writeFileSync(path.join(backup, 'versions-before.json'), JSON.stringify(plan.map(({ target, ...item }) => item), null, 2) + '\n');
  for (const item of plan) {
    const source = cacheDir(item.target, item.name, item.installed);
    if (fs.existsSync(source)) {
      fs.cpSync(source, path.join(backup, item.label.replace(/[^A-Za-z0-9._-]+/g, '_'), item.name), { recursive: true });
    }
  }
  for (const target of [...new Set(plan.map(item => item.target))]) {
    const harness = target.harness;
    const help = exec(target, ['plugin', harness === 'claude' ? 'update' : 'add', '--help']);
    if (help.status !== 0) { throw new Error('Current plugin help is unavailable: ' + target.label); }
    if (harness === 'claude') {
      refreshMarketplace(target, ['plugin', 'marketplace', 'update', 'dotnet-agent-skills']);
    } else {
      if (exec(target, ['plugin', 'marketplace', 'upgrade', '--help']).status !== 0) { throw new Error('Marketplace upgrade help is unavailable.'); }
      refreshMarketplace(target, ['plugin', 'marketplace', 'upgrade', 'dotnet-agent-skills', '--json']);
    }
  }
  for (const item of plan) {
    const args = item.harness === 'claude'
      ? ['plugin', 'update', item.name + '@dotnet-agent-skills', '--scope', 'user', '--json']
      : ['plugin', 'add', item.name + '@dotnet-agent-skills', '--json'];
    let result = exec(item.target, args, 60000);
    if (result.status === 0 && item.harness === 'claude' && item.reason === 'skill content drift' && !contentMatches(item.target, item.name, item.reviewed)) {
      // Claude can retain a cached release when upstream changes without a version bump.
      // Reinstall through the native CLI. Preserve plugin data and dependencies.
      for (const verb of ['uninstall', 'install']) {
        if (exec(item.target, ['plugin', verb, '--help']).status !== 0) { throw new Error('Reinstall help is unavailable.'); }
      }
      console.log('[update] Reinstall same-version content: ' + item.name);
      result = exec(item.target, ['plugin', 'uninstall', item.name + '@dotnet-agent-skills', '--scope', 'user', '--keep-data', '--json'], 60000);
      if (result.status === 0) {
        result = exec(item.target, ['plugin', 'install', item.name + '@dotnet-agent-skills', '--scope', 'user', '--json'], 60000);
      }
    }
    // Verify native status. A successful command can still leave an old version.
    const query = item.harness === 'codex' ? ['plugin', 'list', '--marketplace', 'dotnet-agent-skills', '--json'] : ['plugin', 'list', '--json'];
    const check = exec(item.target, query);
    let version;
    try {
      const state = JSON.parse(check.stdout);
      const entries = item.harness === 'codex' ? state.installed : state;
      version = entries.find(entry => item.harness === 'codex' ? entry.name === item.name && entry.marketplaceName === 'dotnet-agent-skills' : entry.id === item.name + '@dotnet-agent-skills')?.version;
    } catch {}
    const verified = result.status === 0 && check.status === 0 && version === item.reviewed && contentMatches(item.target, item.name, version);
    console.log('[update] ' + (verified ? 'Verified ' : 'WARN version not confirmed: ') + item.label + '/' + item.name);
    if (!verified) { process.exitCode = 1; }
  }
  console.log('[update] Run doctor and start fresh harness sessions.');
}

// OMP keeps its own marketplace snapshot and plugin cache. Do not pass --dry-run to a targeted
// `omp plugin upgrade`: OMP 2026-12 applies the upgrade anyway.
function ompEntries() {
  const result = run('omp', ['plugin', 'list', '--json'], 60000);
  if (result.status !== 0) { return null; }
  try { return JSON.parse(result.stdout).marketplace; } catch { return null; }
}
function ompUser(entries, name) {
  return (entries.find(item => item.id === name + '@dotnet-agent-skills')?.entries || []).find(item => item.scope === 'user');
}
if (!selected || selected === 'omp') {
  const entries = run('omp', ['--version']).status === 0 ? ompEntries() : null;
  if (!entries) {
    console.log('[update] WARN status unavailable: omp');
  } else {
    const ompPlan = [];
    for (const name of plugins()) {
      const record = ompUser(entries, name);
      if (!record) { console.log('[update] Not installed: omp/' + name); continue; }
      let exact = false;
      try { exact = treeDigest(path.join(record.installPath, 'skills')) === baseline.skillDigests?.[name]; } catch {}
      if (record.version !== versions[name] || !exact) { ompPlan.push({ name, installed: record.version, reviewed: versions[name], installPath: record.installPath }); }
    }
    console.log(JSON.stringify({ harness: 'omp', mode: apply ? 'apply' : 'audit', changes: ompPlan.map(({ installPath, ...item }) => item) }, null, 2));
    if (apply && ompPlan.length) {
      const backup = path.join(root, 'backups/plugins-omp-' + new Date().toISOString().replace(/[:.]/g, '-'));
      for (const item of ompPlan) {
        if (fs.existsSync(item.installPath)) { fs.cpSync(item.installPath, path.join(backup, item.name), { recursive: true }); }
      }
      if (run('omp', ['plugin', 'marketplace', 'update', 'dotnet-agent-skills'], 120000).status !== 0) {
        console.log('[update] WARN marketplace refresh failed: omp. Continue with the current snapshot.');
        process.exitCode = 1;
      }
      for (const item of ompPlan) { run('omp', ['plugin', 'upgrade', item.name + '@dotnet-agent-skills'], 120000); }
      const after = ompEntries() || [];
      for (const item of ompPlan) {
        const record = ompUser(after, item.name);
        let exact = false;
        try { exact = treeDigest(path.join(record.installPath, 'skills')) === baseline.skillDigests?.[item.name]; } catch {}
        const verified = record && record.version === item.reviewed && exact;
        console.log('[update] ' + (verified ? 'Verified ' : 'WARN version not confirmed: ') + 'omp/' + item.name);
        if (!verified) { process.exitCode = 1; }
      }
    }
  }
}
