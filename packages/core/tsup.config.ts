import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    modal: 'src/modal.ts',
    permissions: 'src/permissions.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  splitting: true,
  sourcemap: true,
  clean: true,
  treeshake: true,
  minify: false,
  target: 'es2022',
  external: ['applesauce-signers', 'applesauce-core', 'nostr-tools', 'rxjs'],
});
