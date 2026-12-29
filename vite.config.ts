import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const pkg = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf-8')
) as { version: string };

// Display short label like "0.1" for 0.1.0, or full semver if patch > 0 (e.g. "0.1.2")
const appVersion = pkg.version.endsWith('.0')
  ? pkg.version.slice(0, -2)
  : pkg.version;
const buildId = new Date().toISOString();

function emitVersionManifest(): Plugin {
  return {
    name: 'emit-version-manifest',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify(
          {
            version: appVersion,
            semver: pkg.version,
            buildId,
          },
          null,
          2
        ),
      });
    },
  };
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_BUILD_ID__: JSON.stringify(buildId),
  },
  plugins: [react(), tailwindcss(), emitVersionManifest()],
});
