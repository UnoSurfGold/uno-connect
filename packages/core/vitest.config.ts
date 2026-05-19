import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      // QR (presentational), modal (DOM-only), transport (live relay only)
      // and the relay-round-trip paths in client.ts are covered by
      // integration tests against a live Uno staging instance, not by
      // these unit-level tests.
      exclude: [
        'src/**/*.d.ts',
        'src/modal.ts',
        'src/qr.ts',
        'src/transport.ts',
        'src/types.ts',
        'src/index.ts',
      ],
      // The relay-round-trip paths in client.ts and the localStorage
      // adapter branches in storage.ts need browser/integration tests;
      // we enforce strict thresholds only on the pure-logic modules.
      thresholds: {
        lines: 55,
        functions: 70,
        statements: 55,
        branches: 75,
      },
    },
  },
});
