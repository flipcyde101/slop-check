import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { matchGlob, loadConfig, enabledRules, isIgnored } from '../src/config.js';
import { makeTempDir } from './helpers.js';

function dirWithConfig(t, content) {
  const dir = makeTempDir(t, 'slop-check-config-');
  if (content !== undefined) {
    writeFileSync(join(dir, '.slopcheckrc.json'), content);
  }
  return dir;
}

test('matchGlob handles ** * and ?', () => {
  assert.equal(matchGlob('docs/legacy/**', 'docs/legacy/a/b.md'), true);
  assert.equal(matchGlob('**/*.generated.ts', 'src/x.generated.ts'), true);
  assert.equal(matchGlob('src/?.js', 'src/a.js'), true);
  assert.equal(matchGlob('src/?.js', 'src/ab.js'), false);
  assert.equal(matchGlob('dist/**', 'src/dist.js'), false);
});
test('folder ignore patterns work with common path formats', () => {
  assert.equal(matchGlob('docs', 'docs/x.js'), true);
  assert.equal(matchGlob('docs/', 'docs/x.js'), true);
  assert.equal(matchGlob('./docs/**', 'docs/x.js'), true);
  assert.equal(matchGlob('/docs/**', 'docs/x.js'), true);
  assert.equal(matchGlob('docs', 'docs'), true);
  assert.equal(matchGlob('docs', 'packages/docs'), true);
});
test('existing ignore patterns continue to work', () => {
  assert.equal(matchGlob('*.generated.ts', 'src/app.generated.ts'), true);
  assert.equal(matchGlob('docs/legacy/**', 'docs/legacy/old.js'), true);
  assert.equal(matchGlob('*.generated.ts', 'src/nested/app.generated.ts'), true);
  assert.equal(matchGlob('*.lock', 'deep/folder.lock/file.js'), false);
});

test('a pattern without a slash matches the file name at any depth', () => {
  assert.equal(matchGlob('*.lock', 'deep/Cargo.lock'), true);
  assert.equal(matchGlob('*.lock', 'lockfile.js'), false);
});

test('dots and other characters are literal', () => {
  assert.equal(matchGlob('a.js', 'abjs'), false);
  assert.equal(matchGlob('a+b.js', 'a+b.js'), true);
});

test('no config file gives defaults', (t) => {
  const config = loadConfig(dirWithConfig(t));
  assert.deepEqual(config, { rules: {}, ignore: [], maxScore: null, warnings: [], errors: [] });
  assert.ok(enabledRules(config).has('empty-catch'));
  assert.ok(!enabledRules(config).has('em-dash'));
  assert.ok(!enabledRules(config).has('ai-attribution'));
});

test('config turns rules on and off and warns about unknown ones', (t) => {
  const config = loadConfig(dirWithConfig(t, '{ "rules": { "buzzword": "off", "em-dash": "on", "nope": "off" } }'));
  const enabled = enabledRules(config);
  assert.ok(!enabled.has('buzzword'));
  assert.ok(enabled.has('em-dash'));
  assert.equal(config.warnings.length, 1);
  assert.match(config.warnings[0], /unknown rule "nope"/);
});

test('config reads ignore and maxScore', (t) => {
  const config = loadConfig(dirWithConfig(t, '{ "ignore": ["docs/**"], "maxScore": 30 }'));
  assert.deepEqual(config.ignore, ['docs/**']);
  assert.equal(config.maxScore, 30);
  assert.equal(isIgnored('docs/a.md', config), true);
});

test('config reads a UTF-8 BOM without changing string values', (t) => {
  const pattern = 'docs/\uFEFFnotes.md';
  const content = '\uFEFF' + JSON.stringify({ ignore: [pattern], maxScore: 0 });
  const config = loadConfig(dirWithConfig(t, content));
  assert.equal(config.maxScore, 0);
  assert.deepEqual(config.ignore, [pattern]);
  assert.deepEqual(config.warnings, []);
});

test('invalid JSON is an error', (t) => {
  const config = loadConfig(dirWithConfig(t, '{ nope'));
  assert.equal(config.errors.length, 1);
  assert.match(config.errors[0], /\.slopcheckrc\.json/);
  assert.deepEqual(config.rules, {});
});

