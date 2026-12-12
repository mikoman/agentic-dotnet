#!/usr/bin/env node
'use strict';

// Print the extra Claude Code configuration homes that exist on this machine.
// One absolute path per line. The list comes from config/claude-homes.json.
const { claudeHomes } = require('./managed');

for (const directory of claudeHomes()) {
  console.log(directory);
}
