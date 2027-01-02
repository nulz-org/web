import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import {
  buildGtagHeadTags,
  DEFAULT_GA_MEASUREMENT_ID,
  isAnalyticsHost,
  normalizeMeasurementId,
  resolveMeasurementId,
  trackEvent,
} from '../src/analytics'
import Home from '../src/pages/Home'
import Timeline from '../src/pages/Timeline'
import { home, organization, projects, resolveProject, site } from '../src/projects'
import {
  absoluteUrl,
  homeSeo,
  notFoundSeo,
  projectSeo,
  serializeJsonLd,
  siteOrigin,
  timelineSeo,
} from '../src/projects/seo'
import { timelineData } from '../src/timeline/data'
import { STATIONS } from '../src/timeline/engine'
import { drawStationSchematic } from '../src/timeline/schematics'
import { PixelSurface } from '../src/timeline/surface'
import { repository } from '../src/projects/studio/product'
import { downloadOptions, parseRelease } from '../src/projects/studio/releases'
import { edits, flashSize, flashState, phases } from '../src/projects/studio/flash'
import {
  cell,
  cols,
  correlate,
  interpolate,
  last,
  loads,
  log,
  sample,
  speeds,
  stock,
  wrap,
} from '../src/projects/studio/replay'

function assertLinkTargets(html: string) {
  for (const [tag, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>/g)) {
    const isExternal = href.startsWith('http://') || href.startsWith('https://')
    const isDownload = /\.(zip|exe)$/i.test(href)
    if (isExternal && !isDownload) {
      assert.match(tag, /target="_blank"/, href)
      assert.match(tag, /rel="noopener noreferrer"/, href)
    } else {
      assert.doesNotMatch(tag, /target="_blank"/, href)
    }
  }
}

test('the root renders the project router and slugs are unique', () => {
  assert.equal(home, '/')
  assert.ok(existsSync('public' + site.icon))
  assert.ok(existsSync('public' + site.logo))
  assert.deepEqual(
    projects.map(p => p.slug),
    ['studio', 'vq', 'kb', '08it'],
  )
  assert.equal(resolveProject('/missing/project/'), undefined)
  assert.equal(new Set(projects.map(p => p.slug)).size, projects.length)
  const html = renderToString(createElement(Home))
  assert.equal(html.match(/<h1[ >]/g)?.length, 1)
  assert.doesNotMatch(html, />Soon<|>Live</)
  assertLinkTargets(html)
  for (const project of projects) {
    assert.ok(html.includes(`href="/${project.slug}/"`), project.slug)
    assert.ok(html.includes(`src="${project.logo}"`), project.logo)
  }
  assert.ok(html.includes('href="/timeline/"'), 'home should link to /timeline/')
  assert.ok(html.includes('href="/donate/"'), 'home should link to /donate/')
})

test('timeline renders in SSR without browser globals and exposes expected modes', () => {
  const html = renderToString(createElement(Timeline))
  assert.equal(html.match(/<h1[ >]/g)?.length, 1)
  assert.ok(html.includes('href="/"'))
  assert.ok(html.includes('data-disp="therm"'), 'timeline should default to THERM mode')
  assert.doesNotMatch(html, /aria-label="Heatmap toggle"/, 'HEAT switch should be removed')
  assert.doesNotMatch(html, /aria-label="Back to nulz home"/, 'duplicate home hotspot removed')
  const thermIdx = html.indexOf('>THERM<')
  const cvbsIdx = html.indexOf('>CVBS<')
  const naIdx = html.indexOf('>NA-589<')
  assert.ok(
    thermIdx > 0 && cvbsIdx > thermIdx && naIdx > cvbsIdx,
    'DISP order: THERM, CVBS, NA-589',
  )
  assertLinkTargets(html)
  assert.doesNotMatch(html, /[\u0400-\u04ff]/, 'timeline page must be strictly English')
  assert.ok(timelineData.events.length >= 24)
  assert.ok(timelineData.totals.tokensTotal > 50_000_000_000)
  const meta = timelineSeo(site, organization)
  assert.equal(meta.canonical, absoluteUrl('/timeline/'))
})

