import assert from 'node:assert/strict'
import test from 'node:test'
import { repository } from '../src/projects/studio/product'
import {
  clearReleaseCache,
  fetchLatestRelease,
  getCachedReleaseState,
  RELEASE_CACHE_KEY,
  RELEASE_CACHE_TTL_MS,
  RELEASE_COOLDOWN_MAX_MS,
  RELEASE_COOLDOWN_MIN_MS,
  RELEASE_STALE_MAX_AGE_MS,
} from '../src/projects/studio/releases'

function githubReleasePayload(version: string) {
  const tag = `v${version}`
  const prefix = `${repository}/releases/download/${tag}/`
  return [
    {
      draft: false,
      tag_name: tag,
      assets: [
        {
          name: `nulz-${tag}-macos-arm64.zip`,
          browser_download_url: `${prefix}nulz-${tag}-macos-arm64.zip`,
        },
        {
          name: `nulz-${tag}-windows-x64-setup.exe`,
          browser_download_url: `${prefix}nulz-${tag}-windows-x64-setup.exe`,
        },
      ],
    },
  ]
}

function createMemoryStorage(initial?: Record<string, string>): Storage {
  const store = new Map<string, string>(Object.entries(initial ?? {}))
  return {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      return store.get(key) ?? null
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null
    },
    removeItem(key: string) {
      store.delete(key)
    },
    setItem(key: string, value: string) {
      store.set(key, value)
    },
  }
}

async function withMockBrowser(
  options: {
    storage?: Storage | 'throw'
    fetchImpl?: typeof globalThis.fetch
    hideAbortSignalHelpers?: boolean
  },
  run: (ctx: { events: Array<[string, Record<string, unknown> | undefined]> }) => Promise<void>,
) {
  const events: Array<[string, Record<string, unknown> | undefined]> = []
  const prevWindow = (globalThis as Record<string, unknown>).window
  const prevFetch = globalThis.fetch
  const anyDescriptor = Object.getOwnPropertyDescriptor(AbortSignal, 'any')
  const timeoutDescriptor = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout')

  const mockWindow: Record<string, unknown> = {
    location: { hostname: 'nulz.org', protocol: 'https:' },
    gtag: (_cmd: string, name: string, params?: Record<string, unknown>) => {
      events.push([name, params])
    },
  }
  if (options.storage === 'throw') {
    Object.defineProperty(mockWindow, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError: storage blocked')
      },
    })
  } else if (options.storage) {
    mockWindow.localStorage = options.storage
  }

  try {
    ;(globalThis as Record<string, unknown>).window = mockWindow
    if (options.fetchImpl) globalThis.fetch = options.fetchImpl
    if (options.hideAbortSignalHelpers) {
      Object.defineProperty(AbortSignal, 'any', {
        value: undefined,
        configurable: true,
        writable: true,
      })
      Object.defineProperty(AbortSignal, 'timeout', {
        value: undefined,
        configurable: true,
        writable: true,
      })
    }
    clearReleaseCache({ memoryOnly: true })
    await run({ events })
  } finally {
    clearReleaseCache()
    if (anyDescriptor) Object.defineProperty(AbortSignal, 'any', anyDescriptor)
    if (timeoutDescriptor) Object.defineProperty(AbortSignal, 'timeout', timeoutDescriptor)
    globalThis.fetch = prevFetch
    if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window
    else (globalThis as Record<string, unknown>).window = prevWindow
  }
}

