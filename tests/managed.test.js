'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { deploy, snapshot, matches } = require('../scripts/cursor-adapter');
const { releaseFiles, stage, checkTarget } = require('../scripts/release-files');
const { run, samePath, stableVersionAtLeast } = require('../scripts/managed');

function fixture(t) {
  const directory = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'agentic-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}
function write(directory, name, text) {
  const file = path.join(directory, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

test('GitNexus version check rejects older, prerelease, and unknown versions', () => {
  for (const version of ['1.6.9', '1.6.11', '0.9.99', '1.6.12-rc.1', '1.6.13-rc.62', '', 'unknown', '1.6', '1.6.12 error']) {
    assert.equal(stableVersionAtLeast(version, '1.6.12'), false, version);
  }
  for (const version of ['1.6.12', '1.6.13', '1.6.100', '1.10.0', '2.0.0']) {
    assert.equal(stableVersionAtLeast(version, '1.6.12'), true, version);
  }
  assert.equal(stableVersionAtLeast('1.6.12', 'invalid'), false);
  assert.equal(stableVersionAtLeast('9007199254740992.0.0', '1.6.12'), false);
});

test('path comparison resolves Windows short-name aliases through the native filesystem', t => {
  const shortName = String.raw`C:\Users\RUNNER~1\AppData\Local\Temp\central\skills\code-review`;
  const longName = String.raw`C:\Users\runneradmin\AppData\Local\Temp\central\skills\code-review`;
  // Replay the two spellings returned by the failed Windows job.
  const native = t.mock.method(fs.realpathSync, 'native', value => {
    assert.ok(value === shortName || value === longName);
    return longName;
  });
  t.mock.method(fs, 'realpathSync', value => value);
  assert.equal(samePath(shortName, longName), true);
  assert.equal(native.mock.callCount(), 2);
});

test('path comparison accepts links and rejects different or missing targets', t => {
  const directory = fixture(t);
  const source = path.join(directory, 'source');
  const other = path.join(directory, 'other');
  const link = path.join(directory, 'link');
  fs.mkdirSync(source);
  fs.mkdirSync(other);
  fs.symlinkSync(source, link, process.platform === 'win32' ? 'junction' : 'dir');
  assert.equal(samePath(link, source), true);
  assert.equal(samePath(link, other), false);
  assert.throws(() => samePath(link, path.join(directory, 'missing')), { code: 'ENOENT' });
});

test('Cursor deployment is physical, backed up, idempotent, and preserves local edits', t => {
  const directory = fixture(t);
  const source = path.join(directory, 'source');
  write(source, 'rules/test.mdc', 'first');
  const destination = path.join(directory, 'local/plugin');
  const backup = path.join(directory, 'backup');
  fs.mkdirSync(path.dirname(destination));
  fs.symlinkSync(source, destination, process.platform === 'win32' ? 'junction' : 'dir');
  assert.equal(deploy(source, destination, backup), 'deployed');
  assert.equal(fs.lstatSync(destination).isSymbolicLink(), false);
  assert.equal(fs.lstatSync(path.join(backup, 'plugin')).isSymbolicLink(), true);
  assert.equal(deploy(source, destination, backup), 'unchanged');
  write(source, 'rules/test.mdc', 'second');
  assert.equal(deploy(source, destination, path.join(directory, 'backup-2')), 'deployed');
  assert.equal(matches(destination, snapshot(source)), true);
  write(destination, 'rules/test.mdc', 'local edit');
  assert.throws(() => deploy(source, destination, backup), /Modified/);
  assert.equal(fs.readFileSync(path.join(destination, 'rules/test.mdc'), 'utf8'), 'local edit');
});

test('Cursor preserves unmanaged directories', t => {
  const directory = fixture(t);
  const source = path.join(directory, 'source');
  const destination = path.join(directory, 'local');
  write(source, 'plugin.json', '{}');
  write(destination, 'user.txt', 'keep');
  assert.throws(() => deploy(source, destination, path.join(directory, 'backup')), /Unmanaged/);
  assert.equal(fs.readFileSync(path.join(destination, 'user.txt'), 'utf8'), 'keep');
});

test('release allowlist excludes untracked data and rejects unsafe paths', t => {
  const directory = fixture(t);
  const source = path.join(directory, 'source');
  const manifest = ['.github/test.yml', 'README.md', 'config/release-files.json'];
  write(source, 'README.md', 'release');
  write(source, '.github/test.yml', 'workflow');
  write(source, 'config/release-files.json', JSON.stringify(manifest));
  write(source, '.env', 'fixture only');
  write(source, '.gitnexus/data', 'excluded');
  write(source, 'private.txt', 'excluded');
  const destination = path.join(directory, 'stage');
  assert.deepEqual(stage(source, destination), manifest);
  assert.equal(fs.existsSync(path.join(destination, 'private.txt')), false);
  assert.equal(fs.existsSync(path.join(destination, '.env')), false);
  assert.equal(fs.existsSync(path.join(destination, '.github/test.yml')), true);
  assert.throws(() => stage(source, destination), /empty/);
  for (const bad of ['../escape', '.env', '.gitnexus/data', 'cert.key', '/absolute']) {
    write(source, 'config/release-files.json', JSON.stringify([bad]));
    assert.throws(() => releaseFiles(source), /release path/);
  }
});

test('bootstrap rejects linked destination directories without changing targets', t => {
  const directory = fixture(t);
  const source = path.join(directory, 'source');
  write(source, 'rules/a.txt', 'new');
  write(source, 'config/release-files.json', JSON.stringify(['rules/a.txt']));
  const outside = path.join(directory, 'outside');
  write(outside, 'a.txt', 'keep');
  const destination = path.join(directory, 'destination');
  fs.mkdirSync(destination);
  fs.symlinkSync(outside, path.join(destination, 'rules'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(() => checkTarget(source, destination), /Linked package/);
  assert.equal(fs.readFileSync(path.join(outside, 'a.txt'), 'utf8'), 'keep');
});

test('bounded command returns after a timeout', t => {
  const directory = fixture(t);
  const script = write(directory, 'slow.js', 'setInterval(() => {}, 1000);');
  const start = Date.now();
  const result = run(process.execPath, [script], 200);
  assert.equal(result.error?.code, 'ETIMEDOUT');
  assert.ok(Date.now() - start < 5000);
});

test('claudeHomes expands ~, skips missing homes, and excludes the default home', t => {
  const directory = fixture(t);
  const userHome = path.join(directory, 'user');
  const root = path.join(directory, 'central');
  fs.mkdirSync(path.join(userHome, '.claude_personal'), { recursive: true });
  fs.mkdirSync(path.join(userHome, '.claude'), { recursive: true });
  write(root, 'config/claude-homes.json', JSON.stringify({ homes: ['~/.claude_personal', '~/.claude_personal', '~/.claude', '~/missing', 42] }));
  const script = "console.log(JSON.stringify(require(process.argv[1]).claudeHomes()))";
  const result = run(process.execPath, ['-e', script, path.join(__dirname, '../scripts/managed.js')], 15000, {
    env: { ...process.env, AGENTIC_DOTNET_HOME: root, AGENTIC_DOTNET_USER_HOME: userHome },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), [path.join(userHome, '.claude_personal')]);
});