test('timeline dataset satisfies date, commit, token, and link invariants', () => {
  const {
    start,
    end,
    days,
    tracks,
    events,
    links,
    dailyCommits,
    dailyTokM,
    cumTokM,
    cumOutM,
    dailyModel,
  } = timelineData
  const startMs = Date.parse(`${start}T00:00:00Z`)
  const endMs = Date.parse(`${end}T00:00:00Z`)
  assert.equal(Math.round((endMs - startMs) / 86_400_000) + 1, days)
  assert.equal(dailyTokM.length, days)
  assert.equal(cumTokM.length, days)
  assert.equal(cumOutM.length, days)
  assert.equal(dailyModel.length, days)

  let sumTracks = 0
  for (const tr of tracks) {
    const arr = dailyCommits[tr.id]
    assert.equal(arr.length, days, `dailyCommits.${tr.id} length`)
    const birthDay = Math.round((Date.parse(`${tr.birth}T00:00:00Z`) - startMs) / 86_400_000)
    for (let d = 0; d < birthDay; d++) {
      assert.equal(arr[d], 0, `${tr.id} must have 0 commits before birth (${tr.birth})`)
    }
    const trackSum = arr.reduce((a, b) => a + b, 0)
    assert.equal(trackSum, tr.total, `${tr.id} total must match dailyCommits sum`)
    sumTracks += trackSum
  }
  assert.equal(sumTracks, timelineData.totals.commits)

  const eventById = new Map<string, (typeof events)[number]>()
  let prevDayFloat = -1
  for (const ev of events) {
    assert.ok(!eventById.has(ev.id), `duplicate event id ${ev.id}`)
    eventById.set(ev.id, ev)
    assert.ok(ev.dayFloat > prevDayFloat, `events must be strictly monotonic (${ev.id})`)
    prevDayFloat = ev.dayFloat
  }
  const seenLinks = new Set<string>()
  const inDegree = new Map<string, number>()
  for (const [a, b] of links) {
    const srcEv = eventById.get(a)
    const dstEv = eventById.get(b)
    assert.ok(srcEv && dstEv, `invalid causal link ${a} -> ${b}`)
    assert.ok(srcEv.dayFloat < dstEv.dayFloat, `non-chronological link ${a} -> ${b}`)
    const edgeKey = `${a}->${b}`
    assert.ok(!seenLinks.has(edgeKey), `duplicate causal link ${edgeKey}`)
    seenLinks.add(edgeKey)
    inDegree.set(b, (inDegree.get(b) ?? 0) + 1)
  }
  for (const ev of events) {
    if (ev.id === 'e01') continue
    assert.ok((inDegree.get(ev.id) ?? 0) >= 1, `orphan milestone without incoming link: ${ev.id}`)
  }

  // Presentation order is newest-first while leftY and rightY stay strictly monotonic down the page
  assert.equal(STATIONS[0].key, 'intro')
  assert.equal(STATIONS[0].day, days - 1)
  assert.equal(STATIONS[0].viz, 'eco-topo')
  assert.equal(STATIONS[STATIONS.length - 1].key, 'finale')
  assert.equal(STATIONS[STATIONS.length - 1].day, 0)
  assert.equal(STATIONS[STATIONS.length - 1].viz, 'intro-boot')
  for (let i = 1; i < STATIONS.length; i++) {
    assert.ok(
      STATIONS[i].leftY > STATIONS[i - 1].leftY,
      `STATIONS[${i}].leftY must strictly increase`,
    )
    assert.ok(
      STATIONS[i].rightY > STATIONS[i - 1].rightY,
      `STATIONS[${i}].rightY must strictly increase`,
    )
    assert.ok(STATIONS[i].day <= STATIONS[i - 1].day, `STATIONS[${i}].day must run newest-first`)
  }
  assert.equal(STATIONS[1].event?.id, events[events.length - 1].id)
  assert.equal(STATIONS[STATIONS.length - 2].event?.id, events[0].id)
})

test('timeline schematics stay inside their frame across mobile and desktop sizes', () => {
  const sizes: readonly [number, number][] = [
    [238, 84],
    [249, 84],
    [258, 84],
    [260, 84],
    [262, 84],
    [276, 84],
    [278, 84],
    [288, 84],
    [298, 88],
  ]
  const padX = 16
  const padY = 8

  const seenViz = new Set<string>()
  for (const st of STATIONS) {
    assert.ok(!seenViz.has(st.viz), `duplicate station viz ${st.viz} on ${st.key}`)
    seenViz.add(st.viz)
  }

  for (const [w, h] of sizes) {
    const surfW = w + padX * 2 + 64
    const surfH = h + padY * 2 + 16
    const surf = new PixelSurface(surfW, surfH)

    for (const st of STATIONS) {
      const phases =
        st.viz === 'tcm-mpc555'
          ? [0.2, 1.5, 2.8, 4.1, 5.4]
          : st.viz === 'boot-recover'
            ? [0.35, 2.5, 4.4]
            : st.viz === 'patch-pack'
              ? [0.4, 1.8, 3.0, 4.4]
              : st.viz === 'rom-builder' || st.viz === 'studio-sdk'
                ? [0.2, 1.1, 2.4]
                : [0.35, 1.85]
      for (const tSec of phases) {
        surf.clear()
        const rects: Array<{ x: number; y: number; w: number; h: number }> = []
        const texts: Array<{ x: number; y: number; w: number; str: string }> = []
        const origStrokeRect = surf.strokeRect.bind(surf)
        const origText = surf.text.bind(surf)
        surf.strokeRect = (x, y, rw, rh, v) => {
          rects.push({ x: x | 0, y: y | 0, w: rw | 0, h: rh | 0 })
          origStrokeRect(x, y, rw, rh, v)
        }
        surf.text = (x, y, str, v, clearBg) => {
          texts.push({ x: x | 0, y: y | 0, w: surf.textWidth(str), str })
          return origText(x, y, str, v, clearBg)
        }
        try {
          drawStationSchematic(surf, padX, padY, w, h, st, tSec, 1)
        } finally {
          surf.strokeRect = origStrokeRect
          surf.text = origText
        }

        for (const t of texts) {
          for (const r of rects) {
            if (r.h < 10) continue
            const startsInsideX = t.x > r.x && t.x < r.x + r.w - 1
            const startsInsideY = t.y > r.y && t.y < r.y + r.h - 1
            if (startsInsideX && startsInsideY) {
              assert.ok(
                t.x + t.w < r.x + r.w,
                `${st.key} (${st.viz}) text "${t.str}" crosses right border of strokeRect at ${w}x${h} t=${tSec}`,
              )
              assert.ok(
                t.y + 6 < r.y + r.h - 1,
                `${st.key} (${st.viz}) text "${t.str}" crosses bottom border of strokeRect at ${w}x${h} t=${tSec}`,
              )
            }
          }
        }

        for (let y = 0; y < surfH; y++) {
          for (let x = 0; x < surfW; x++) {
            const i = y * surfW + x
            if (surf.L[i] === 0 && surf.H[i] === 0) continue
            assert.ok(
              x >= padX && x < padX + w && y >= padY && y < padY + h,
              `${st.key} (${st.viz}) wrote outside frame at w=${w} t=${tSec}: (${x - padX}, ${y - padY})`,
            )
          }
        }
      }

      if (w === 238 && (st.key === 'intro' || st.key === 'finale')) {
        let maxGap = 0
        let run = 0
        for (let x = padX + 6; x < padX + w - 6; x++) {
          let lit = false
          for (let y = padY + 4; y <= padY + 10; y++) {
            if (surf.L[y * surfW + x] > 0) {
              lit = true
              break
            }
          }
          if (lit) {
            maxGap = Math.max(maxGap, run)
            run = 0
          } else {
            run++
          }
        }
        assert.ok(maxGap >= 8, `${st.key} header gap at w=${w} is too tight (${maxGap}px)`)
      }
    }
  }
})

