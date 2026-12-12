// SPDX-License-Identifier: MIT
// shots.mjs — take the entry screenshots: serve game/ locally, open each
// ?shot= scene in headless Chrome at 1280×720, and save real renders of
// the game's own code into screenshots/. Usage: node shots.mjs [chrome]

import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const chrome = process.argv[2] ||
  join(process.env.HOME, 'workspace/tools/chrome-shell/chrome-headless-shell-linux64/chrome-headless-shell');
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
mkdirSync(join(here, 'screenshots'), { recursive: true });

const server = spawn('node', ['serve.ts'], {
  cwd: here,
  env: { ...process.env, PORT: '18099' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
await new Promise((resolve) => {
  server.stdout.on('data', resolve);
  setTimeout(resolve, 2500);
});

try {
  for (const shot of shots) {
    const out = join(here, 'screenshots', shot.name.replace(/\.jpg$/, '.png'));
    const result = spawnSync(chrome, [
      '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
      '--window-size=1280,720', '--virtual-time-budget=4000',
      `--screenshot=${out}`,
      `http://localhost:18099/${shot.query}`,
    ], { encoding: 'utf8', timeout: 60000 });
    console.log(shot.name, result.status === 0 ? 'rendered' : `FAILED ${result.stderr?.slice(-300)}`);
  }
} finally {
  server.kill();
}
