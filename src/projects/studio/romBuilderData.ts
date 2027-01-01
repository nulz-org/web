export interface RomBuilderFeature {
  id: string
  name: string
  summary: string
  optionSummary: string
  windowId: 'code-cave' | 'cal-mirror'
  flashBytes: number
  ramBytes: number
  color: string
  defaultEnabled: boolean
}

export type RomBuilderStep = 0 | 1 | 2

export interface MemoryWindowBudget {
  id: string
  label: string
  range: string
  space: 'flash' | 'ram'
  totalBytes: number
  usableBytes: number
  excludedBytes: number
  excludedLabel?: string
}

export interface WindowSegment {
  id: string
  label: string
  bytes: number
  pct: number
  color?: string
  kind: 'feature' | 'excluded' | 'pool'
}

export interface ComputedWindowBudget extends MemoryWindowBudget {
  usedBytes: number
  freeBytes: number
  utilizationPct: number
  hasDynamicPool: boolean
  segments: WindowSegment[]
}

export interface RomBuilderBudgetSummary {
  selectedCount: number
  flashUsedBytes: number
  flashUsableBytes: number
  ramUsedBytes: number
  ramUsableBytes: number
  flashWindows: ComputedWindowBudget[]
  ramWindows: ComputedWindowBudget[]
  activeFlashWindowCount: number
  hasDynamicPool: boolean
}

export const romBuilderFeatures: readonly RomBuilderFeature[] = [
  {
    id: 'live-tuning',
    name: 'Live RAM Tuning',
    summary: 'Real-time RAM table hooks and dynamic allocation pool',
    optionSummary: 'RAM pool slots: 8 · Verify on reconnect: On',
    windowId: 'code-cave',
    flashBytes: 1408,
    ramBytes: 256,
    color: '#5b9cf6',
    defaultEnabled: true,
  },
  {
    id: 'map-switch',
    name: 'Multi-Map Switching',
    summary: '4 selectable calibration slots with cluster feedback',
    optionSummary: 'Map slots: 4 · Selector: Cruise Cancel',
    windowId: 'code-cave',
    flashBytes: 2304,
    ramBytes: 64,
    color: '#38cccc',
    defaultEnabled: true,
  },
  {
    id: 'can-telemetry',
    name: 'High-Rate CAN Telemetry',
    summary: '50 Hz broadcast frames and dynamic watch slots',
    optionSummary: 'Broadcast rate: 50 Hz · Base ID: 0x350',
    windowId: 'code-cave',
    flashBytes: 1792,
    ramBytes: 128,
    color: '#62ca63',
    defaultEnabled: true,
  },
  {
    id: 'launch-control',
    name: 'Launch & Flat-Foot Shift',
    summary: 'Launch rev limiter and clutch-gated shift cut',
    optionSummary: 'Launch RPM: 4200 · Cut mode: Fuel + Spark',
    windowId: 'code-cave',
    flashBytes: 1280,
    ramBytes: 48,
    color: '#a78bfa',
    defaultEnabled: true,
  },
  {
    id: 'flex-fuel',
    name: 'Flex Fuel Blending',
    summary: 'Ethanol content interpolation across fuel, spark, and boost',
    optionSummary: 'Sensor input: Rear O2 · Fail-safe: 0% E85',
    windowId: 'cal-mirror',
    flashBytes: 3840,
    ramBytes: 96,
    color: '#f59e0b',
    defaultEnabled: false,
  },
]

export const defaultRomBuilderSelection: readonly string[] = romBuilderFeatures
  .filter(feature => feature.defaultEnabled)
  .map(feature => feature.id)

const flashWindowSpecs: readonly MemoryWindowBudget[] = [
  {
    id: 'code-cave',
    label: 'Code Cave A',
    range: '0x0E4000..0x0E7FFF',
    space: 'flash',
    totalBytes: 16384,
    usableBytes: 14336,
    excludedBytes: 2048,
    excludedLabel: 'Reserved guard (2 KiB)',
  },
  {
    id: 'cal-mirror',
    label: 'Cal Mirror Window',
    range: '0x0F8000..0x0F9FFF',
    space: 'flash',
    totalBytes: 8192,
    usableBytes: 8192,
    excludedBytes: 0,
  },
]