for (const project of projects) {
  test(`${project.slug} renders without browser globals and has valid internal links`, async () => {
    assert.match(project.slug, /^[a-z0-9-]+$/)
    assert.equal(resolveProject('/' + project.slug), project)
    assert.equal(resolveProject(`/${project.slug}/`), project)
    assert.ok(existsSync('public' + project.icon))
    assert.ok(existsSync('public' + project.logo))
    const { default: Page } = await project.load()
    const html = renderToString(createElement(Page))
    assert.equal(html.match(/<h1[ >]/g)?.length, 1)
    assert.ok(html.includes('href="/"'))
    assert.ok(html.includes(project.repository), project.repository)
    assert.doesNotMatch(html, /Coming soon|placeholder/i)
    assertLinkTargets(html)
    for (const target of projects) {
      assert.ok(html.includes(`href="/${target.slug}/"`), target.slug)
    }
    const ids = Array.from(html.matchAll(/ id="([^"]+)"/g), match => match[1])
    assert.equal(new Set(ids).size, ids.length)
    for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) {
      assert.ok(ids.includes(target), target)
    }
  })
}

test('download options prioritize desktop platforms and leave Linux unavailable', () => {
  const downloads = ['macOS', 'Windows'].map(platform => ({
    platform,
    arch: '',
    url: 'https://example.com',
  }))
  const order = (ua: string) => downloadOptions(downloads, ua).map(option => option.platform)
  assert.deepEqual(order('Windows NT 10.0'), ['Windows', 'macOS', 'Linux'])
  assert.deepEqual(order('X11; Linux x86_64'), ['Linux', 'macOS', 'Windows'])
  for (const ua of ['Macintosh', 'Linux; Android 14', 'unknown']) {
    assert.deepEqual(order(ua), ['macOS', 'Windows', 'Linux'])
  }
  assert.deepEqual(downloadOptions(downloads, 'Linux')[0], { platform: 'Linux' })
})

test('parseRelease selects the latest non-draft release with both desktop installers', () => {
  const prefix = `${repository}/releases/download/`
  const parsed = parseRelease([
    {
      draft: true,
      tag_name: 'v1.0.0-rc.7',
      assets: [
        {
          name: 'nulz-v1.0.0-rc.7-macos-arm64.zip',
          browser_download_url: `${prefix}v1.0.0-rc.7/nulz-v1.0.0-rc.7-macos-arm64.zip`,
        },
        {
          name: 'nulz-v1.0.0-rc.7-windows-x64-setup.exe',
          browser_download_url: `${prefix}v1.0.0-rc.7/nulz-v1.0.0-rc.7-windows-x64-setup.exe`,
        },
      ],
    },
    {
      draft: false,
      tag_name: 'v1.0.0-rc.6',
      assets: [
        {
          name: 'nulz-v1.0.0-rc.6-macos-arm64.zip',
          browser_download_url: `${prefix}v1.0.0-rc.6/nulz-v1.0.0-rc.6-macos-arm64.zip`,
        },
      ],
    },
    {
      draft: false,
      tag_name: 'v1.0.0-rc.5',
      assets: [
        {
          name: 'nulz-v1.0.0-rc.5-macos-arm64.zip',
          browser_download_url: `${prefix}v1.0.0-rc.5/nulz-v1.0.0-rc.5-macos-arm64.zip`,
        },
        {
          name: 'nulz-v1.0.0-rc.5-windows-x64-setup.exe',
          browser_download_url: `${prefix}v1.0.0-rc.5/nulz-v1.0.0-rc.5-windows-x64-setup.exe`,
        },
      ],
    },
  ])
  assert.equal(parsed?.version, '1.0.0-rc.5')
  assert.deepEqual(
    parsed?.downloads.map(d => d.platform),
    ['macOS', 'Windows'],
  )
  assert.equal(
    parseRelease([
      {
        draft: false,
        tag_name: 'v9.9.9',
        assets: [
          {
            name: 'nulz-v9.9.9-macos-arm64.zip',
            browser_download_url: 'https://evil.example/a.zip',
          },
          {
            name: 'nulz-v9.9.9-windows-x64-setup.exe',
            browser_download_url: 'https://evil.example/a.exe',
          },
        ],
      },
    ]),
    undefined,
  )
})

