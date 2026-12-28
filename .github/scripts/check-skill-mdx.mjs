// Compile the body of each SKILL.md as MDX. Mintlify parses skills as MDX and leaves a skill out
// of /.well-known/skills/index.json when it does not compile, for example on a bare <placeholder>.
// Usage: node check-skill-mdx.mjs <SKILL.md>... (needs @mdx-js/mdx installed)
import { compile } from '@mdx-js/mdx';
import { readFileSync } from 'node:fs';

let failed = 0;
for (const file of process.argv.slice(2)) {
  const text = readFileSync(file, 'utf8');
  const match = text.match(/^---\n[\s\S]*?\n---\n/);
  const body = match ? text.slice(match[0].length) : text;
  try {
    await compile(body);
    console.log(`ok   ${file}`);
  } catch (err) {
    failed++;
    console.log(`FAIL ${file}: ${String(err.message).split('\n')[0]}`);
  }
}
process.exit(failed ? 1 : 0);
