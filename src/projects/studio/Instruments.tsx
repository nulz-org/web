import { memo, type ReactNode } from 'react'
import { heatmapColor } from './heatmap'
import { StudioIcon } from './StudioIcon'
import { channels, cols, interpolate, loads, log, speeds, stock, wrap } from './replay'
import styles from './Showcase.module.css'

const emptySelection: number[] = []
const emptyHits: number[] = []

function fmtMmSs(sec: number) {
  const total = Math.max(0, Math.round(sec))
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export function Title({
  children,
  detail,
  help,
  closable,
}: {
  children: ReactNode
  detail?: ReactNode
  help?: boolean
  closable?: boolean
}) {
  return (
    <div className={styles.instrumentTitle}>
      <span className={styles.titleText}>{children}</span>
      {help && (
        <i className={styles.helpDot} aria-hidden="true">
          ?
        </i>
      )}
      {detail && <small>{detail}</small>}
      <span className={styles.cardActions} aria-hidden="true">
        <StudioIcon name="down" size={10} />
        <StudioIcon name="ellipsis" size={12} />
        {closable && <StudioIcon name="close" size={10} />}
      </span>
    </div>
  )
}

const MatrixCells = memo(function MatrixCells({
  values,
  selected,
  edited,
  outlier,
  ignition,
  syncState,
  hits,
}: {
  values: number[]
  selected: number[]
  edited?: boolean
  outlier?: number
  ignition: boolean
  syncState?: 'pending' | 'synced'
  hits: number[]
}) {
  const active = selected.length ? new Set(selected) : null
  let vmin = Infinity
  let vmax = -Infinity
  for (const v of values) {
    if (v < vmin) vmin = v
    if (v > vmax) vmax = v
  }
  const span = vmax - vmin || 1
  return (
    <>
      {values.map((value, i) => {
        const hit = active ? active.has(i) : false
        const count = hits[i] ?? 0
        return (
          <span
            key={i}
            data-outlier={i === outlier}
            data-selected={hit}
            data-edited={edited && hit}
            data-sync={hit && syncState ? syncState : undefined}
            style={{ backgroundColor: heatmapColor((value - vmin) / span, !ignition) }}
          >
            {value}
            {count > 0 && <sub className={styles.hitCount}>{count}</sub>}
          </span>
        )
      })}
    </>
  )
})

const replayHits = (() => {
  const counts = new Array<number>(stock.length).fill(0)
  for (const sample of log) counts[sample.cell] += 1
  return counts
})()

export function MapGrid({
  values = stock,
  selected = emptySelection,
  frame,
  edited,
  badge,
  outlier,
  track = log,
  ignition = false,
  syncState,
  showHits = false,
}: {
  values?: number[]
  selected?: number[]
  frame?: number
  edited?: boolean
  badge?: string
  outlier?: number
  track?: { x: number; y: number; rpm: number; load: number }[]
  ignition?: boolean
  syncState?: 'pending' | 'synced'
  showHits?: boolean
}) {
  const s = frame === undefined ? undefined : track[frame]
  const liveCol = s ? Math.max(0, Math.min(cols - 1, Math.round(s.x))) : -1
  const liveRow = s ? Math.max(0, Math.min(loads.length - 1, Math.round(s.y))) : -1
  const selCols = new Set(selected.map(i => i % cols))
  const selRows = new Set(selected.map(i => Math.floor(i / cols)))
  const unit = ignition ? 'deg' : 'VE %'
  const liveOutput = s ? Math.round(interpolate(values, s.x, s.y)) : undefined
  const title = ignition ? 'Ignition timing' : 'Volumetric efficiency'
  return (
    <div className={styles.mapGrid}>
      <Title help closable>
        {title}
      </Title>
      <div className={styles.mapTools}>
        <span>3D</span>
        <b>Heat</b>
        <b>Cross</b>
        <b>Trail</b>
        <b>Hits</b>
        <span>Fit</span>
        <div className={styles.mapToolMeta}>
          {badge && (
            <em className={styles.liveBadge} data-badge={badge}>
              {badge}
            </em>
          )}
          <small>{unit}</small>
          {s && liveOutput !== undefined && (
            <strong className={styles.liveReadout}>
              {s.rpm} / {s.load} -&gt; {liveOutput}
            </strong>
          )}
        </div>
      </div>
      <div className={styles.mapCaption}>
        <span>
          {title} ({unit})
        </span>
        <span>
          Engine Speed (RPM)
          <i className={styles.helpDot} aria-hidden="true">
            ?
          </i>
        </span>
      </div>
      <div className={styles.matrix}>
        <div className={styles.yRail} aria-hidden="true">
          <i className={styles.helpDot}>?</i>
          <span>Engine Load (%)</span>
        </div>
        <div className={styles.rpmAxis}>
          <span className={styles.cornerCell} aria-hidden="true">
            ↓
          </span>
          {speeds.map((speed, col) => (
            <span
              key={speed}
              data-selected={selCols.has(col) || undefined}
              data-live={col === liveCol || undefined}
            >
              {speed}
            </span>
          ))}
        </div>
        <div className={styles.loadAxis}>
          {loads.map((load, row) => (
            <span
              key={load}
              data-selected={selRows.has(row) || undefined}
              data-live={row === liveRow || undefined}
            >
              {load}
            </span>
          ))}
        </div>
        <div className={styles.cells}>
          <MatrixCells
            values={values}
            selected={selected}
            edited={edited}
            outlier={outlier}
            ignition={ignition}
            syncState={syncState}
            hits={showHits ? replayHits : emptyHits}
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
                  stroke="#ff4f79"
                  points={Array.from({ length: 39 }, (_, i) => {
                    const index = frame - 38 + i
                    const point = track[ignition ? Math.max(0, index) : wrap(index)]
                    return (point.x + 0.5) * 10 + ',' + (point.y + 0.5) * 10
                  }).join(' ')}
                />
              </svg>
              <i
                className={styles.crossLineX}
                style={{ top: ((s.y + 0.5) / loads.length) * 100 + '%' }}
              />
              <i className={styles.crossLineY} style={{ left: ((s.x + 0.5) / cols) * 100 + '%' }} />
              <i
                className={styles.liveCell}
                style={{
                  left: (liveCol / cols) * 100 + '%',
                  top: (liveRow / loads.length) * 100 + '%',
                }}
              />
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

const traceSpan = 210

export function Trace({
  frame,
  ids,
  span = traceSpan,
}: {
  frame: number
  ids: number[]
  span?: number
}) {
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
      <div className={styles.gaugeHead}>
        <span>{c.label}</span>
        <i aria-hidden="true">
          <StudioIcon name="down" size={9} />
          <StudioIcon name="ellipsis" size={11} />
        </i>
      </div>
      <div className={styles.gaugeValue}>
        {log[frame][c.key]} <small>{c.unit}</small>
      </div>
      <Trace frame={frame} ids={[id]} span={130} />
    </div>
  )
}

function fmtTick(val: number, max: number) {
  return max < 5 ? val.toFixed(1) : String(Math.round(val))
}

export function TimePlot({ frame, ids, title }: { frame: number; ids: number[]; title: string }) {
  const left = channels[ids[0]]
  const right = ids.length >= 2 ? channels[ids[1]] : undefined
  const units = Array.from(new Set(ids.map(id => channels[id].unit))).join(' / ')
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f =>
    fmtMmSs(log[wrap(frame - Math.round(traceSpan * (1 - f)))].time),
  )
  return (
    <div className={styles.monitor}>
      <Title>{title}</Title>
      <div className={styles.traceLabels}>
        {ids.map(id => {
          const c = channels[id]
          return (
            <span key={id} style={{ color: c.color }}>
              <i style={{ background: c.color }} aria-hidden="true" />
              {c.label} <b>{log[frame][c.key]}</b>
            </span>
          )
        })}
        <small className={styles.plotUnits}>{units}</small>
      </div>
      <div className={styles.plotBody} data-dual={right ? 'true' : undefined}>
        <div className={styles.yTicks} aria-hidden="true">
          <span>{fmtTick(left.max, left.max)}</span>
          <span>{fmtTick((left.max + left.min) / 2, left.max)}</span>
          <span>{fmtTick(left.min, left.max)}</span>
        </div>
        <div className={styles.graphPaper}>
          <Trace frame={frame} ids={ids} />
        </div>
        {right && (
          <div className={`${styles.yTicks} ${styles.yTicksRight}`} aria-hidden="true">
            <span>{fmtTick(right.max, right.max)}</span>
            <span>{fmtTick((right.max + right.min) / 2, right.max)}</span>
            <span>{fmtTick(right.min, right.max)}</span>
          </div>
        )}
      </div>
      <div className={styles.axis} data-dual={right ? 'true' : undefined}>
        {ticks.map((label, i) => (
          <span key={i}>{label}</span>
        ))}
      </div>
    </div>
  )
}

export function Bars({
  frame,
  ids = [1, 2, 3],
  title = 'Bar gauges',
}: {
  frame: number
  ids?: number[]
  title?: string
}) {
  return (
    <div className={styles.bars}>
      <Title>{title}</Title>
      <div className={styles.barsMeta}>Per-ch · % / λ</div>
      {ids
        .map(id => channels[id])
        .map(c => (
          <div key={c.key} className={styles.barRow} style={{ color: c.color }}>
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
