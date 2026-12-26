const stops = [
  [244, 152, 152],
  [248, 198, 146],
  [244, 240, 156],
  [154, 238, 154],
] as const

export function heatmapColor(t: number, invert = false) {
  const u = Math.max(0, Math.min(1, invert ? 1 - t : t))
  const pos = u * (stops.length - 1)
  const idx = Math.min(stops.length - 2, Math.floor(pos))
  const frac = pos - idx
  const c0 = stops[idx]
  const c1 = stops[idx + 1]
  const r = Math.round(c0[0] + (c1[0] - c0[0]) * frac)
  const g = Math.round(c0[1] + (c1[1] - c0[1]) * frac)
  const b = Math.round(c0[2] + (c1[2] - c0[2]) * frac)
  return `rgb(${r} ${g} ${b})`
}