test('release selection skips malformed assets and never relabels a different build', () => {
  const asset = (suffix: string, tag = 'v2') => {
    const name = `nulz-${tag}-${suffix}`
    return { name, browser_download_url: `${repository}/releases/download/${tag}/${name}` }
  }
  const win = asset('windows-x64-setup.exe')
  const mac = asset('macos-arm64.zip')
  const assets = [null, asset('macos-x64.zip'), asset('windows-arm64-setup.exe'), mac, win]
  const release = parseRelease([{ tag_name: 'v2', assets }])
  assert.deepEqual(
    release?.downloads.map(d => d.url),
    [mac.browser_download_url, win.browser_download_url],
  )
  const mismatch = {
    ...win,
    browser_download_url: asset('windows-x64-setup.exe', 'v1').browser_download_url,
  }
  assert.equal(parseRelease([{ tag_name: 'v2', assets: [mac, mismatch] }]), undefined)
})

test('the highlighted map cell follows both channels across the whole recording', () => {
  for (let i = 0; i <= last; i++) {
    const { rpm, load } = sample(i)
    const index = cell(i)
    const row = Math.floor(index / speeds.length)
    const col = index % speeds.length
    assert.ok(Math.abs(speeds[col] - rpm) <= 250)
    assert.ok(Math.abs(loads[row] - load) <= 5)
  }
  assert.equal(cell(0), cell(last))
  assert.ok(new Set(log.map(s => s.cell)).size > 20)
})

test('a live window spanning the loop boundary counts each sample once', () => {
  const cells = correlate(-150, 30)
  const frames = [...log.slice(-150), ...log.slice(0, 31)]
  assert.equal(
    cells.reduce((count, s) => count + s.hits, 0),
    frames.length,
  )
  cells.forEach((stats, index) => {
    const matches = frames.filter(s => s.cell === index)
    assert.equal(stats.hits, matches.length)
    if (matches.length === 0) {
      assert.equal(stats.mean, null)
      return
    }
    assert.equal(log[stats.first], matches[0])
    assert.equal(stats.min, Math.min(...matches.map(s => s.lambda)))
    assert.equal(stats.max, Math.max(...matches.map(s => s.lambda)))
    assert.equal(stats.mean, matches.reduce((a, s) => a + s.lambda, 0) / matches.length)
  })
})

test('replay wraps the trace and keeps the reduced playback rate', async () => {
  const { playbackRate } = await import('../src/projects/studio/sessionContext')
  assert.equal(playbackRate, 0.75)
  assert.equal(wrap(last + 1), 0)
  assert.equal(wrap(last + 4), 3)
  assert.equal(wrap(-1), last)
})

test('the surface and the editor share values and interpolate between breakpoints', () => {
  stock.forEach((value, i) =>
    assert.equal(interpolate(stock, i % cols, Math.floor(i / cols)), value),
  )
  const edited = stock.with(0, stock[0] + 4)
  assert.equal(interpolate(edited, 0.5, 0.5), interpolate(stock, 0.5, 0.5) + 1)
  assert.equal(interpolate(edited, 1, 1), stock[cols + 1])
})

test('the throttle filter includes the threshold and returns only matching samples', () => {
  for (const threshold of [0, 60, 80, 100]) {
    const stats = correlate(0, last, threshold)
    const expected = log.filter(s => s.throttle >= threshold)
    assert.equal(
      stats.reduce((sum, s) => sum + s.hits, 0),
      expected.length,
    )
    for (const [index, s] of stats.entries()) {
      assert.equal(
        s.first,
        log.findIndex(e => e.cell === index && e.throttle >= threshold),
      )
    }
  }
})

test('Studio shows the workbench before the feature demos and keeps playback in the app', async () => {
  const { default: Studio } = await import('../src/projects/studio/Studio')
  const html = renderToString(createElement(Studio))
  const order = [
    'workspace',
    'flashing',
    'live',
    'rom-builder',
    'layouts',
    'assistant',
    'adapters',
    'overview',
    'start',
  ]
  const offsets = order.map(id => html.indexOf('id="' + id + '"'))
  assert.ok(offsets.every((position, i) => position > (offsets[i - 1] ?? -1)))
  assert.doesNotMatch(html.slice(0, offsets[0]), /data-part="playback"|class="stream"/)
  assert.match(html.slice(offsets[0], offsets[1]), /data-part="playback"/)
})

test('the simulated flash backs up after confirmation and verifies after all writes', () => {
  assert.equal(new Set(edits).size, edits.length)
  assert.ok(edits.every(i => i >= 0 && i < flashSize))
  assert.deepEqual(
    phases.map(([, label]) => label),
    [
      'Identify ECU',
      'Preflight',
      'Confirmation',
      'Read ROM',
      'Write ROM',
      'Verify ECU',
      'Verified',
    ],
  )
  let previous = flashState(0)
  for (let tick = 0; tick <= phases[6][0]; tick++) {
    const state = flashState(tick)
    assert.ok(state.progress >= 0 && state.progress <= 1)
    assert.ok(state.written >= previous.written && state.written <= edits.length)
    assert.ok(state.verified >= previous.verified && state.verified <= flashSize)
    if (state.stage < 4) assert.equal(state.written, 0)
    if (state.stage < 5) assert.equal(state.verified, 0)
    if (state.stage >= 5) assert.equal(state.written, edits.length)
    previous = state
  }
  assert.equal(previous.verified, flashSize)
})

