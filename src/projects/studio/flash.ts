export const edits = [14, 15, 16, 21, 22, 23, 39, 40, 41, 42, 48, 49]
export const flashSize = 64
export const phases = [
  [0, 'Identify ECU', 'Controller identified'],
  [12, 'Preflight', 'Image size and checksums OK'],
  [26, 'Confirmation', 'Waiting for operator confirmation'],
  [47, 'Read ROM', 'Write confirmed. Reading original ROM'],
  [80, 'Write ROM', 'Backup saved. Writing changed blocks'],
  [122, 'Verify ECU', 'Write complete. Reading back flash'],
  [155, 'Verified', 'Readback matches the ROM image'],
] as const

export function flashState(tick: number) {
  const stage = phases.findLastIndex(([start]) => tick >= start)
  const [start, label] = phases[stage]
  const stop = phases[stage + 1]?.[0] ?? start
  const progress = stop === start ? 1 : Math.min(1, (tick - start + 1) / (stop - start))
  const written = stage < 4 ? 0 : stage === 4 ? Math.floor(progress * edits.length) : edits.length
  const verified = stage < 5 ? 0 : stage === 5 ? Math.floor(progress * flashSize) : flashSize
  return { stage, label, progress, written, verified }
}
