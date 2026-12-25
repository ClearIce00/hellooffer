import { transform } from 'esbuild';
import fs from 'node:fs';
fs.mkdirSync('.scratch', { recursive: true });
for (const name of ['src/core', 'src/api', 'src/sites', 'tests/run']) {
  const src = fs
    .readFileSync(name + '.ts', 'utf8')
    .replace(/from '(?:\.\.\/src\/|\.\/)(core|api|sites)'/g, "from './$1.mjs'");
  const { code } = await transform(src, { loader: 'ts', format: 'esm', target: 'node20' });
  fs.writeFileSync('.scratch/' + name.split('/')[1] + '.mjs', code);
}
fs.copyFileSync('dist/chrome/pdf.min.js', '.scratch/pdf.cjs');
fs.copyFileSync('dist/chrome/pdf.worker.min.js', '.scratch/pdf.worker.cjs');
await import('../.scratch/run.mjs');