test('the assistant can trace the throttle lift to the visited map cells', () => {
  const start = log.findIndex(s => s.time === 6.5)
  const end = log.findIndex(s => s.time === 6.8)
  const visited = correlate(start, end).filter(s => s.hits > 0)
  assert.equal(visited.length, 8)
  assert.equal(
    visited.reduce((sum, s) => sum + s.hits, 0),
    10,
  )
  assert.ok(log[start].throttle > log[end].throttle && log[start].load > log[end].load)
})

test('all adapter types are selectable and their models are visible', async () => {
  const { Adapters } = await import('../src/projects/studio/Overview')
  const html = renderToString(createElement(Adapters))
  for (const name of [
    'SM2',
    'CANable',
    'PCAN-USB',
    'Scanmatik',
    'OpenPort',
    'J2534',
    'Mongoose',
    'Kvaser',
    'SocketCAN',
    'SLCAN',
    'K-Line',
    'Innovate',
    'AEM',
    'GPS',
    'UDP',
  ]) {
    assert.ok(html.includes(name), name)
  }
  assert.doesNotMatch(html, /Windows|macOS|Linux/)
  assert.equal(html.match(/<button[^>]+aria-pressed="true"/g)?.length, 1)
  assert.equal(html.match(/<button[^>]+aria-pressed="false"/g)?.length, 6)
})

test('the spark advance display tracks the active cells and changes only after RAM sync', async () => {
  const { timingMap, revision, run, region, syncTick } =
    await import('../src/projects/studio/timing')
  assert.equal(region.length, 6)
  timingMap.forEach((v, i) => assert.equal(revision[i], v + (region.includes(i) ? 2 : 0)))
  run.forEach(({ x, y, angle }, t) => {
    const original = interpolate(timingMap, x, y)
    assert.ok(Math.abs(angle - original - (t >= syncTick ? 2 : 0)) < 1e-9)
  })
})

test('the hero download button has no version and the CAN demo starts inactive', async () => {
  const { default: Studio } = await import('../src/projects/studio/Studio')
  const html = renderToString(createElement(Studio))
  const hero = html.slice(html.indexOf('data-section="hero"'), html.indexOf('id="workspace"'))
  const summary = hero.slice(hero.indexOf('<summary>'), hero.indexOf('</summary>'))
  assert.match(summary, /Download Studio/)
  assert.doesNotMatch(summary, /<span>/)
  assert.ok(hero.includes(`${repository}/releases`))
  assert.doesNotMatch(hero, /Loading downloads/)
  assert.doesNotMatch(hero, /SHA256SUMS|>Demo<|class="release"/)
  assert.match(html, /Send a CAN frame/)
  assert.doesNotMatch(html, /data-on="true"|macOS &amp; Windows|<animateMotion/)
  assert.ok(html.includes('45+ local MCP tools'))
  assert.ok(html.includes('45+ MCP tools'))
  assert.ok(html.includes('Custom ROM Builder'))
  assert.ok(html.includes('Service functions'))
  assert.ok(html.includes('Dynamic watch'))
  assert.ok(html.includes('Plugin API v1'))
  assert.ok(html.includes('Save As'))
  assert.ok(html.includes('<span>Help</span>'))
  assert.ok(html.includes('Features &amp; Budget'))
  assert.ok(html.includes('Flash Budget'))
  assert.ok(html.includes('RAM Budget'))
  assert.ok(html.includes('Build Custom ROM'))
  assert.doesNotMatch(
    html,
    /41 local MCP tools|41 MCP tools|47 local MCP tools|47 MCP tools|Plugin API v1\.0|Frame stepping|Freeze Frame|PEAK TRC|Timeline scrub|Clip export|Full Write|Full Flash write/,
  )
  const {
    canReachRomBuilderOutput,
    computeRomBuilderBudget,
    defaultRomBuilderSelection,
    resolveRomBuilderStep,
  } = await import('../src/projects/studio/romBuilderData')
  const baseBudget = computeRomBuilderBudget(new Set(defaultRomBuilderSelection))
  assert.equal(baseBudget.selectedCount, 4)
  assert.equal(baseBudget.activeFlashWindowCount, 1)
  assert.equal(baseBudget.hasDynamicPool, true)
  const withFlex = computeRomBuilderBudget(new Set([...defaultRomBuilderSelection, 'flex-fuel']))
  assert.equal(withFlex.selectedCount, 5)
  assert.equal(withFlex.activeFlashWindowCount, 2)
  assert.equal(withFlex.hasDynamicPool, true)
  assert.ok(withFlex.flashUsedBytes > baseBudget.flashUsedBytes)
  const onlyFlex = computeRomBuilderBudget(new Set(['flex-fuel']))
  assert.equal(onlyFlex.selectedCount, 1)
  assert.equal(onlyFlex.activeFlashWindowCount, 1)
  assert.equal(onlyFlex.hasDynamicPool, false)
  const emptyBudget = computeRomBuilderBudget(new Set())
  assert.equal(emptyBudget.selectedCount, 0)
  assert.equal(emptyBudget.activeFlashWindowCount, 0)
  assert.equal(emptyBudget.hasDynamicPool, false)
  assert.equal(canReachRomBuilderOutput(0), false)
  assert.equal(canReachRomBuilderOutput(1), true)
  assert.equal(resolveRomBuilderStep(2, 0), 1)
  assert.equal(resolveRomBuilderStep(2, 1), 2)
  assert.equal(resolveRomBuilderStep(0, 0), 0)
  assert.ok(html.includes('aria-label="Custom ROM Builder steps"'))
  assert.ok(html.includes('aria-current="step"'))
  assert.doesNotMatch(html, /role="tablist"|role="tab"|FlashWriteConstraints/)
  const studioProject = projects.find(p => p.slug === 'studio')!
  const studioMeta = projectSeo(studioProject, organization)
  const software = (studioMeta.jsonLd?.['@graph'] as Array<Record<string, unknown>>)?.find(
    node => node['@type'] === 'SoftwareApplication',
  )
  const featureList = (software?.featureList ?? []) as string[]
  assert.ok(featureList.some(item => item.includes('45+ local MCP tools')))
  assert.ok(featureList.some(item => item.includes('Custom ROM Builder')))
  assert.ok(featureList.some(item => item.includes('service functions')))
  assert.ok(featureList.some(item => item.includes('Plugin API v1 ')))
})

