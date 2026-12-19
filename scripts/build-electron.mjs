import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.join(process.cwd(), 'dist-electron');
fs.mkdirSync(path.join(outDir, 'main'), { recursive: true });
fs.mkdirSync(path.join(outDir, 'preload'), { recursive: true });

await esbuild.build({
  entryPoints: ['electron/main/index.ts'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  outfile: 'dist-electron/main/index.js',
  external: ['electron', '@huggingface/transformers', 'onnxruntime-node', 'sharp'],
  sourcemap: false,
  minify: false,
});

await esbuild.build({
  entryPoints: ['electron/preload/index.ts'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  outfile: 'dist-electron/preload/index.js',
  external: ['electron'],
  sourcemap: false,
  minify: false,
});

console.log('Electron main & preload compiled successfully.');
