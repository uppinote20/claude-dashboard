import { mkdtempSync, rmSync } from 'fs';
import os from 'os';
import path from 'path';
import { defineConfig } from 'vitest/config';

// Tests write caches under the home directory: give them one of their own.
const home = mkdtempSync(path.join(os.tmpdir(), 'claude-dashboard-home-'));
process.on('exit', () => rmSync(home, { recursive: true, force: true }));

export default defineConfig({
  test: {
    include: ['scripts/__tests__/**/*.test.ts'],
    env: { HOME: home },
  },
  define: {
    __VERSION__: JSON.stringify('test'),
  },
});
