import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import plugin from './plugins/withPatchedGradle.js';

const { patchWrapper } = plugin;
const url = version => `distributionUrl=https\\://services.gradle.org/distributions/gradle-${version}-bin.zip`;

test('Expo registers the Android wrapper fix', () => {
  const { expo } = JSON.parse(readFileSync(new URL('./app.json', import.meta.url)));
  assert.ok(expo.plugins.includes('./plugins/withPatchedGradle'));
});

test('upgrades affected Gradle versions, replaces stale hashes and is repeatable', () => {
  for (const version of ['9.4.1', '9.9.3', '9.9.4']) {
    const output = patchWrapper([url(version), 'distributionSha256Sum=old', 'networkTimeout=10000', ''].join('\r\n'));
    assert.ok(output.startsWith(url('9.9.4') + '\r\n'));
    assert.match(output, /distributionSha256Sum=[a-f0-9]{64}\r\nnetworkTimeout=10000/);
    assert.equal(output.match(/distributionSha256Sum=/g).length, 1);
    assert.equal(patchWrapper(output), output);
  }
});

test('keeps newer templates intact and flags unknown formats', () => {
  for (const version of ['9.9.5', '9.10.0', '10.0']) assert.equal(patchWrapper(url(version)), url(version));
  assert.throws(() => patchWrapper(''), /Unrecognized/);
});
