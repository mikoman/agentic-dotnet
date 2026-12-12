'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { plugins } = require('../scripts/managed');

const script = path.resolve(__dirname, '../scripts/pi-config-merge.js');
const LEARN_URL = 'https://learn.microsoft.com/api/mcp';

function fixture(t) {
  const temporary = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'agentic-pi-'));
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
  const userHome = path.join(temporary, 'user');
  const agentDirectory = path.join(userHome, '.pi', 'agent');
  fs.mkdirSync(agentDirectory, { recursive: true });
  return {
    userHome,
    agentDirectory,
    mcpFile: path.join(agentDirectory, 'mcp.json'),
    settingsFile: path.join(agentDirectory, 'settings.json'),
    backupRoot: path.join(temporary, 'backup'),
  };
}

function skillsDirectory(userHome, name) {
  return path.join(userHome, '.cache/agentic-dotnet/dotnet-skills/plugins', name, 'skills');
}

function makeSkills(userHome, names) {
  for (const name of names) { fs.mkdirSync(skillsDirectory(userHome, name), { recursive: true }); }
}

function runMerge(userHome, agentDirectory, backupRoot) {
  const args = [script, agentDirectory];
  if (backupRoot) { args.push(backupRoot); }
  return spawnSync(process.execPath, args, {
    encoding: 'utf8',
    timeout: 15000,
    env: { ...process.env, AGENTIC_DOTNET_USER_HOME: userHome },
  });
}

function writeJson(file, value) {
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

test('pi merge adds Learn MCP and existing skill directories, preserves user settings, and is idempotent', t => {
  const { userHome, agentDirectory, mcpFile, settingsFile, backupRoot } = fixture(t);
  const [first, second] = plugins();
  makeSkills(userHome, [first, second]);
  const mcpOriginal = {
    mcpServers: {
      'user-server': { url: 'https://example.com/mcp', headers: { Authorization: 'Bearer ${TEST_TOKEN}' } },
      'microsoft-learn': { url: 'https://old.example.com/mcp', exposure: 'deferred', enabled: true },
    },
  };
  const settingsOriginal = {
    defaultProvider: 'local',
    defaultModel: 'local-model',
    skills: ['/custom/skills', skillsDirectory(userHome, 'retired-plugin')],
  };
  writeJson(mcpFile, mcpOriginal);
  writeJson(settingsFile, settingsOriginal);

  const result = runMerge(userHome, agentDirectory, backupRoot);
  assert.equal(result.status, 0, result.stdout + result.stderr);

  const mcp = readJson(mcpFile);
  assert.equal(mcp.$schema, 'https://pi.dev/schemas/mcp.schema.json');
  assert.deepEqual(mcp.mcpServers['user-server'], mcpOriginal.mcpServers['user-server']);
  assert.equal(mcp.mcpServers['microsoft-learn'].url, LEARN_URL);
  assert.equal(mcp.mcpServers['microsoft-learn'].exposure, 'deferred');
  assert.equal(mcp.mcpServers['microsoft-learn'].enabled, true);

  const settings = readJson(settingsFile);
  assert.equal(settings.defaultProvider, 'local');
  assert.equal(settings.defaultModel, 'local-model');
  assert.deepEqual(settings.skills, ['/custom/skills', skillsDirectory(userHome, first), skillsDirectory(userHome, second)]);

  const backupMcp = path.join(backupRoot, mcpFile.replace(/^[a-zA-Z]:[\\/]/, '').replace(/^[\\/]/, ''));
  assert.deepEqual(readJson(backupMcp), mcpOriginal);
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(backupMcp).mode & 0o777, 0o600);
  }

  const before = [fs.readFileSync(mcpFile, 'utf8'), fs.readFileSync(settingsFile, 'utf8')];
  const again = runMerge(userHome, agentDirectory);
  assert.equal(again.status, 0, again.stdout + again.stderr);
  assert.equal(again.stdout, '');
  assert.deepEqual([fs.readFileSync(mcpFile, 'utf8'), fs.readFileSync(settingsFile, 'utf8')], before);
});

test('pi merge creates missing files without a skills entry when the cache is absent', t => {
  const { userHome, agentDirectory, mcpFile, settingsFile } = fixture(t);
  const result = runMerge(userHome, agentDirectory);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(readJson(mcpFile).mcpServers['microsoft-learn'].url, LEARN_URL);
  assert.equal(fs.existsSync(settingsFile), false);
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(mcpFile).mode & 0o777, 0o600);
  }
});

test('pi merge refuses invalid files and leaves them unchanged', t => {
  const { userHome, agentDirectory, mcpFile, settingsFile } = fixture(t);
  writeJson(mcpFile, '{ not json');
  writeJson(settingsFile, { skills: 'not-an-array' });
  const result = runMerge(userHome, agentDirectory);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /could not parse/);
  assert.match(result.stderr, /"skills" is not an array/);
  assert.equal(fs.readFileSync(mcpFile, 'utf8'), '{ not json');
  assert.deepEqual(readJson(settingsFile), { skills: 'not-an-array' });
});
