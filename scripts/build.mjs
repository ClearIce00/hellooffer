import { build } from 'vite';
import vue from '@vitejs/plugin-vue';
import fs from 'node:fs';
import { icons } from './icons.mjs';
const demo = process.argv.includes('--demo');
for (const web of demo ? [false] : process.argv.includes('--web') ? [true] : [false, true]) {
  const outDir = web ? 'dist/web' : demo ? 'dist/demo' : 'dist/chrome';
  for (const name of web ? ['index'] : ['index', 'background', 'content']) {
    const lib = name !== 'index';
    await build({
      resolve: { preserveSymlinks: true },
      configFile: false,
      publicDir: false,
      base: './',
      mode: web ? 'web' : demo ? 'demo' : 'production',
      plugins: [vue()],
      define: { 'process.env.NODE_ENV': '"production"' },
      build: {
        outDir,
        emptyOutDir: !lib,
        target: 'chrome116',
        minify: 'esbuild',
        reportCompressedSize: false,
        ...(web ? { rollupOptions: { output: { inlineDynamicImports: true } } } : {}),
        ...(lib
          ? {
              lib: {
                entry: 'src/' + name + '.ts',
                formats: [name === 'content' ? 'iife' : 'es'],
                name: 'HelloOffer',
                fileName: () => name + '.js',
              },
              rollupOptions: { output: { inlineDynamicImports: true } },
            }
          : {}),
      },
    });
  }
  if (!web) fs.copyFileSync('manifest.json', outDir + '/manifest.json');
  const pdf = 'node_modules/pdfjs-dist/';
  for (const f of ['pdf.min.js', 'pdf.worker.min.js'])
    fs.copyFileSync(pdf + 'build/' + f, outDir + '/' + f);
  fs.cpSync(pdf + 'cmaps', outDir + '/cmaps', {
    recursive: true,
    filter: (p) => !p.includes('.DS_Store'),
  });
  fs.copyFileSync(pdf + 'LICENSE', outDir + '/PDF-LICENSE.txt');
  fs.copyFileSync('PRIVACY.md', outDir + '/PRIVACY.txt');
  fs.writeFileSync(
    outDir + '/LICENSES.txt',
    [
      'vue',
      'element-plus',
      'lucide-vue-next',
      '@vue/runtime-dom',
      '@vue/runtime-core',
      '@vue/reactivity',
      '@vue/shared',
      '@element-plus/icons-vue',
      'lodash-es',
      'lodash',
      'async-validator',
      'dayjs',
      '@floating-ui/core',
      '@floating-ui/dom',
      '@popperjs/core',
      '@vueuse/core',
      '@vueuse/shared',
    ]
      .map((n) => {
        const p = 'node_modules/' + n;
        if (!fs.existsSync(p)) return '';
        const l = fs.readdirSync(p).find((f) => /^licen[cs]e(\.md|\.txt)?$/i.test(f));
        return l ? n + '\n' + fs.readFileSync(p + '/' + l, 'utf8') : '';
      })
      .join('\n'),
  );
  icons(outDir);
}
