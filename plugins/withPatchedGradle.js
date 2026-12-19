const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

// GHSA-586q-8676-p43g. Keep the binary distribution and its official checksum together.
// https://gradle.org/release-checksums/
const version = '9.9.4';
const checksum = 'b2e9488498a2495d12f499d55c9a16fc48b1961ef051d384e13276e333de9f9b';

function patchWrapper(source) {
  const url = /^distributionUrl=.*\/gradle-(\d+\.\d+(?:\.\d+)?)-(?:bin|all)\.zip\r?$/m;
  const current = source.match(url)?.[1];
  if (!current) throw new Error('Unrecognized Gradle distribution. Review the Expo Android template.');
  // Avoid silently downgrading a newer template when upgrading Expo.
  if (current.localeCompare(version, 'en', { numeric: true }) > 0) return source;
  const newline = source.includes('\r\n') ? '\r\n' : '\n';
  const lines = source.split(/\r?\n/).filter(line => !/^distributionSha256Sum=/.test(line));
  return lines.map(line => url.test(line)
    ? [`distributionUrl=https\\://services.gradle.org/distributions/gradle-${version}-bin.zip`,
       `distributionSha256Sum=${checksum}`].join(newline)
    : line).join(newline);
}

module.exports = function withPatchedGradle(config) {
  return withDangerousMod(config, ['android', async mod => {
    const file = path.join(mod.modRequest.platformProjectRoot, 'gradle', 'wrapper', 'gradle-wrapper.properties');
    const source = await fs.readFile(file, 'utf8');
    const updated = patchWrapper(source);
    if (updated !== source) await fs.writeFile(file, updated);
    return mod;
  }]);
};
module.exports.patchWrapper = patchWrapper;
