export const frequency = 30
export const duration = 18
export const last = duration * frequency
export const speeds = Array.from({ length: 11 }, (_, i) => 1500 + i * 500)
export const loads = [100, 90, 80, 70, 60, 50, 40, 30, 20]
export const cols = speeds.length
export const rows = loads.length
export const stock = loads.flatMap((load, row) =>
  speeds.map((_, col) =>
    Math.round(
      38 +
        (load - 20) * 0.31 +
        27 * Math.exp(-(((col - 6.8) / 3.1) ** 2)) +
        12 * Math.exp(-(((col - 2.2) / 1.4) ** 2)) +
        4 * Math.sin(col * 0.79 - row * 0.81),
    ),
  ),
)

// Time, engine speed, load and throttle at landmarks in a two-gear pull.
const run = [
  [0, 1580, 26, 9],
  [1.3, 2020, 40, 23],
  [3.2, 3210, 76, 82],
  [4.9, 4930, 91, 99],
  [6.5, 6380, 95, 98],
  [6.8, 6200, 43, 6],
  [7.3, 4320, 48, 62],
  [8.9, 5140, 86, 97],
  [11.3, 6340, 94, 96],
  [12.2, 6080, 50, 15],
  [14, 4380, 32, 11],
  [16, 2550, 22, 4],
  [18, 1580, 26, 9],
]

function generate(i: number) {
  const time = i / frequency
  const end = run.findIndex((key, j) => j > 0 && key[0] >= time)
  const a = run[end - 1],
    b = run[end]
  const t = (time - a[0]) / (b[0] - a[0])
  const mix = (channel: number) => a[channel] + t * (b[channel] - a[channel])
  const rpm = Math.round(mix(1) + 11 * Math.sin(time * 19))
  const load = Math.round(mix(2) + 1.7 * Math.sin(time * 5) + 0.8 * Math.sin(time * 21))
  const throttle = Math.round(mix(3) + Math.sin(time * 7))
  const lambda = +(
    1.02 -
    load * 0.0019 +
    0.023 * Math.sin(time * 4) +
    0.007 * Math.sin(time * 23)
  ).toFixed(3)
  const x = (rpm - speeds[0]) / 500
  const y = (loads[0] - load) / 10
  return { time, rpm, load, throttle, lambda, x, y, cell: Math.round(y) * cols + Math.round(x) }
}

export const log = Array.from({ length: last + 1 }, (_, i) => generate(i))
export const sample = (i: number) => log[i]
export const cell = (i: number) => log[i].cell
export const channels = [
  { key: 'rpm', label: 'Engine speed', unit: 'rpm', color: '#69a9ed', min: 0, max: 7000 },
  { key: 'load', label: 'Load', unit: '%', color: '#ffc34c', min: 0, max: 110 },
  { key: 'throttle', label: 'Throttle', unit: '%', color: '#62ca63', min: 0, max: 105 },
  { key: 'lambda', label: 'Lambda', unit: 'λ', color: '#5adce2', min: 0.7, max: 1.1 },
] as const

export function interpolate(map: number[], x: number, y: number) {
  const col = Math.min(Math.floor(x), cols - 2)
  const row = Math.min(Math.floor(y), rows - 2)
  const index = row * cols + col
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  const edge = (i: number) => mix(map[i], map[i + 1], x - col)
  return mix(edge(index), edge(index + cols), y - row)
}

export function correlate(start: number, end: number, minThrottle = 0) {
  const cells = stock.map(() => ({ hits: 0, sum: 0, min: Infinity, max: -Infinity, first: -1 }))
  for (let i = start; i <= end; i++) {
    const { lambda, cell, throttle } = log[wrap(i)]
    if (throttle < minThrottle) continue
    const s = cells[cell]
    if (!s.hits) s.first = wrap(i)
    s.hits++
    s.sum += lambda
    s.min = Math.min(s.min, lambda)
    s.max = Math.max(s.max, lambda)
  }
  return cells.map(s => ({
    hits: s.hits,
    first: s.first,
    mean: s.hits ? s.sum / s.hits : null,
    min: s.hits ? s.min : null,
    max: s.hits ? s.max : null,
  }))
}

export const wrap = (i: number) => ((i % log.length) + log.length) % log.length
