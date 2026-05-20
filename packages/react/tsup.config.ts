import { defineConfig } from 'tsup';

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
  // Banner is preserved in both ESM and CJS output. The 'use client' directive
  // is required so Next.js App Router treats these client components correctly.
  banner: {
    js: '"use client";',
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
