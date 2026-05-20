/**
 * Vitest global setup. `@testing-library/react`'s auto-cleanup runs
 * via `afterEach(cleanup)` automatically when the test environment
 * supports it AND globals are enabled. We don't enable globals (so
 * tests don't depend on ambient `describe` / `it`), so wire cleanup
 * explicitly here.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});
