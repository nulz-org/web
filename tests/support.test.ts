import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import Home from '../src/pages/Home'
import Support from '../src/pages/Support'
import { organization, projects, site } from '../src/projects'
import { absoluteUrl, supportSeo } from '../src/projects/seo'
import {
  cryptoAddresses,
  detectSupportRegion,
  orderedRails,
  parseSupportSource,
  supportPath,
  supportRails,
} from '../src/support/config'
import { encodeQr, qrSvgPath } from '../src/support/qr'

function assertLinkTargets(html: string) {
  for (const [tag, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>/g)) {
    const isExternal = href.startsWith('http://') || href.startsWith('https://')
    if (isExternal) {
      assert.match(tag, /target="_blank"/, href)
      assert.match(tag, /rel="noopener noreferrer"/, href)
    } else {
      assert.doesNotMatch(tag, /target="_blank"/, href)
    }
  }
}

function isValidTronAddress(address: string): boolean {
  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  let value = 0n
  for (const ch of address) {
    const idx = alphabet.indexOf(ch)
    if (idx < 0) return false
    value = value * 58n + BigInt(idx)
  }
  const raw = Buffer.alloc(25)
  for (let i = 24; i >= 0; i--) {
    raw[i] = Number(value & 0xffn)
    value >>= 8n
  }
  if (value !== 0n || raw[0] !== 0x41) return false
  const payload = raw.subarray(0, 21)
  const checksum = raw.subarray(21)
  const digest = createHash('sha256')
    .update(createHash('sha256').update(payload).digest())
    .digest()
    .subarray(0, 4)
  return checksum.equals(digest)
}

function isValidTonAddress(address: string): boolean {
  const bytes = Buffer.from(address, 'base64url')
  if (bytes.length !== 36 || bytes[0] !== 0x51) return false
  const body = bytes.subarray(0, 34)
  const expected = bytes.readUInt16BE(34)
  let crc = 0
  for (const byte of body) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    }
  }
  return crc === expected
}

function isValidBech32Mainnet(address: string): boolean {
  const charset = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'
  const sep = address.indexOf('1')
  if (sep < 1) return false
  const hrp = address.slice(0, sep)
  if (hrp !== 'bc') return false
  const data = Array.from(address.slice(sep + 1), ch => charset.indexOf(ch))
  if (data.some(v => v < 0) || data.length < 6) return false
  const values = [
    ...Array.from(hrp, ch => ch.charCodeAt(0) >> 5),
    0,
    ...Array.from(hrp, ch => ch.charCodeAt(0) & 31),
    ...data,
  ]
  const gen = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]
  let chk = 1
  for (const v of values) {
    const b = chk >> 25
    chk = ((chk & 0x1ffffff) << 5) ^ v
    for (let i = 0; i < 5; i++) {
      if ((b >> i) & 1) chk ^= gen[i]!
    }
  }
  return chk === 1
}

