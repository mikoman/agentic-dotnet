#!/usr/bin/env node
'use strict';

// Managed by ~/.agentic-dotnet. Merges the canonical Pi additions into the Pi agent
// directory idempotently. The managed parts are:
//
// - the "microsoft-learn" server in mcp.json (policy source: config/mcp.yaml);
// - the official dotnet/skills skill directories in the "skills" array of settings.json
//   (selection source: config/plugins.yaml).
//
// Every other server, setting, and skill entry stays unchanged. The merge keeps the
// user's enabled, exposure, toolExposure, and timeout values on the managed server.
// The merge lists only skill directories that exist and removes stale managed entries.
// Both files can hold credentials, so new files and backups use mode 0600.

const fs = require('fs');
const path = require('path');
const util = require('util');
const { home, plugins, officialSkillsDirectory } = require('./managed');

const MCP_SCHEMA = 'https://pi.dev/schemas/mcp.schema.json';
const LEARN = {
  url: 'https://learn.microsoft.com/api/mcp',
  description: 'Search and read current Microsoft Learn documentation for .NET and Microsoft platform APIs.',
};
const PRESERVED_SERVER_KEYS = ['enabled', 'exposure', 'toolExposure', 'timeout'];
const MANAGED_PREFIX = path.join(home, '.cache/agentic-dotnet/dotnet-skills/plugins') + path.sep;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function fold(value) {
  return process.platform === 'win32' ? value.toLowerCase() : value;
}

function isManagedEntry(entry) {
  return typeof entry === 'string' && fold(path.normalize(entry)).startsWith(fold(MANAGED_PREFIX));
}

function presentSkillDirectories() {
  const result = [];
  for (const name of plugins()) {
    const directory = officialSkillsDirectory(name);
    let present = false;
    try { present = fs.statSync(directory).isDirectory(); } catch { present = false; }
    if (present) { result.push(directory); }
  }
  return result;
}

function applyMcpPatch(current) {
  const out = JSON.parse(JSON.stringify(current));
  if (out.mcpServers === undefined) { out.mcpServers = {}; }
  if (!isPlainObject(out.mcpServers)) { throw new Error('"mcpServers" is not an object'); }
  const previous = isPlainObject(out.mcpServers['microsoft-learn']) ? out.mcpServers['microsoft-learn'] : {};
  const server = { ...LEARN };
  for (const key of PRESERVED_SERVER_KEYS) {
    if (previous[key] !== undefined) { server[key] = previous[key]; }
  }
  out.mcpServers['microsoft-learn'] = server;
  if (typeof out.$schema !== 'string') {
    return { $schema: MCP_SCHEMA, ...out };
  }
  return out;
}

function applySettingsPatch(current, directories) {
  const out = JSON.parse(JSON.stringify(current));
  if (out.skills === undefined) {
    if (directories.length > 0) { out.skills = directories; }
    return out;
  }
  if (!Array.isArray(out.skills)) { throw new Error('"skills" is not an array'); }
  out.skills = out.skills.filter(entry => !isManagedEntry(entry)).concat(directories);
  return out;
}

function backupOriginal(backupRoot, file, content) {
  if (!backupRoot) { return; }
  const relative = file.replace(/^[a-zA-Z]:[\\/]/, '').replace(/^[\\/]/, '');
  const destination = path.join(backupRoot, relative);
  fs.mkdirSync(path.dirname(destination), { recursive: true, mode: 0o700 });
  fs.writeFileSync(destination, content, { mode: 0o600 });
}

function mergeFile(file, backupRoot, patch) {
  let raw = null;
  try { raw = fs.readFileSync(file, 'utf8'); } catch { raw = null; }

  let current;
  try { current = raw === null ? {} : JSON.parse(raw); } catch (error) {
    throw new Error('could not parse ' + file + ': ' + error.message);
  }
  if (!isPlainObject(current)) {
    throw new Error('could not merge ' + file + ': the top level is not an object');
  }

  let merged;
  try { merged = patch(current); } catch (error) {
    throw new Error('could not merge ' + file + ': ' + error.message);
  }
  if (util.isDeepStrictEqual(current, merged)) { return; }

  if (raw !== null) { backupOriginal(backupRoot, file, raw); }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(merged, null, 2) + '\n', { mode: 0o600 });
  console.log('updated ' + file);
}

function main() {
  const [, , agentDirectory, backupRoot] = process.argv;
  if (!agentDirectory) {
    console.error('usage: pi-config-merge.js <agentDirectory> [backupRoot]');
    process.exit(2);
  }

  let failed = false;
  try {
    mergeFile(path.join(agentDirectory, 'mcp.json'), backupRoot, applyMcpPatch);
  } catch (error) {
    console.error(error.message);
    failed = true;
  }
  try {
    const directories = presentSkillDirectories();
    mergeFile(path.join(agentDirectory, 'settings.json'), backupRoot, current => applySettingsPatch(current, directories));
  } catch (error) {
    console.error(error.message);
    failed = true;
  }
  process.exit(failed ? 1 : 0);
}

if (require.main === module) {
  main();
}

module.exports = { applyMcpPatch, applySettingsPatch, isManagedEntry, LEARN };
