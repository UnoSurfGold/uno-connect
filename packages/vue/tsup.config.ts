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
  external: [
    'vue',
    '@nostr-uno/connect',
    'applesauce-signers',
    'applesauce-core',
    'nostr-tools',
    'rxjs',
  ],
});
