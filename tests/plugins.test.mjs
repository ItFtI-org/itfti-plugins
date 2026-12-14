import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const pluginsDir = fileURLToPath(new URL('../plugins/', import.meta.url));
const allowedEntries = new Set(['.claude-plugin', 'skills', 'README.md']);

test('each entry plugin hands over to one ItF playbook', async (t) => {
  const folders = readdirSync(pluginsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'itf');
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