test('fetchLatestRelease works when AbortSignal.any and AbortSignal.timeout are absent', async () => {
  const seenInits: Array<RequestInit | undefined> = []
  await withMockBrowser(
    {
      storage: createMemoryStorage(),
      hideAbortSignalHelpers: true,
      fetchImpl: async (_input, init) => {
        seenInits.push(init)
        return new Response(JSON.stringify(githubReleasePayload('1.0.0-rc.31')), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      },
    },
    async ({ events }) => {
      assert.equal((AbortSignal as unknown as Record<string, unknown>).any, undefined)
      assert.equal((AbortSignal as unknown as Record<string, unknown>).timeout, undefined)

      const controller = new AbortController()
      const release = await fetchLatestRelease(controller.signal)
      assert.equal(release?.version, '1.0.0-rc.31')
      assert.equal(seenInits.length, 1)
      assert.equal(seenInits[0]?.cache, 'default')
      assert.ok(seenInits[0]?.signal instanceof AbortSignal)
      assert.deepEqual(events, [])
    },
  )
})

test('fetchLatestRelease uses memory and localStorage cache within TTL and refreshes after expiry', async () => {
  let fetchCount = 0
  let now = 1_700_000_000_000
  const storage = createMemoryStorage()

  await withMockBrowser(
    {
      storage,
      fetchImpl: async () => {
        fetchCount++
        const version = fetchCount === 1 ? '1.0.0-rc.31' : '1.0.0-rc.32'
        return new Response(JSON.stringify(githubReleasePayload(version)), { status: 200 })
      },
    },
    async ({ events }) => {
      const first = await fetchLatestRelease(new AbortController().signal, { now: () => now })
      assert.equal(first?.version, '1.0.0-rc.31')
      assert.equal(fetchCount, 1)

      // Within TTL: memory hit avoids network request.
      now += 60_000
      const hitState = getCachedReleaseState(now)
      assert.equal(hitState.status, 'hit')
      assert.equal(hitState.release.version, '1.0.0-rc.31')
      const second = await fetchLatestRelease(new AbortController().signal, { now: () => now })
      assert.equal(second?.version, '1.0.0-rc.31')
      assert.equal(fetchCount, 1)

      // Simulate page reload (memory cleared): localStorage hit avoids network request.
      clearReleaseCache({ memoryOnly: true })
      const third = await fetchLatestRelease(new AbortController().signal, { now: () => now })
      assert.equal(third?.version, '1.0.0-rc.31')
      assert.equal(fetchCount, 1)

      // After TTL expiry: refreshes live from GitHub API.
      now += RELEASE_CACHE_TTL_MS + 1
      assert.deepEqual(getCachedReleaseState(now), { status: 'miss' })
      const fourth = await fetchLatestRelease(new AbortController().signal, { now: () => now })
      assert.equal(fourth?.version, '1.0.0-rc.32')
      assert.equal(fetchCount, 2)
      assert.deepEqual(events, [])
    },
  )
})

test('cold rate-limited and unreachable GitHub API responses return undefined and report releases_page fallback', async () => {
  const cases: Array<{
    name: string
    fetchImpl: typeof globalThis.fetch
    expectedReason: string
    expectedStatus?: number
  }> = [
    {
      name: '403 primary rate limit',
      fetchImpl: async () =>
        new Response('{"message":"API rate limit exceeded"}', {
          status: 403,
          headers: { 'x-ratelimit-remaining': '0' },
        }),
      expectedReason: 'rate_limited',
      expectedStatus: 403,
    },
    {
      name: '429 secondary rate limit',
      fetchImpl: async () =>
        new Response('{"message":"You have exceeded a secondary rate limit"}', {
          status: 429,
          headers: { 'retry-after': '60' },
        }),
      expectedReason: 'rate_limited',
      expectedStatus: 429,
    },
    {
      name: '503 upstream error',
      fetchImpl: async () => new Response('Service Unavailable', { status: 503 }),
      expectedReason: 'http_error',
      expectedStatus: 503,
    },
    {
      name: 'network error',
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch')
      },
      expectedReason: 'network_error',
    },
    {
      name: '200 invalid payload',
      fetchImpl: async () => new Response('[]', { status: 200 }),
      expectedReason: 'invalid_payload',
      expectedStatus: 200,
    },
    {
      name: '200 non-JSON body',
      fetchImpl: async () => new Response('<html>captive portal</html>', { status: 200 }),
      expectedReason: 'invalid_payload',
      expectedStatus: 200,
    },
  ]

  for (const testCase of cases) {
    await withMockBrowser(
      { storage: createMemoryStorage(), fetchImpl: testCase.fetchImpl },
      async ({ events }) => {
        const release = await fetchLatestRelease(new AbortController().signal)
        assert.equal(release, undefined, testCase.name)
        const expectedParams: Record<string, unknown> = {
          reason: testCase.expectedReason,
          fallback: 'releases_page',
        }
        if (testCase.expectedStatus !== undefined)
          expectedParams.http_status = testCase.expectedStatus
        assert.deepEqual(events, [['studio_release_fetch_fallback', expectedParams]], testCase.name)
      },
    )
  }
})

