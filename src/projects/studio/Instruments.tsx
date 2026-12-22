import { memo, type ReactNode } from 'react'
import { channels, cols, loads, log, speeds, stock, wrap } from './replay'
import styles from './Showcase.module.css'

const emptySelection: number[] = []

export function Title({ children, detail }: { children: ReactNode; detail?: ReactNode }) {
  return (
    <div className={styles.instrumentTitle}>
      {children}
      <small>{detail}</small>
      <span aria-hidden="true">···</span>
    </div>
  )
}

const MatrixCells = memo(function MatrixCells({
  values,
  selected,
  edited,
  outlier,
  ignition,
}: {
  values: number[]
  selected: number[]
  edited?: boolean
  outlier?: number
  ignition: boolean
}) {
  const active = selected.length ? new Set(selected) : null
  return (
    <>
      {values.map((value, i) => {
        const hit = active ? active.has(i) : false
        return (
          <span
            key={i}
            data-outlier={i === outlier}
            data-selected={hit}
            data-edited={edited && hit}
            style={{
              backgroundColor:
                'hsl(' +
                Math.round(ignition ? 210 - (value - 7) * 6 : 126 - (value - 36) * 2.18) +
                ' 80% 77%)',
            }}
          >
            {value}
          </span>
        )
      })}
    </>
  )
})

export function MapGrid({
  values = stock,
  selected = emptySelection,
  frame,
  edited,
  badge,
  outlier,
  track = log,
  ignition = false,
}: {
  values?: number[]
  selected?: number[]
  frame?: number
  edited?: boolean
  badge?: string
  outlier?: number
  track?: { x: number; y: number; rpm: number; load: number }[]
  ignition?: boolean
}) {
  const s = frame === undefined ? undefined : track[frame]
  return (
    <div className={styles.mapGrid}>
      <Title detail={badge ?? (s && s.rpm + ' rpm · ' + s.load + '%')}>
        {ignition ? 'Ignition timing' : 'Volumetric efficiency'}
      </Title>
      <div className={styles.mapTools}>
        <span>3D</span>
        <b>Heat</b>
        <b>Cross</b>
        <b>Trail</b>
        <b>Hits</b>
        <span>Fit</span>
        <small>{ignition ? '° BTDC' : 'VE %'}</small>
      </div>
      <div className={styles.matrix}>
        <div className={styles.rpmAxis}>
          <span>rpm</span>
          {speeds.map(speed => (
            <span key={speed}>{speed}</span>
          ))}
        </div>
        <div className={styles.loadAxis}>
          {loads.map(load => (
            <span key={load}>{load}%</span>
          ))}
        </div>
        <div className={styles.cells}>
          <MatrixCells
            values={values}
            selected={selected}
            edited={edited}
            outlier={outlier}
            ignition={ignition}
          />
          {frame !== undefined && s && (
            <>
              <svg
                className={styles.trail}
                viewBox="0 0 110 90"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <polyline
                  stroke="#dd4781"
                  points={Array.from({ length: 39 }, (_, i) => {
                    const index = frame - 38 + i
                    const point = track[ignition ? Math.max(0, index) : wrap(index)]
                    return (point.x + 0.5) * 10 + ',' + (point.y + 0.5) * 10
                  }).join(' ')}
                />
              </svg>
              <i
                className={styles.cross}
                style={{
                  left: ((s.x + 0.5) / cols) * 100 + '%',
                  top: ((s.y + 0.5) / loads.length) * 100 + '%',
                }}
              />
            </>
          )}
        </div>
      </div>
    </div>
  )
}

const traces = channels.map(({ key, min, max }) => {
  const count = log.length * 2
  const offsets = new Int32Array(count + 1)
  const parts = new Array<string>(count)
  let pos = 0
  for (let i = 0; i < count; i++) {
    offsets[i] = pos
    const v = log[i < log.length ? i : i - log.length]
    const token = i + ',' + (96 - (92 * (v[key] - min)) / (max - min)).toFixed(1)
    parts[i] = token
    pos += token.length + 1
  }
  offsets[count] = pos
  return { text: parts.join(' '), offsets }
})

export function Trace({ frame, ids, span = 210 }: { frame: number; ids: number[]; span?: number }) {
  const start = frame + log.length - span
  const from = Math.max(0, start)
  const to = Math.min(log.length * 2, start + span + 1)
  return (
    <svg
      className={styles.traces}
      viewBox={`${start} 0 ${span} 100`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {ids.map(id => {
        const { text, offsets } = traces[id]
        return (
          <polyline
            key={id}
            points={text.slice(offsets[from], offsets[to] - 1)}
            stroke={channels[id].color}
          />
        )
      })}
    </svg>
  )
}

export function Gauge({ frame, id }: { frame: number; id: number }) {
  const c = channels[id]
  return (
    <div className={styles.gauge} style={{ color: c.color }}>
      {c.label}
      <div>
        {log[frame][c.key]} <small>{c.unit}</small>
      </div>
      <Trace frame={frame} ids={[id]} span={130} />
    </div>
  )
}

export function TimePlot({ frame, ids, title }: { frame: number; ids: number[]; title: string }) {
  return (
    <div className={styles.monitor}>
      <Title>{title}</Title>
      <div className={styles.traceLabels}>
        {ids.map(id => {
          const c = channels[id]
          return (
            <span key={id} style={{ color: c.color }}>
              {c.label} {log[frame][c.key]}
            </span>
          )
        })}
      </div>
      <div className={styles.graphPaper}>
        <Trace frame={frame} ids={ids} />
      </div>
      <div className={styles.axis}>
        <span>-7 s</span>
        <span>-5 s</span>
        <span>-3 s</span>
        <span>-1 s</span>
        <span>0 s</span>
      </div>
    </div>
  )
}

export function Bars({ frame, ids = [1, 2, 3] }: { frame: number; ids?: number[] }) {
  return (
    <div className={styles.bars}>
      <Title>Combined bars</Title>
      {ids
        .map(id => channels[id])
        .map(c => (
          <div key={c.key} style={{ color: c.color }}>
            <span>{c.label}</span>
            <i>
              <b
                style={{
                  transform: 'scaleX(' + (log[frame][c.key] - c.min) / (c.max - c.min) + ')',
                }}
              />
            </i>
            <strong>{log[frame][c.key]}</strong>
          </div>
        ))}
    </div>
  )
}