test('support page renders cleanly in SSR with strict English copy, vertical stack, and valid links', () => {
  const html = renderToString(createElement(Support))
  assert.equal(html.match(/<h1[ >]/g)?.length, 1)
  assert.ok(html.includes('Support the project'))
  assert.ok(html.includes('US / Worldwide'))
  assert.ok(html.includes('MIR / SBP'))
  assert.doesNotMatch(html, /Recommended|Payment rail/i, 'marketing badge and rail tabs removed')
  assert.doesNotMatch(html, /\$5|5,000 RUB|300 \/ 1,500/, 'no explicit amounts or limits in copy')
  assert.doesNotMatch(html, /Russian bank cards/i, 'redundant card wording removed')
  assert.doesNotMatch(
    html,
    /Personal support &amp; dialogue|open-source|AI compute/i,
    'unnatural or license-inaccurate copy removed',
  )
  assert.ok(html.includes('no sign-in required'))
  assert.ok(html.includes('href="/"'))
  assert.ok(html.includes(`href="${supportPath}"`))
  assert.doesNotMatch(html, /[\u0400-\u04ff]/, 'support page must remain strictly English')
  assertLinkTargets(html)

  // Neutral SSR default prioritizes global rail first and keeps both rails rendered.
  const globalIdx = html.indexOf('data-rail="global"')
  const ruIdx = html.indexOf('data-rail="ru"')
  assert.ok(globalIdx > 0 && ruIdx > globalIdx, 'SSR should render global rail before ru rail')
  assert.ok(html.includes('data-primary="true" data-rail="global"'))

  // All separated one-time and monthly URLs must be present.
  const lavaBtn = supportRails.global.buttons[0]!
  const cloudtipsBtn = supportRails.ru.buttons[0]!
  const boostyBtn = supportRails.ru.buttons[1]!
  assert.ok(html.includes(lavaBtn.url))
  assert.ok(html.includes(supportRails.global.monthly.url))
  assert.ok(html.includes(cloudtipsBtn.url))
  assert.ok(html.includes(boostyBtn.url))
  assert.ok(html.includes(supportRails.ru.monthly.url))

  for (const item of cryptoAddresses) {
    assert.ok(html.includes(item.address), `missing crypto address for ${item.id}`)
    if (item.walletUri) {
      assert.ok(html.includes(`href="${item.walletUri}"`), `missing wallet URI for ${item.id}`)
    }
  }

  const meta = supportSeo(site, organization)
  assert.equal(meta.canonical, absoluteUrl('/donate/'))
})

test('support links keep one-time donations distinct from monthly memberships', () => {
  const lavaBtn = supportRails.global.buttons[0]!
  const cloudtipsBtn = supportRails.ru.buttons[0]!
  const boostyBtn = supportRails.ru.buttons[1]!

  assert.equal(lavaBtn.url, 'https://app.lava.top/nulz?tabId=donate')
  assert.equal(supportRails.global.monthly.url, 'https://app.lava.top/nulz?tabId=subscriptions')
  assert.notEqual(lavaBtn.url, supportRails.global.monthly.url)

  assert.equal(cloudtipsBtn.url, 'https://pay.cloudtips.ru/p/fbca1836')
  assert.equal(boostyBtn.url, 'https://boosty.to/nulz/donate')
  assert.equal(supportRails.ru.monthly.url, 'https://boosty.to/nulz')
  assert.notEqual(boostyBtn.url, supportRails.ru.monthly.url)
})

test('crypto addresses pass checksum validation, place Tron last, and generate valid QR matrices', () => {
  assert.deepEqual(
    cryptoAddresses.map(item => item.id),
    ['evm', 'ton', 'btc', 'tron'],
  )
  const byId = Object.fromEntries(cryptoAddresses.map(item => [item.id, item]))
  assert.match(byId.evm!.address, /^0x[0-9a-fA-F]{40}$/)
  assert.equal(isValidTronAddress(byId.tron!.address), true, 'Tron Base58Check invalid')
  assert.equal(isValidTonAddress(byId.ton!.address), true, 'TON CRC16 invalid')
  assert.equal(isValidBech32Mainnet(byId.btc!.address), true, 'BTC Bech32 invalid')

  for (const item of cryptoAddresses) {
    const matrix = encodeQr(item.qrPayload)
    assert.ok(matrix.size >= 21 && (matrix.size - 17) % 4 === 0, `${item.id} invalid QR size`)
    assert.equal(matrix.modules.length, matrix.size)
    // Top-left finder core (3,3) and dark module (n-8, 8) must be set.
    assert.equal(matrix.modules[3]![3], true)
    assert.equal(matrix.modules[matrix.size - 8]![8], true)
    const svg = qrSvgPath(item.qrPayload)
    assert.equal(svg.size, matrix.size)
    assert.ok(svg.path.startsWith('M') && svg.path.length > 200)
  }
})

