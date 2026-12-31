// A throwaway folder with the given files, and a runner for a check script in tools/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { root } from './_lib.mjs';

export function folder(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-chk-'));
  for (const [f, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); }
  process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
export const tool = (name, ...args) => spawnSync(process.execPath, [path.join(root, 'tools', name), ...args], { encoding: 'utf8', maxBuffer: 64 << 20 });