test('flashing and live tuning share the controller and the timing gauge belongs to Studio', async () => {
  const { Flash, LiveTune } = await import('../src/projects/studio/ECU')
  const flash = renderToString(createElement(Flash))
  const live = renderToString(createElement(LiveTune))
  for (const html of [flash, live]) {
    assert.equal(html.match(/data-part="controller-face"/g)?.length, 1)
    assert.match(html, /Engine ECU/)
  }
  assert.ok(flash.indexOf('data-part="controller-face"') > flash.indexOf('data-part="link-bus"'))
  const [controller, dashboard] = live.split('data-part="link-bus"')
  assert.match(dashboard, /Spark advance/)
  assert.match(dashboard, /Ignition timing/)
  assert.match(controller, /data-part="ram-cells"/)
  assert.doesNotMatch(controller, /Spark advance/)
})

test('SEO assets, manifest, CNAME, and structured data definitions are complete', () => {
  for (const file of [
    'public/CNAME',
    'public/favicon.ico',
    'public/site.webmanifest',
    'public/icons/icon-192.png',
    'public/icons/icon-512.png',
    `public${site.favicon32}`,
    `public${site.appleIcon}`,
    `public${site.ogImage}`,
  ]) {
    assert.ok(existsSync(file), file)
  }
  assert.equal(readFileSync('public/CNAME', 'utf8').trim(), new URL(siteOrigin).host)

  const homeMeta = homeSeo(site, projects, organization)
  assert.equal(homeMeta.canonical, `${siteOrigin}/`)
  const homeGraph = (homeMeta.jsonLd?.['@graph'] ?? []) as Array<Record<string, unknown>>
  assert.deepEqual(
    homeGraph.map(n => n['@type']),
    ['Organization', 'WebSite', 'CollectionPage'],
  )

  for (const project of projects) {
    for (const file of [
      `public${project.favicon32}`,
      `public${project.appleIcon}`,
      `public${project.ogImage}`,
    ]) {
      assert.ok(existsSync(file), file)
    }
    const meta = projectSeo(project, organization)
    assert.equal(meta.canonical, absoluteUrl(`/${project.slug}/`))
    const graph = (meta.jsonLd?.['@graph'] ?? []) as Array<Record<string, unknown>>
    const expectedType = project.slug === 'studio' ? 'SoftwareApplication' : 'SoftwareSourceCode'
    assert.deepEqual(
      graph.map(n => n['@type']),
      ['Organization', expectedType, 'BreadcrumbList'],
    )
  }

  const missing = notFoundSeo(site)
  assert.equal(missing.canonical, undefined)
  assert.equal(missing.robots, 'noindex, follow')
  assert.doesNotMatch(serializeJsonLd({ x: '</script>' }), /<\/script>/)
})

