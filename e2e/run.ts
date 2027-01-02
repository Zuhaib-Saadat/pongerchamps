// Builds the game once for these tests, starts a server for it and a local meeting place, and runs them:
//   npm run e2e                 everything
//   npm run e2e -- online       only e2e/online.test.ts
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { serve } from '../server.mjs';

const GAME = 5199,
  MEET = 5198 + 10,
  only = process.argv.slice(2),
  files = readdirSync('e2e')
    .filter(f => f.endsWith('.test.ts') && (!only.length || only.some(o => f.startsWith(o))))
    .map(f => `e2e/${f}`),
  dir = mkdtempSync(join(tmpdir(), 'paddle-'));
execFileSync('npx', ['vite', 'build', '--outDir', join(dir, 'game'), '--emptyOutDir', '--logLevel', 'error'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_MEET: `http://127.0.0.1:${MEET}` },
});
const server = serve(join(dir, 'game')).listen(GAME, '127.0.0.1');
// One whole process group, because npx starts others that would stay behind.
const meet = files.some(f => f.includes('online'))
  ? spawn(
      'npx',
      [
        'wrangler',
        'dev',
        '--config',
        'meet/wrangler.jsonc',
        '--port',
        String(MEET),
        '--ip',
        '127.0.0.1',
        '--persist-to',
        join(dir, 'meet'),
        '--show-interactive-dev-session=false',
      ],
      { stdio: 'ignore', detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } },
    )
  : null;
let code = 1;
try {
  for (let i = 0; meet && i < 120; i++) {
    if (
      await fetch(`http://127.0.0.1:${MEET}/`).then(
        r => r.ok,
        () => false,
      )
    )
      break;
    if (i === 119) throw new Error('the local meeting place does not start');
    await new Promise(r => setTimeout(r, 500));
  }
  code = await new Promise<number>(r =>
    spawn(process.execPath, ['--import', './tools/ts.mjs', '--test', '--test-concurrency=2', '--test-timeout=480000', ...files], {
      stdio: 'inherit',
    }).on('close', c => r(c ?? 1)),
  );
} finally {
  if (meet?.pid)
    try {
      process.kill(-meet.pid);
    } catch {
      /* has ended already */
    }
  server.close();
  server.closeAllConnections();
  rmSync(dir, { recursive: true, force: true });
}
process.exit(code);