const ramWindowSpecs: readonly MemoryWindowBudget[] = [
  {
    id: 'ram-scratch',
    label: 'Runtime Scratchpad',
    range: '0xFFFF8200..0xFFFF87FF',
    space: 'ram',
    totalBytes: 1536,
    usableBytes: 1536,
    excludedBytes: 0,
  },
]

export function canReachRomBuilderOutput(selectedCount: number): boolean {
  return selectedCount > 0
}

export function resolveRomBuilderStep(
  target: RomBuilderStep,
  selectedCount: number,
): RomBuilderStep {
  if (target === 2 && !canReachRomBuilderOutput(selectedCount)) return 1
  return target
}

export function formatBudgetBytes(bytes: number): string {
  const n = Math.max(0, Math.round(bytes))
  if (n >= 1024 && n % 1024 === 0) return `${n / 1024} KiB`
  if (n >= 4096) return `${(n / 1024).toFixed(1)} KiB`
  return `${n.toLocaleString('en-US')} B`
}

export function computeRomBuilderBudget(enabledIds: ReadonlySet<string>): RomBuilderBudgetSummary {
  const enabled = romBuilderFeatures.filter(feature => enabledIds.has(feature.id))

  const flashWindows: ComputedWindowBudget[] = flashWindowSpecs.map(win => {
    const winFeatures = enabled.filter(feature => feature.windowId === win.id)
    const usedBytes = winFeatures.reduce((sum, feature) => sum + feature.flashBytes, 0)
    const freeBytes = Math.max(0, win.usableBytes - usedBytes)
    const segments: WindowSegment[] = winFeatures.map(feature => ({
      id: feature.id,
      label: feature.name,
      bytes: feature.flashBytes,
      pct: (feature.flashBytes / win.totalBytes) * 100,
      color: feature.color,
      kind: 'feature',
    }))
    if (win.excludedBytes > 0) {
      segments.push({
        id: `${win.id}-excluded`,
        label: win.excludedLabel ?? 'Excluded',
        bytes: win.excludedBytes,
        pct: (win.excludedBytes / win.totalBytes) * 100,
        kind: 'excluded',
      })
    }
    return {
      ...win,
      usedBytes,
      freeBytes,
      utilizationPct: Math.min(100, Math.round((usedBytes / win.usableBytes) * 100)),
      hasDynamicPool: false,
      segments,
    }
  })

  const ramWindows: ComputedWindowBudget[] = ramWindowSpecs.map(win => {
    const usedBytes = enabled.reduce((sum, feature) => sum + feature.ramBytes, 0)
    const freeBytes = Math.max(0, win.usableBytes - usedBytes)
    const segments: WindowSegment[] = enabled.map(feature => ({
      id: feature.id,
      label: feature.name,
      bytes: feature.ramBytes,
      pct: (feature.ramBytes / win.totalBytes) * 100,
      color: feature.color,
      kind: feature.id === 'live-tuning' ? 'pool' : 'feature',
    }))
    return {
      ...win,
      usedBytes,
      freeBytes,
      utilizationPct: Math.min(100, Math.round((usedBytes / win.usableBytes) * 100)),
      hasDynamicPool: segments.some(seg => seg.kind === 'pool'),
      segments,
    }
  })

  const flashUsedBytes = flashWindows.reduce((sum, win) => sum + win.usedBytes, 0)
  const flashUsableBytes = flashWindows.reduce((sum, win) => sum + win.usableBytes, 0)
  const ramUsedBytes = ramWindows.reduce((sum, win) => sum + win.usedBytes, 0)
  const ramUsableBytes = ramWindows.reduce((sum, win) => sum + win.usableBytes, 0)
  const activeFlashWindowCount = flashWindows.filter(win => win.usedBytes > 0).length
  const hasDynamicPool = ramWindows.some(win => win.hasDynamicPool)

  return {
    selectedCount: enabled.length,
    flashUsedBytes,
    flashUsableBytes,
    ramUsedBytes,
    ramUsableBytes,
    flashWindows,
    ramWindows,
    activeFlashWindowCount,
    hasDynamicPool,
  }
}
