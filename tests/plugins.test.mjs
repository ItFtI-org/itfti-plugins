import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const pluginsDir = fileURLToPath(new URL('../plugins/', import.meta.url));
const allowedEntries = new Set(['.claude-plugin', 'skills', 'README.md']);

test('each entry plugin hands over to one ItF playbook', async (t) => {
  const folders = readdirSync(pluginsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory());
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
