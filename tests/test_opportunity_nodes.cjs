const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { node } = require('../frontend/src/scripts/opportunity-core.js');

const fixtures = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/opportunity-nodes.json'), 'utf8'));
const now = Date.parse(fixtures.now);
for (const sample of fixtures.cases) {
  assert.deepEqual(node(sample.version, sample.kind, now), sample.expected, sample.name);
}
console.log(`Opportunity node fixtures passed: ${fixtures.cases.length}`);