test('wrong value types warn, except a bad maxScore is an error', (t) => {
  const config = loadConfig(dirWithConfig(t, '{ "rules": { "em-dash": "maybe" }, "ignore": "docs", "maxScore": "high" }'));
  assert.equal(config.warnings.length, 2);
  assert.equal(config.errors.length, 1);
  assert.match(config.errors[0], /maxScore/);
  assert.deepEqual(config.ignore, []);
  assert.equal(config.maxScore, null);
});

test('default ignores cover dependencies, builds and lockfiles', (t) => {
  const config = loadConfig(dirWithConfig(t));
  for (const path of ['node_modules/a.js', 'packages/x/node_modules/a.js', 'dist/a.js', 'package-lock.json', 'a/yarn.lock', 'app.min.js', 'a.js.map', 'vendor/x.go']) {
    assert.equal(isIgnored(path, config), true, path);
  }
  assert.equal(isIgnored('src/distance.js', config), false);
});

test('a config that is not an object is an error', (t) => {
  const config = loadConfig(dirWithConfig(t, 'null'));
  assert.equal(config.errors.length, 1);
  assert.deepEqual(config.rules, {});
});

test('"rules" that is not an object gives one warning', (t) => {
  const config = loadConfig(dirWithConfig(t, '{ "rules": "off" }'));
  assert.equal(config.warnings.length, 1);
  assert.match(config.warnings[0], /"rules"/);
});

test('generated files are ignored by default', (t) => {
  const config = loadConfig(dirWithConfig(t));
  assert.equal(isIgnored('src/client.gen.ts', config), true);
  assert.equal(isIgnored('src/api.generated.ts', config), true);
  // Toolchains commit these beside the code, so their lines are not a change anyone wrote (#40).
  const generated = [
    'api/user.pb.go', 'api/user_pb2.py', 'api/user_pb2_grpc.py', 'lib/model.g.dart',
    'lib/model.freezed.dart', 'lib/user.pb.dart', 'lib/user.pbenum.dart', 'lib/user.pbgrpc.dart',
    'lib/user.pbjson.dart',
  ];
  for (const path of generated) {
    assert.equal(isIgnored(path, config), true, path);
  }
  assert.equal(isIgnored('api/user.go', config), false);
  assert.equal(isIgnored('lib/model.dart', config), false);
});

test('a wrong-case top-level key gives a warning that names the right key', (t) => {
  const config = loadConfig(dirWithConfig(t, '{ "maxscore": 0 }'));
  assert.deepEqual(config.warnings, ['unknown key "maxscore" in .slopcheckrc.json. Did you mean "maxScore"?']);
  assert.equal(config.maxScore, null);
});

test('a misspelled top-level key gets the closest known key as a suggestion', (t) => {
  const config = loadConfig(dirWithConfig(t, '{ "ignores": ["a.js"], "rule": { "em-dash": "on" } }'));
  assert.deepEqual(config.warnings, [
    'unknown key "ignores" in .slopcheckrc.json. Did you mean "ignore"?',
    'unknown key "rule" in .slopcheckrc.json. Did you mean "rules"?',
  ]);
  assert.deepEqual(config.ignore, []);
  assert.deepEqual(config.rules, {});
});

test('a made-up top-level key gives a warning without a suggestion', (t) => {
  const config = loadConfig(dirWithConfig(t, '{ "colour": "red" }'));
  assert.deepEqual(config.warnings, ['unknown key "colour" in .slopcheckrc.json']);
});

test('known keys and $schema give no warnings', (t) => {
  const content = '{ "$schema": "https://example.com/schema.json", "rules": { "em-dash": "on" }, "ignore": ["a.js"], "maxScore": 10 }';
  const config = loadConfig(dirWithConfig(t, content));
  assert.deepEqual(config.warnings, []);
  assert.equal(config.maxScore, 10);
});

test('a JSON syntax error is reported as an error', (t) => {
  const config = loadConfig(dirWithConfig(t, '{ "rules": { "em-dash": "on" },'));
  assert.equal(config.errors.length, 1);
  assert.match(config.errors[0], /\.slopcheckrc\.json/);
  assert.deepEqual(config.warnings, []);
});

test('a string maxScore is reported as an error', (t) => {
  const config = loadConfig(dirWithConfig(t, '{ "maxScore": "high" }'));
  assert.equal(config.errors.length, 1);
  assert.match(config.errors[0], /maxScore/);
  assert.equal(config.maxScore, null);
});
