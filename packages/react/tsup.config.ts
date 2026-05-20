import { defineConfig } from 'tsup';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

/**
 * The `'use client'` directive must be the literal first token of every
 * file Next.js's RSC bundler sees. tsup's `banner` option places it
 * inside an ESM module wrapper, where Rollup then strips it as an
 * unused module-level directive (you see the warning in build output).
 *
 * We work around it the simple, reliable way: after tsup finishes, we
 * read each emitted entry and prepend the directive ourselves.
 */
async function prependUseClient(): Promise<void> {
  const distDir = resolve(import.meta.dirname ?? '.', 'dist');
  const files = ['index.js', 'index.cjs'];
  for (const file of files) {
    const full = resolve(distDir, file);
    try {
      const src = await readFile(full, 'utf8');
      // Match common pre-existing directives so we don't double-prepend.
      if (src.startsWith("'use client'") || src.startsWith('"use client"')) continue;
      // For CJS, the typical first line is `'use strict';`. We insert
      // 'use client' BEFORE 'use strict' so Next sees it first.
      const out = `'use client';\n${src}`;
      await writeFile(full, out, 'utf8');
    } catch {
      /* file may not exist for this format; ignore */
    }
  }
}

export default defineConfig({
  entry: {
    index: 'src/index.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  treeshake: true,
  minify: false,
  target: 'es2022',
  async onSuccess() {
    await prependUseClient();
  },
  external: [
    'react',
    'react-dom',
    'react/jsx-runtime',
    '@nostr-uno/connect',
    '@nostr-uno/connect/modal',
    'applesauce-signers',
    'applesauce-core',
    'nostr-tools',
    'rxjs',
  ],
});
