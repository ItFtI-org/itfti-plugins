import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const pluginsDir = fileURLToPath(new URL('../plugins/', import.meta.url));
const allowedEntries = new Set(['.claude-plugin', 'skills', 'README.md']);

test('each entry plugin hands over to one ItF playbook', async (t) => {
  const folders = readdirSync(pluginsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith('itf-'));
  assert.ok(folders.length > 0, 'Expected at least one plugin folder');

  for (const { name } of folders) {
    await t.test(name, () => {
      const folder = path.join(pluginsDir, name);
      const match = /^itf-([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(name);
      assert.ok(match, `${name}: expected a plugin folder named itf-<task>`);
      const [, task] = match;
      for (const entry of readdirSync(folder)) {
        assert.ok(allowedEntries.has(entry), `${name}: unexpected entry ${entry}`);
      }

      const manifest = JSON.parse(readFileSync(path.join(folder, '.claude-plugin/plugin.json'), 'utf8'));
      assert.equal(manifest.name, name, `${name}: plugin.json name must match the folder`);
      assert.deepEqual(manifest.dependencies, ['itf'], `${name}: dependencies must be exactly ["itf"]`);

      const skillPath = path.join('skills', task, 'SKILL.md');
      const skillFiles = readdirSync(folder, { recursive: true })
        .filter((file) => path.basename(file) === 'SKILL.md');
      assert.deepEqual(skillFiles, [skillPath], `${name}: expected exactly one skill at ${skillPath}`);
      const fullSkillPath = path.join(folder, skillPath);
      assert.ok(statSync(fullSkillPath).isFile(), `${name}: ${skillPath} must be a file`);
      const skill = readFileSync(fullSkillPath, 'utf8');
      assert.ok(Buffer.byteLength(skill, 'utf8') < 1500, `${name}: SKILL.md must be under 1,500 bytes`);
      const metadata = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(skill);
      assert.ok(metadata, `${name}: SKILL.md needs frontmatter`);
      const skillName = /^name:[ \t]*(.+)$/m.exec(metadata[1])?.[1].trim();
      assert.equal(skillName, task, `${name}: SKILL.md frontmatter name must be ${task}`);

      const body = skill.slice(metadata[0].length);
      const playbook = `playbooks/${task}.md`;
      assert.ok(body.includes(playbook), `${name}: SKILL.md must name ${playbook}`);
      assert.ok(body.includes('itf:impact-to-funding'), `${name}: SKILL.md must name itf:impact-to-funding`);
    });
  }
});

function pluginFiles(folder, prefix = '') {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const relative = `${prefix}${entry.name}`;
    if (entry.isDirectory()) {
      return pluginFiles(path.join(folder, entry.name), `${relative}/`);
    }
    assert.ok(entry.isFile(), `itf: ${relative} must be a regular file`);
    return [relative];
  });
}

test('the built itf plugin matches its release provenance', (t) => {
  const folder = path.join(pluginsDir, 'itf');
  const entry = lstatSync(folder, { throwIfNoEntry: false });
  if (!entry) return t.skip('No core release published yet');
  assert.ok(entry.isDirectory(), 'plugins/itf must be a directory');

  const files = pluginFiles(folder).filter((file) => file !== 'provenance.json');
  const provenance = JSON.parse(readFileSync(path.join(folder, 'provenance.json'), 'utf8'));
  assert.equal(provenance.contractVersion, 'itf.claude-plugin/0.1');
  assert.deepEqual(files.sort(), Object.keys(provenance.files).sort(), 'itf: file inventory');
  for (const file of files) {
    const hash = createHash('sha256').update(readFileSync(path.join(folder, file))).digest('hex');
    assert.equal(hash, provenance.files[file], `itf: SHA-256 for ${file}`);
  }

  const manifest = JSON.parse(readFileSync(path.join(folder, '.claude-plugin', 'plugin.json'), 'utf8'));
  assert.equal(manifest.name, 'itf');
  assert.match(provenance.tag, /^v.+/);
  assert.equal(manifest.version, provenance.tag.slice(1));
});

