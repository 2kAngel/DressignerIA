import { build } from 'esbuild';
import { readdirSync, rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const testsDir = resolve('tests');
const outDir = join(testsDir, '.dist');

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const testFiles = readdirSync(testsDir)
  .filter((f) => f.endsWith('.test.ts'))
  .map((f) => join(testsDir, f));

if (testFiles.length === 0) {
  console.error('No .test.ts files found in tests/');
  process.exit(1);
}

await build({
  entryPoints: testFiles,
  outdir: outDir,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  outExtension: { '.js': '.mjs' },
  sourcemap: 'inline',
  logLevel: 'silent',
});

const builtFiles = readdirSync(outDir)
  .filter((f) => f.endsWith('.mjs'))
  .map((f) => join(outDir, f));

const res = spawnSync(process.execPath, ['--test', ...builtFiles], {
  stdio: 'inherit',
});

rmSync(outDir, { recursive: true, force: true });
process.exit(res.status ?? 1);