test('prerendered output contains full SEO metadata, JSON-LD, sitemap, robots, and 404', () => {
  if (!existsSync('dist/index.html')) return
  const routes = [
    {
      file: 'dist/index.html',
      url: `${siteOrigin}/`,
      ogImage: absoluteUrl(site.ogImage),
      type: 'WebSite',
    },
    {
      file: 'dist/timeline/index.html',
      url: absoluteUrl('/timeline/'),
      ogImage: absoluteUrl(site.ogImage),
      type: 'WebPage',
    },
    {
      file: 'dist/donate/index.html',
      url: absoluteUrl('/donate/'),
      ogImage: absoluteUrl(site.ogImage),
      type: 'WebPage',
    },
    ...projects.map(project => ({
      file: `dist/${project.slug}/index.html`,
      url: absoluteUrl(`/${project.slug}/`),
      ogImage: absoluteUrl(project.ogImage),
      type: project.slug === 'studio' ? 'SoftwareApplication' : 'SoftwareSourceCode',
    })),
  ]

  for (const route of routes) {
    const html = readFileSync(route.file, 'utf8')
    assert.equal(html.match(/<title>/g)?.length, 1, route.file)
    assert.equal(html.match(/<meta name="description"/g)?.length, 1, route.file)
    assert.equal(html.match(/<link rel="canonical"/g)?.length, 1, route.file)
    assert.ok(html.includes(`<link rel="canonical" href="${route.url}"`), route.file)
    assert.ok(html.includes(`<meta property="og:url" content="${route.url}"`), route.file)
    assert.ok(html.includes(`<meta property="og:image" content="${route.ogImage}"`), route.file)
    assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image"'), route.file)
    assert.ok(html.includes('<link rel="manifest" href="/site.webmanifest"'), route.file)
    assert.ok(html.includes('<link rel="apple-touch-icon"'), route.file)
    const ldMatch = html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)
    assert.ok(ldMatch, route.file)
    const ld = JSON.parse(ldMatch[1]) as {
      '@context': string
      '@graph': Array<{ '@type': string }>
    }
    assert.equal(ld['@context'], 'https://schema.org')
    assert.ok(
      ld['@graph'].some(node => node['@type'] === route.type),
      route.file,
    )
  }

  const notFoundHtml = readFileSync('dist/404.html', 'utf8')
  assert.ok(notFoundHtml.includes('<meta name="robots" content="noindex, follow"'))
  assert.doesNotMatch(notFoundHtml, /<link rel="canonical"/)
  assert.ok(notFoundHtml.includes('Page not found'))

  const sitemap = readFileSync('dist/sitemap.xml', 'utf8')
  for (const route of routes) assert.ok(sitemap.includes(`<loc>${route.url}</loc>`), route.url)
  assert.doesNotMatch(sitemap, /404/)

  const robots = readFileSync('dist/robots.txt', 'utf8')
  assert.ok(robots.includes(`Sitemap: ${siteOrigin}/sitemap.xml`))

  const homeHtml = readFileSync('dist/index.html', 'utf8')
  const studioHtml = readFileSync('dist/studio/index.html', 'utf8')
  const timelineHtml = readFileSync('dist/timeline/index.html', 'utf8')
  const supportHtml = readFileSync('dist/donate/index.html', 'utf8')
  const cssLinks = (html: string) =>
    Array.from(html.matchAll(/<link[^>]+rel="stylesheet"[^>]*href="([^"]+)"/g), m => m[1])
  const homeCss = cssLinks(homeHtml)
  const studioCss = cssLinks(studioHtml)
  const timelineCss = cssLinks(timelineHtml)
  const supportCss = cssLinks(supportHtml)
  assert.ok(homeCss.length >= 1)
  assert.ok(studioCss.length > homeCss.length, 'studio should load its own split stylesheet')
  assert.ok(timelineCss.length > homeCss.length, 'timeline should load its own split stylesheet')
  assert.ok(supportCss.length > homeCss.length, 'support should load its own split stylesheet')
  assert.ok(
    supportCss[0]?.includes('/assets/index-'),
    'base stylesheet must precede support stylesheet in prerendered HTML',
  )
  assert.ok(
    timelineCss[0]?.includes('/assets/index-'),
    'base stylesheet must precede page stylesheet in prerendered HTML',
  )
  assert.ok(
    studioCss[0]?.includes('/assets/index-'),
    'base stylesheet must precede studio stylesheet in prerendered HTML',
  )
  assert.ok(
    !homeCss.some(href => href.toLowerCase().includes('studio')),
    'home should not load studio CSS',
  )
  assert.ok(
    !homeCss.some(href => href.toLowerCase().includes('timeline')),
    'home should not load timeline CSS',
  )
  assert.ok(
    !homeCss.some(href => href.toLowerCase().includes('support')),
    'home should not load support CSS',
  )
  const studioCssContent = studioCss.map(href => readFileSync(`dist${href}`, 'utf8')).join('\n')
  const heroClass = studioHtml.match(/<section class="([^"]+)" data-section="hero"/)?.[1]
  assert.ok(heroClass, 'hero class should exist in prerendered HTML')
  assert.ok(
    studioCssContent.includes(`.${heroClass}`),
    'SSR CSS module hash must match bundled CSS',
  )
  assert.doesNotMatch(
    homeHtml,
    /<script[^>]+googletagmanager\.com/i,
    'GTM/GA4 must be gated dynamically rather than loaded via an unconditional script tag',
  )
  assert.doesNotMatch(
    timelineHtml,
    /<script[^>]+googletagmanager\.com/i,
    'timeline HTML must not emit an unconditional googletagmanager script tag',
  )
  assert.doesNotMatch(
    supportHtml,
    /<script[^>]+googletagmanager\.com/i,
    'support HTML must not emit an unconditional googletagmanager script tag',
  )
})

