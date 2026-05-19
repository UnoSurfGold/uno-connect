/**
 * Lightweight relay transport for NIP-46.
 *
 * `applesauce-signers` is relay-agnostic — it accepts injected
 * `subscriptionMethod` + `publishMethod`. We provide a small wrapper around
 * `nostr-tools` `SimplePool` so consumers don't need to wire one up.
 *
 * Apps that already maintain their own pool (NDK, applesauce-relay, etc.)
 * can pass their own methods via the optional `transport` option to
 * `UnoConnect`.
 */

import { Observable } from 'rxjs';
import type { Event as NostrEvent } from 'nostr-tools/core';
import type { Filter } from 'nostr-tools/filter';
import { SimplePool } from 'nostr-tools/pool';

/** Lazy-init singleton pool — re-used across all UnoConnect instances. */
let sharedPool: SimplePool | null = null;
function getPool(): SimplePool {
  if (!sharedPool) sharedPool = new SimplePool();
  return sharedPool;
}

/** Subscribe to events on the given relays; returns an rxjs Observable. */
export function defaultSubscriptionMethod(
  relays: string[],
  filters: Filter[],
): Observable<NostrEvent | string> {
  return new Observable<NostrEvent | string>((subscriber) => {
    const pool = getPool();
    // nostr-tools `subscribeMany` takes a single filter; we merge our
    // input filters into one to keep the wire small. NIP-46 only ever
    // subscribes to a single filter (kind 24133 #p=client) so this is fine.
    const merged = mergeFilters(filters);
    const sub = pool.subscribeMany(relays, merged, {
      onevent(evt: NostrEvent) {
        subscriber.next(evt);
      },
      oneose() {
        subscriber.next('EOSE');
      },
      onclose() {
        // Don't complete — NIP-46 wants long-lived subscriptions and
        // we let the consumer close via unsubscribe.
      },
    });

    return () => {
      try {
        sub.close();
      } catch {
        /* ignore */
      }
    };
  });
}

function mergeFilters(filters: Filter[]): Filter {
  if (filters.length === 1) return filters[0]!;
  const out: Filter = {};
  for (const f of filters) {
    for (const [k, v] of Object.entries(f)) {
      if (v === undefined) continue;
      const key = k as keyof Filter;
      const existing = (out as Record<string, unknown>)[key];
      if (existing === undefined) {
        (out as Record<string, unknown>)[key] = v;
      } else if (Array.isArray(existing) && Array.isArray(v)) {
        (out as Record<string, unknown>)[key] = [...new Set([...existing, ...v])];
      }
    }
  }
  return out;
}

/** Publish a signed event to the given relays. */
export async function defaultPublishMethod(
  relays: string[],
  event: NostrEvent,
): Promise<void> {
  const pool = getPool();
  await Promise.allSettled(pool.publish(relays, event));
}

/** Reset the shared pool — exported for tests. */
export function _resetTransport(): void {
  if (sharedPool) {
    try {
      sharedPool.close([]);
    } catch {
      /* ignore */
    }
    sharedPool = null;
  }
}