const publisherBundles = {
  'publish-funding-intentions': {
    mode: 'manifest',
    schemas: ['fti-manifest-0.1.json', 'fti-requirements-0.1.json'],
    homepage: 'https://itfti.org/fti/publish',
  },
  'publish-organisation-needs': {
    mode: 'needs',
    schemas: ['fti-needs-0.1.json'],
    homepage: 'https://itfti.org/fti/needs',
  },
};

test('the itfti marketplace lists the two standalone FtI publisher plugins', async (t) => {
  const marketplace = JSON.parse(readFileSync(new URL('../.claude-plugin/marketplace.json', import.meta.url), 'utf8'));
  const folders = readdirSync(pluginsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith('fti-'))
    .map(({ name }) => name).sort();
  assert.equal(marketplace.name, 'itfti');
  assert.deepEqual(marketplace.owner, { name: 'ItFtI' });
  assert.deepEqual(folders, Object.keys(publisherBundles).map((task) => `fti-${task}`).sort());
  assert.deepEqual(marketplace.plugins.map(({ name }) => name).sort(), folders);

  const scripts = [];
  for (const [task, { mode, schemas, homepage }] of Object.entries(publisherBundles)) {
    await t.test(task, () => {
      const name = `fti-${task}`;
      const folder = path.join(pluginsDir, name);
      const manifest = JSON.parse(readFileSync(path.join(folder, '.claude-plugin', 'plugin.json'), 'utf8'));
      const listing = marketplace.plugins.find((entry) => entry.name === name);
      assert.equal(manifest.name, name);
      assert.equal(manifest.version, listing.version);
      assert.equal(manifest.homepage, homepage);
      assert.equal(manifest.license, 'CC0-1.0');
      assert.ok(!Object.hasOwn(manifest, 'dependencies'), `${name} must be standalone`);
      assert.equal(listing.source, `./plugins/${name}`);
      assert.match(listing.description, /^Optional:/);
      const readme = readFileSync(path.join(folder, 'README.md'), 'utf8');
      assert.ok(readme.match(/\b[\p{L}\p{N}]+\b/gu).length >= 40, `${name} README is too short`);

      const skillPath = path.join('skills', task, 'SKILL.md');
      const skills = readdirSync(folder, { recursive: true }).filter((file) => path.basename(file) === 'SKILL.md');
      assert.deepEqual(skills, [skillPath]);
      assert.match(readFileSync(path.join(folder, skillPath), 'utf8'), /scripts\/validate\.py/);
      const skill = path.join(folder, 'skills', task);
      const schemaFolder = path.join(skill, 'schemas');
      const expected = mode === 'manifest' ? [...schemas, 'commongrants-v0.5.0'] : schemas;
      assert.deepEqual(readdirSync(schemaFolder).sort(), [...expected].sort());
      for (const file of [...schemas.map((schema) => `schemas/${schema}`), 'references/guide.md', `examples/fti-${mode}.example.json`]) {
        assert.ok(statSync(path.join(skill, file)).isFile(), `${name}: ${file} must be a file`);
      }
      scripts.push(readFileSync(path.join(skill, 'scripts', 'validate.py')));
      if (mode === 'manifest') verifyCommonGrants(path.join(schemaFolder, 'commongrants-v0.5.0'));
    });
  }
  assert.deepEqual(scripts[0], scripts[1], 'Both skills must ship the same validator');
});

function verifyCommonGrants(folder) {
  const sources = JSON.parse(readFileSync(path.join(folder, 'sources.json'), 'utf8'));
  assert.equal(sources.version, '0.5.0');
  assert.equal(sources.license, 'CC0-1.0');
  assert.equal(sources.files.length, 36);
  const files = sources.files.map(({ name, jsonSha256 }) => [name.replace(/\.yaml$/, '.json'), jsonSha256]);
  files.push(['LICENSE.md', sources.licenseSha256]);
  assert.deepEqual(readdirSync(folder).sort(), [...files.map(([file]) => file), 'sources.json'].sort());
  for (const [file, expected] of files) {
    const actual = createHash('sha256').update(readFileSync(path.join(folder, file))).digest('hex');
    assert.equal(actual, expected, `CommonGrants checksum: ${file}`);
  }
}

