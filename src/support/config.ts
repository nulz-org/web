export type SupportRegion = 'global' | 'ru'

export type SupportProvider = 'lava' | 'cloudtips' | 'boosty'

export interface SupportMonthlyLink {
  provider: SupportProvider
  label: string
  url: string
}

export interface SupportMethodButton {
  provider: SupportProvider
  label: string
  ariaLabel: string
  url: string
}

export interface SupportRail {
  id: SupportRegion
  label: string
  methodsSummary: string
  notePrefix?: string
  monthlyPrefix: string
  monthly: SupportMonthlyLink
  buttons: readonly SupportMethodButton[]
}

export interface CryptoAddress {
  id: 'evm' | 'tron' | 'ton' | 'btc'
  network: string
  assets: string
  note: string
  address: string
  walletUri?: string
  qrPayload: string
}

export const supportPath = '/support/'
export const supportTitle = 'Support the project · nulz'
export const supportDescription =
  'Support independent open-source ECU tuning and automotive tools by nulz. One-time donations via US/Worldwide cards, MIR/SBP, or zero-fee direct crypto.'

export const supportRails: Record<SupportRegion, SupportRail> = {
  global: {
    id: 'global',
    label: 'US / Worldwide',
    methodsSummary: 'USD / EUR · Visa, Mastercard, Apple Pay, PayPal',
    monthlyPrefix: 'Personal support & dialogue: ',
    monthly: {
      provider: 'lava',
      label: 'Monthly membership',
      url: 'https://app.lava.top/nulz?tabId=subscriptions',
    },
    buttons: [
      {
        provider: 'lava',
        label: 'Donate via Lava.top',
        ariaLabel: 'Donate via Lava.top',
        url: 'https://app.lava.top/nulz?tabId=donate',
      },
    ],
  },
  ru: {
    id: 'ru',
    label: 'MIR / SBP',
    methodsSummary: 'RUB · SBP, T-Pay, MIR',
    notePrefix: 'CloudTips: no sign-in required',
    monthlyPrefix: 'Boosty: ',
    monthly: {
      provider: 'boosty',
      label: 'Monthly membership',
      url: 'https://boosty.to/nulz',
    },
    buttons: [
      {
        provider: 'cloudtips',
        label: 'CloudTips',
        ariaLabel: 'Donate via CloudTips',
        url: 'https://pay.cloudtips.ru/p/fbca1836',
      },
      {
        provider: 'boosty',
        label: 'Boosty',
        ariaLabel: 'Donate via Boosty',
        url: 'https://boosty.to/nulz/donate',
      },
    ],
  },
}

const EVM_ADDRESS = '0x94ad53D4F9E264c0Ec86cb6698D01970C4aeE901'
const TRON_ADDRESS = 'TMQSTpua27y8eoiaSGrNzRvEQJsZhQyM1Z'
const TON_ADDRESS = 'UQCpmG7GRTJdKWzNHFA-ltLuCZ5R1EKO_FGRWc4EFVpLIIDv'
const BTC_ADDRESS = 'bc1q736ec83xg379n2s2qdu24yxu037t0gyk26rnny'

export const cryptoAddresses: readonly CryptoAddress[] = [
  {
    id: 'evm',
    network: 'EVM',
    assets: 'USDC · USDT · ETH',
    note: 'Base, Arbitrum, Polygon, Ethereum',
    address: EVM_ADDRESS,
    walletUri: `ethereum:${EVM_ADDRESS}`,
    qrPayload: `ethereum:${EVM_ADDRESS}`,
  },
  {
    id: 'ton',
    network: 'TON',
    assets: 'USDT · TON',
    note: 'TON network · no memo required',
    address: TON_ADDRESS,
    walletUri: `ton://transfer/${TON_ADDRESS}`,
    qrPayload: `ton://transfer/${TON_ADDRESS}`,
  },
  {
    id: 'btc',
    network: 'Bitcoin',
    assets: 'BTC',
    note: 'Native SegWit (Bech32)',
    address: BTC_ADDRESS,
    walletUri: `bitcoin:${BTC_ADDRESS}`,
    qrPayload: `bitcoin:${BTC_ADDRESS}`,
  },
  {
    id: 'tron',
    network: 'Tron (TRC-20)',
    assets: 'USDT · TRX',
    note: 'TRC-20 network',
    address: TRON_ADDRESS,
    qrPayload: TRON_ADDRESS,
  },
]

