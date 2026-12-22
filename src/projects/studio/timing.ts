import { interpolate, loads, speeds } from './replay'

export const timingMap = loads.flatMap(load =>
  speeds.map(rpm =>
    Math.round(7 + (100 - load) * 0.23 + 12 * (1 - Math.exp(-(rpm - 1500) / 1900))),
  ),
)
export const region = [17, 18, 19, 28, 29, 30]
export const revision = timingMap.map((v, i) => (region.includes(i) ? v + 2 : v))
export const syncTick = 62

// Hold the operating point inside the edited area so the timing step is visible.
export const run = Array.from({ length: 119 }, (_, t) => {
  const approach = Math.min(1, t / 46)
  const x = 1.7 + 4.8 * approach + 0.19 * Math.sin(t / 7)
  const y = 5.7 - 4.2 * approach + 0.24 * Math.sin(t / 6)
  const angle = interpolate(t >= syncTick ? revision : timingMap, x, y)
  return { x, y, angle, rpm: Math.round(speeds[0] + x * 500), load: Math.round(loads[0] - y * 10) }
})

export const traceStart = (t: number) => Math.max(0, t - 65)