test('the bundled validators check public examples and reject invalid drafts', async (t) => {
  const probe = 'import importlib.util, sys; sys.exit(0 if importlib.util.find_spec("jsonschema") else 3)';
  // On Windows, `python3` can be a Microsoft Store stub that exits 9009, so try the
  // other usual launchers before deciding Python is missing.
  const candidates = [['python3'], ['python'], ['py', '-3']];
  let interpreter;
  let withoutJsonschema;
  for (const [command, ...args] of candidates) {
    const python = spawnSync(command, [...args, '-c', probe], { encoding: 'utf8', timeout: 10_000 });
    if (python.status === 0) { interpreter = [command, ...args]; break; }
    if (python.status === 3) withoutJsonschema ??= command;
  }
  if (!interpreter && withoutJsonschema) return t.skip(`jsonschema is not installed for ${withoutJsonschema}`);
  if (!interpreter) return t.skip('Python 3 is not installed');
  const [pythonCommand, ...pythonArgs] = interpreter;

  const scratch = mkdtempSync(path.join(os.tmpdir(), 'fti-publisher-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  for (const [task, { mode, schemas }] of Object.entries(publisherBundles)) {
    await t.test(mode, () => {
      const skill = path.join(pluginsDir, `fti-${task}`, 'skills', task);
      const script = path.join(skill, 'scripts', 'validate.py');
      const example = path.join(skill, 'examples', `fti-${mode}.example.json`);
      const draft = path.join(scratch, `${mode}.json`);
      const original = JSON.parse(readFileSync(example, 'utf8'));
      const run = (file, status, flags = []) => {
        const result = spawnSync(pythonCommand, [...pythonArgs, ...flags, script, file, mode], { encoding: 'utf8', timeout: 10_000 });
        assert.ifError(result.error);
        assert.equal(result.status, status, result.stderr || result.stdout);
        return JSON.parse(result.stdout);
      };

      const report = run(example, 0);
      assert.equal(report.status, 'valid');
      assert.equal(report.schema, `https://itfti.org/schema/${schemas[0]}`);
      assert.match(report.jsonschema, /^\d+\./);
      assert.ok(report.checks.includes('JSON Schema Draft 2020-12 (date, date-time, uri)'));
      assert.deepEqual(report.errors, []);

      const missingRequired = structuredClone(original);
      delete missingRequired.publisher;
      writeFileSync(draft, JSON.stringify(missingRequired));
      assert.ok(run(draft, 1).errors.some(({ message }) => /'publisher' is a required property/.test(message)));

      const invalid = structuredClone(original);
      invalid.entries[1].entryId = invalid.entries[0].entryId;
      invalid.review = { reviewedOn: '2026-12-14', reviewDueOn: '2026-12-13' };
      invalid.canonicalUrl = 'https://example.org/%zz';
      writeFileSync(draft, JSON.stringify(invalid));
      const expectedPaths = ['/canonicalUrl', '/entries/1/entryId', '/review/reviewDueOn'];
      const invalidReport = run(draft, 1);
      for (const expectedPath of expectedPaths) {
        assert.ok(invalidReport.errors.some(({ path }) => path === expectedPath), expectedPath);
      }

      const partial = run(draft, 2, ['-S']);
      assert.equal(partial.status, 'partial');
      assert.equal(partial.jsonschema, null);
      assert.match(partial.note, /jsonschema is not installed/);
      assert.equal(partial.checks.length, 2);
      assert.deepEqual(partial.errors.map(({ path }) => path).sort(), expectedPaths.slice(1));

      if (mode === 'needs') {
        const invalidDates = structuredClone(original);
        invalidDates.entries[0].terms.timing = { dueAt: '2026-02-30T09:00:00Z' };
        invalidDates.review.reviewedOn = '2026-02-30';
        writeFileSync(draft, JSON.stringify(invalidDates));
        const paths = run(draft, 1).errors.map(({ path }) => path);
        assert.ok(paths.includes('/entries/0/terms/timing/dueAt'));
        assert.ok(paths.includes('/review/reviewedOn'));
      }
    });
  }
});