const KZ_TIMEZONES = new Set([
  'Asia/Almaty',
  'Asia/Aqtau',
  'Asia/Aqtobe',
  'Asia/Atyrau',
  'Asia/Oral',
  'Asia/Qostanay',
  'Asia/Qyzylorda',
])

const RU_BY_TIMEZONES = new Set([
  'Europe/Kaliningrad',
  'Europe/Moscow',
  'Europe/Kirov',
  'Europe/Astrakhan',
  'Europe/Samara',
  'Europe/Saratov',
  'Europe/Ulyanovsk',
  'Europe/Volgograd',
  'Europe/Minsk',
  'Asia/Yekaterinburg',
  'Asia/Omsk',
  'Asia/Novosibirsk',
  'Asia/Barnaul',
  'Asia/Tomsk',
  'Asia/Novokuznetsk',
  'Asia/Krasnoyarsk',
  'Asia/Irkutsk',
  'Asia/Chita',
  'Asia/Yakutsk',
  'Asia/Khandyga',
  'Asia/Vladivostok',
  'Asia/Ust-Nera',
  'Asia/Magadan',
  'Asia/Sakhalin',
  'Asia/Srednekolymsk',
  'Asia/Kamchatka',
  'Asia/Anadyr',
])

const NEUTRAL_TIMEZONES = new Set(['', 'UTC', 'Etc/UTC', 'GMT', 'Etc/GMT'])

const RU_BY_EXPLICIT_LOCALES = new Set(['ru-ru', 'be-by', 'be'])

const SOURCE_PATTERN = /^[a-z0-9_-]{1,32}$/

export interface RegionDetectionInput {
  timeZone?: string
  languages?: readonly string[]
  search?: string
}

export function detectSupportRegion(input: RegionDetectionInput = {}): SupportRegion {
  if (input.search) {
    const params = new URLSearchParams(input.search)
    const explicit = params.get('region')?.trim().toLowerCase()
    if (explicit === 'ru' || explicit === 'global') return explicit
  }

  const tz = (input.timeZone ?? '').trim()
  if (tz && KZ_TIMEZONES.has(tz)) return 'global'
  if (tz && RU_BY_TIMEZONES.has(tz)) return 'ru'

  if (NEUTRAL_TIMEZONES.has(tz)) {
    const primary = (input.languages?.[0] ?? '').trim().toLowerCase().replaceAll('_', '-')
    if (RU_BY_EXPLICIT_LOCALES.has(primary)) return 'ru'
  }

  return 'global'
}

export function detectBrowserSupportRegion(): SupportRegion {
  if (typeof window === 'undefined') return 'global'
  let timeZone = ''
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
  } catch {
    // Keep empty timezone when Intl is unavailable.
  }
  const languages =
    typeof navigator !== 'undefined'
      ? navigator.languages && navigator.languages.length > 0
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : []
      : []
  return detectSupportRegion({
    timeZone,
    languages,
    search: window.location?.search ?? '',
  })
}

export function parseSupportSource(search?: string): string | undefined {
  if (!search) return undefined
  const raw = new URLSearchParams(search).get('from')?.trim().toLowerCase()
  if (!raw || !SOURCE_PATTERN.test(raw)) return undefined
  return raw
}

export function orderedRails(preferred: SupportRegion): [SupportRail, SupportRail] {
  return preferred === 'ru'
    ? [supportRails.ru, supportRails.global]
    : [supportRails.global, supportRails.ru]
}