test('timeout aborts hanging fetch without AbortSignal.timeout and reports timeout fallback', async () => {
  let fetchAborted = false
  await withMockBrowser(
    {
      storage: createMemoryStorage(),
      hideAbortSignalHelpers: true,
      fetchImpl: (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            fetchAborted = true
            reject(new DOMException('Aborted', 'AbortError'))
          })
        }),
    },
    async ({ events }) => {
      const release = await fetchLatestRelease(new AbortController().signal, { timeoutMs: 20 })
      assert.equal(fetchAborted, true)
      assert.equal(release, undefined)
      assert.deepEqual(events, [
        [
          'studio_release_fetch_fallback',
          {
            reason: 'timeout',
            fallback: 'releases_page',
          },
        ],
      ])
    },
  )
})

test('recent stale cache within max stale age serves cached release on rate limit while expired or corrupted cache falls back to releases page', async () => {
  const now = 1_700_000_000_000
  const recentStaleAt = now - RELEASE_CACHE_TTL_MS - 60_000
  const tooOldAt = now - RELEASE_STALE_MAX_AGE_MS - 60_000

  // Recent cached release (within 1h stale cap) is reused when API is rate-limited.
  await withMockBrowser(
    {
      storage: createMemoryStorage({
        [RELEASE_CACHE_KEY]: JSON.stringify({ version: '1.0.0-rc.31', fetchedAt: recentStaleAt }),
      }),
      fetchImpl: async () =>
        new Response('rate limited', { status: 403, headers: { 'x-ratelimit-remaining': '0' } }),
    },
    async ({ events }) => {
      const release = await fetchLatestRelease(new AbortController().signal, { now: () => now })
      assert.equal(release?.version, '1.0.0-rc.31')
      assert.deepEqual(events, [
        [
          'studio_release_fetch_fallback',
          {
            reason: 'rate_limited',
            fallback: 'cache',
            http_status: 403,
            version: '1.0.0-rc.31',
          },
        ],
      ])
    },
  )

  // Stale cache older than max stale age is NOT served; falls back to GitHub Releases page.
  await withMockBrowser(
    {
      storage: createMemoryStorage({
        [RELEASE_CACHE_KEY]: JSON.stringify({ version: '1.0.0-rc.20', fetchedAt: tooOldAt }),
      }),
      fetchImpl: async () =>
        new Response('rate limited', { status: 403, headers: { 'x-ratelimit-remaining': '0' } }),
    },
    async ({ events }) => {
      const release = await fetchLatestRelease(new AbortController().signal, { now: () => now })
      assert.equal(release, undefined)
      assert.deepEqual(events, [
        [
          'studio_release_fetch_fallback',
          {
            reason: 'rate_limited',
            fallback: 'releases_page',
            http_status: 403,
          },
        ],
      ])
    },
  )

  // Corrupted or tampered storage and restricted localStorage never throw.
  for (const storage of [
    createMemoryStorage({ [RELEASE_CACHE_KEY]: '{"version":"../evil","fetchedAt":123}' }),
    createMemoryStorage({ [RELEASE_CACHE_KEY]: 'not-json' }),
    'throw' as const,
  ]) {
    await withMockBrowser(
      {
        storage,
        fetchImpl: async () => {
          throw new Error('offline')
        },
      },
      async ({ events }) => {
        const release = await fetchLatestRelease(new AbortController().signal)
        assert.equal(release, undefined)
        assert.equal(events.length, 1)
        assert.equal(events[0]?.[0], 'studio_release_fetch_fallback')
      },
    )
  }
})

test('caller-initiated abort cancels fetch cleanly without fallback or failure telemetry', async () => {
  let fetchCalls = 0
  let fetchAborted = false
  await withMockBrowser(
    {
      storage: createMemoryStorage(),
      fetchImpl: (_input, init) => {
        fetchCalls++
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            fetchAborted = true
            reject(new DOMException('Aborted', 'AbortError'))
          })
        })
      },
    },
    async ({ events }) => {
      const alreadyAborted = new AbortController()
      alreadyAborted.abort()
      assert.equal(await fetchLatestRelease(alreadyAborted.signal), undefined)
      assert.equal(fetchCalls, 0)

      const controller = new AbortController()
      const pending = fetchLatestRelease(controller.signal, { timeoutMs: 5_000 })
      controller.abort()
      assert.equal(await pending, undefined)
      assert.equal(fetchAborted, true)
      assert.deepEqual(events, [])
    },
  )
})