test('GTM/GA4 analytics validates IDs, gates execution to production HTTPS hosts, and fails safely without gtag', () => {
  assert.equal(isAnalyticsHost('nulz.org', 'https:'), true)
  assert.equal(isAnalyticsHost('WWW.NULZ.ORG', 'https:'), true)
  assert.equal(isAnalyticsHost('nulz.org', 'http:'), false)
  assert.equal(isAnalyticsHost('localhost', 'https:'), false)
  assert.equal(isAnalyticsHost('127.0.0.1', 'http:'), false)
  assert.equal(isAnalyticsHost('192.168.0.10', 'http:'), false)
  assert.equal(isAnalyticsHost('evil-nulz.org', 'https:'), false)
  assert.equal(isAnalyticsHost('nulz.org.evil.com', 'https:'), false)
  assert.equal(isAnalyticsHost('nulz-org.github.io', 'https:'), false)
  assert.equal(isAnalyticsHost('', 'file:'), false)

  assert.equal(normalizeMeasurementId(''), undefined)
  assert.equal(normalizeMeasurementId('G-BAD'), undefined)
  assert.equal(normalizeMeasurementId('UA-123456-1'), undefined)
  assert.equal(normalizeMeasurementId(' g-abc1234567 '), 'G-ABC1234567')
  assert.equal(normalizeMeasurementId(' gtm-psx52559 '), 'GTM-PSX52559')

  assert.equal(resolveMeasurementId(undefined), DEFAULT_GA_MEASUREMENT_ID)
  assert.equal(resolveMeasurementId(''), DEFAULT_GA_MEASUREMENT_ID)
  assert.equal(resolveMeasurementId('   '), DEFAULT_GA_MEASUREMENT_ID)
  assert.equal(resolveMeasurementId('G-ABC1234567'), 'G-ABC1234567')
  assert.equal(resolveMeasurementId('off'), undefined)
  assert.equal(resolveMeasurementId('FALSE'), undefined)
  assert.equal(resolveMeasurementId('0'), undefined)
  assert.equal(resolveMeasurementId('disabled'), undefined)

  assert.deepEqual(buildGtagHeadTags(''), [])

  const runHeadSnippet = (code: string, hostname: string, protocol: string) => {
    const inserted: Array<{ tag: string; async?: boolean; src?: string }> = []
    const win: Record<string, unknown> = {
      location: { hostname, protocol },
    }
    const anchor = {
      parentNode: {
        insertBefore(node: { tag: string; async?: boolean; src?: string }) {
          inserted.push(node)
        },
      },
    }
    const doc = {
      createElement(tag: string) {
        return { tag }
      },
      getElementsByTagName() {
        return [anchor]
      },
      head: {
        appendChild(node: { tag: string; async?: boolean; src?: string }) {
          inserted.push(node)
        },
      },
    }
    vm.runInNewContext(code, { window: win, document: doc })
    return { win, inserted }
  }

  const gaTags = buildGtagHeadTags('G-ABC1234567')
  assert.equal(gaTags.length, 1)
  const gaCode = gaTags[0]?.children ?? ''
  for (const [host, proto] of [
    ['127.0.0.1', 'http:'],
    ['localhost', 'http:'],
    ['192.168.0.10', 'http:'],
    ['nulz.org', 'http:'],
    ['nulz-org.github.io', 'https:'],
  ]) {
    const blocked = runHeadSnippet(gaCode, host, proto)
    assert.equal(blocked.inserted.length, 0, `${proto}//${host} must not load GA4`)
    assert.equal(blocked.win.dataLayer, undefined)
    assert.equal(blocked.win.gtag, undefined)
  }
  const gaProd = runHeadSnippet(gaCode, 'nulz.org', 'https:')
  assert.equal(gaProd.inserted.length, 1)
  assert.equal(gaProd.inserted[0]?.async, true)
  assert.equal(gaProd.inserted[0]?.src, 'https://www.googletagmanager.com/gtag/js?id=G-ABC1234567')
  assert.equal(typeof gaProd.win.gtag, 'function')
  assert.ok(Array.isArray(gaProd.win.dataLayer))

  const gtmTags = buildGtagHeadTags('GTM-PSX52559')
  assert.equal(gtmTags.length, 1)
  const gtmCode = gtmTags[0]?.children ?? ''
  for (const [host, proto] of [
    ['127.0.0.1', 'http:'],
    ['localhost', 'http:'],
    ['192.168.0.10', 'http:'],
    ['nulz.org', 'http:'],
  ]) {
    const blocked = runHeadSnippet(gtmCode, host, proto)
    assert.equal(blocked.inserted.length, 0, `${proto}//${host} must not load GTM`)
    assert.equal(blocked.win.dataLayer, undefined)
    assert.equal(blocked.win.gtag, undefined)
  }
  const gtmProd = runHeadSnippet(gtmCode, 'www.nulz.org', 'https:')
  assert.equal(gtmProd.inserted.length, 1)
  assert.equal(gtmProd.inserted[0]?.async, true)
  assert.equal(gtmProd.inserted[0]?.src, 'https://www.googletagmanager.com/gtm.js?id=GTM-PSX52559')
  assert.equal(typeof gtmProd.win.gtag, 'function')
  assert.ok(Array.isArray(gtmProd.win.dataLayer))
  assert.equal((gtmProd.win.dataLayer as Array<Record<string, unknown>>)[0]?.event, 'gtm.js')

  // Safe no-op in SSR / Node without window.gtag.
  assert.doesNotThrow(() =>
    trackEvent('studio_download', { platform: 'macOS', version: undefined }),
  )

  const blockedCalls: Array<unknown[]> = []
  const blockedLayer: Array<Record<string, unknown>> = []
  const prodCalls: Array<unknown[]> = []
  const previousWindow = (globalThis as Record<string, unknown>).window
  try {
    ;(globalThis as Record<string, unknown>).window = {
      location: { hostname: '127.0.0.1', protocol: 'http:' },
      gtag: (...args: unknown[]) => blockedCalls.push(args),
      dataLayer: blockedLayer,
    }
    trackEvent('studio_download', { platform: 'macOS' })
    assert.deepEqual(blockedCalls, [])
    assert.deepEqual(blockedLayer, [])

    ;(globalThis as Record<string, unknown>).window = {
      location: { hostname: 'nulz.org', protocol: 'https:' },
      gtag: (...args: unknown[]) => prodCalls.push(args),
    }
    trackEvent('studio_download', { platform: 'macOS', arch: 'arm64', version: undefined })
    trackEvent('studio_releases_click')
    assert.deepEqual(prodCalls, [
      ['event', 'studio_download', { platform: 'macOS', arch: 'arm64' }],
      ['event', 'studio_releases_click', undefined],
    ])
  } finally {
    if (previousWindow === undefined) delete (globalThis as Record<string, unknown>).window
    else (globalThis as Record<string, unknown>).window = previousWindow
  }
})