test('region detection prioritizes global for US/World/KZ and ru for RF/BY', () => {
  assert.equal(
    detectSupportRegion({ timeZone: 'America/New_York', languages: ['en-US'] }),
    'global',
  )
  assert.equal(detectSupportRegion({ timeZone: 'Europe/Berlin', languages: ['ru-RU'] }), 'global')
  assert.equal(detectSupportRegion({ timeZone: 'Asia/Tokyo', languages: ['ja'] }), 'global')

  for (const tz of ['Asia/Almaty', 'Asia/Aqtobe', 'Asia/Atyrau', 'Asia/Oral', 'Asia/Qyzylorda']) {
    assert.equal(detectSupportRegion({ timeZone: tz, languages: ['ru-KZ', 'ru'] }), 'global', tz)
    assert.equal(detectSupportRegion({ timeZone: tz, languages: ['ru-RU'] }), 'global', tz)
  }

  for (const tz of ['Europe/Moscow', 'Asia/Yekaterinburg', 'Asia/Vladivostok', 'Europe/Minsk']) {
    assert.equal(detectSupportRegion({ timeZone: tz, languages: ['en-US'] }), 'ru', tz)
  }

  assert.equal(detectSupportRegion({ timeZone: 'UTC', languages: ['ru-RU'] }), 'ru')
  assert.equal(detectSupportRegion({ timeZone: '', languages: ['be-BY'] }), 'ru')
  assert.equal(detectSupportRegion({ timeZone: 'UTC', languages: ['ru-KZ'] }), 'global')
  assert.equal(detectSupportRegion({ timeZone: 'UTC', languages: ['ru'] }), 'global')
  assert.equal(detectSupportRegion({ timeZone: 'UTC', languages: ['en-US'] }), 'global')

  assert.equal(detectSupportRegion({ timeZone: 'America/New_York', search: '?region=ru' }), 'ru')
  assert.equal(
    detectSupportRegion({ timeZone: 'Europe/Moscow', search: '?region=global' }),
    'global',
  )
  assert.equal(detectSupportRegion({ timeZone: 'Europe/Moscow', search: '?region=invalid' }), 'ru')

  assert.deepEqual(
    orderedRails('global').map(r => r.id),
    ['global', 'ru'],
  )
  assert.deepEqual(
    orderedRails('ru').map(r => r.id),
    ['ru', 'global'],
  )
})

test('source parser accepts clean identifiers and drops malformed values', () => {
  assert.equal(parseSupportSource('?from=studio'), 'studio')
  assert.equal(parseSupportSource('?from=GitHub&region=ru'), 'github')
  assert.equal(parseSupportSource('?from=08it'), '08it')
  assert.equal(parseSupportSource('?from='), undefined)
  assert.equal(parseSupportSource('?from=<script>'), undefined)
  assert.equal(parseSupportSource('?from=a%20b'), undefined)
  assert.equal(parseSupportSource(undefined), undefined)
})

test('navigation keeps Projects rightmost before GitHub and links to /donate/', async () => {
  const homeHtml = renderToString(createElement(Home))
  const homeDonateIdx = homeHtml.indexOf('>Donate<')
  const homeProjectsIdx = homeHtml.indexOf('>Projects ')
  assert.ok(
    homeDonateIdx > 0 && homeProjectsIdx > homeDonateIdx,
    'Home nav should place Donate before Projects',
  )
  assert.doesNotMatch(homeHtml, /Support Project/)

  for (const project of projects) {
    const { default: Page } = await project.load()
    const html = renderToString(createElement(Page))
    assert.ok(
      html.includes(`href="/donate/?from=${project.slug}"`),
      `${project.slug} should link to /donate/?from=${project.slug}`,
    )
    const donateIdx = html.indexOf('>Donate<')
    const projectsIdx = html.indexOf('>Projects ')
    assert.ok(
      donateIdx > 0 && projectsIdx > donateIdx,
      `${project.slug} nav should place Donate before Projects`,
    )
    assert.doesNotMatch(html, /Support Project/)
  }
})