test('cooldown suppresses repeat fetches and duplicate fallback telemetry after rate limit or timeout', async () => {
  let now = 1_700_000_000_000
  let fetchCount = 0
  const resetEpochSec = Math.floor((now + 10 * 60 * 1000) / 1000)

  // 403 with X-RateLimit-Reset sets cooldown clamped to [60s, 30m].
  await withMockBrowser(
    {
      storage: createMemoryStorage(),
      fetchImpl: async () => {
        fetchCount++
        if (fetchCount === 1) {
          return new Response('rate limited', {
            status: 403,
            headers: {
              'x-ratelimit-remaining': '0',
              'x-ratelimit-reset': String(resetEpochSec),
            },
          })
        }
        return new Response(JSON.stringify(githubReleasePayload('1.0.0-rc.33')), { status: 200 })
      },
    },
    async ({ events }) => {
      const first = await fetchLatestRelease(new AbortController().signal, { now: () => now })
      assert.equal(first, undefined)
      assert.equal(fetchCount, 1)
      assert.equal(events.length, 1)

      // During cooldown: getCachedReleaseState reports cooldown and fetchLatestRelease skips HTTP.
      now += 2 * 60 * 1000
      assert.deepEqual(getCachedReleaseState(now), { status: 'cooldown', release: undefined })
      const second = await fetchLatestRelease(new AbortController().signal, { now: () => now })
      assert.equal(second, undefined)
      assert.equal(fetchCount, 1)
      assert.equal(events.length, 1)

      // Cooldown persists across simulated reload via localStorage.
      clearReleaseCache({ memoryOnly: true })
      assert.deepEqual(getCachedReleaseState(now), { status: 'cooldown', release: undefined })
      const third = await fetchLatestRelease(new AbortController().signal, { now: () => now })
      assert.equal(third, undefined)
      assert.equal(fetchCount, 1)

      // Clock jumped backwards past MAX_COOLDOWN_MS: clock-skew guard invalidates cooldown.
      const skewedNow = now - RELEASE_COOLDOWN_MAX_MS - 60_000
      assert.deepEqual(getCachedReleaseState(skewedNow), { status: 'miss' })

      // After reset passes: live fetch resumes and clears cooldown.
      now = resetEpochSec * 1000 + 1000
      assert.deepEqual(getCachedReleaseState(now), { status: 'miss' })
      const recovered = await fetchLatestRelease(new AbortController().signal, { now: () => now })
      assert.equal(recovered?.version, '1.0.0-rc.33')
      assert.equal(fetchCount, 2)
      assert.equal(events.length, 1)
    },
  )

  // Retry-After exceeding MAX_COOLDOWN_MS is clamped to 30m; non-rate-limit uses 60s backoff.
  now = 1_700_000_000_000
  fetchCount = 0
  await withMockBrowser(
    {
      storage: createMemoryStorage(),
      fetchImpl: async () => {
        fetchCount++
        if (fetchCount === 1) {
          return new Response('rate limited', {
            status: 429,
            headers: { 'retry-after': '7200' },
          })
        }
        if (fetchCount === 2) {
          throw new TypeError('offline')
        }
        return new Response(JSON.stringify(githubReleasePayload('1.0.0-rc.34')), { status: 200 })
      },
    },
    async ({ events }) => {
      await fetchLatestRelease(new AbortController().signal, { now: () => now })
      assert.equal(fetchCount, 1)

      // Clamped at 30m (not 2h): active at 29m, expired at 30m + 1ms.
      assert.deepEqual(getCachedReleaseState(now + RELEASE_COOLDOWN_MAX_MS - 1_000), {
        status: 'cooldown',
        release: undefined,
      })
      now += RELEASE_COOLDOWN_MAX_MS + 1
      assert.deepEqual(getCachedReleaseState(now), { status: 'miss' })

      // Network error applies short 60s backoff.
      await fetchLatestRelease(new AbortController().signal, { now: () => now })
      assert.equal(fetchCount, 2)
      assert.equal(events.length, 2)
      assert.deepEqual(getCachedReleaseState(now + RELEASE_COOLDOWN_MIN_MS - 1_000), {
        status: 'cooldown',
        release: undefined,
      })

      now += RELEASE_COOLDOWN_MIN_MS + 1
      const recovered = await fetchLatestRelease(new AbortController().signal, { now: () => now })
      assert.equal(recovered?.version, '1.0.0-rc.34')
      assert.equal(fetchCount, 3)
    },
  )
})
