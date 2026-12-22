import { memo, type ReactNode } from 'react'
import { channels, cols, loads, log, speeds, stock, wrap } from './replay'

export function Title({ children, detail }: { children: ReactNode; detail?: ReactNode }) {
  return <div className="instrument-title">{children}<small>{detail}</small><span aria-hidden="true">···</span></div>
}

export function MapGrid({ values = stock, selected = [], frame, edited, badge, outlier, track = log, ignition = false }: {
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
  return <div className="map-grid">
    <Title detail={badge ?? (s && s.rpm + ' rpm · ' + s.load + '%')}>{ignition ? 'Ignition timing' : 'Volumetric efficiency'}</Title>
    <div className="map-tools"><span>3D</span><b>Heat</b><b>Cross</b><b>Trail</b><b>Hits</b><span>Fit</span><small>{ignition ? '° BTDC' : 'VE %'}</small></div>
    <div className="matrix">
      <div className="rpm-axis"><span>rpm</span>{speeds.map(speed => <span key={speed}>{speed}</span>)}</div>
      <div className="load-axis">{loads.map(load => <span key={load}>{load}%</span>)}</div>
      <div className="cells">
        {values.map((value, i) => <span key={i} data-outlier={i === outlier} data-selected={selected.includes(i)} data-edited={edited && selected.includes(i)}
          style={{backgroundColor: 'hsl(' + Math.round(ignition ? 210 - (value - 7) * 6 : 126 - (value - 36) * 2.18) + ' 80% 77%)'}}>{value}</span>)}
        {frame !== undefined && s && <>
          <svg className="trail" viewBox="0 0 110 90" preserveAspectRatio="none" aria-hidden="true">
            <polyline stroke="#dd4781" points={Array.from({length: 39}, (_,i) => {
              const index = frame - 38 + i
              const point = track[ignition ? Math.max(0, index) : wrap(index)]
              return (point.x + .5) * 10 + ',' + (point.y + .5) * 10
            }).join(' ')} />
          </svg>
          <i className="cross" style={{left: (s.x + .5) / cols * 100 + '%', top: (s.y + .5) / loads.length * 100 + '%'}} />
        </>}
      </div>
    </div>
  </div>
}

const paths = channels.map(({key,min,max}) => [...log,...log].map((v, i) =>
  i + ',' + (96 - 92 * (v[key] - min) / (max - min)).toFixed(1)).join(' '))

const Path = memo(function Path({ id }: {id: number}) {
  return <polyline points={paths[id]} stroke={channels[id].color} />
})

export function Trace({ frame, ids, span = 210 }: {frame: number; ids: number[]; span?: number}) {
  return <svg className="traces" viewBox={`${frame + log.length - span} 0 ${span} 100`} preserveAspectRatio="none" aria-hidden="true">
    {ids.map(id => <Path key={id} id={id} />)}
  </svg>
}

export function Gauge({ frame, id }: {frame: number; id: number}) {
  const c = channels[id]
  return <div className="gauge" style={{color:c.color}}>
    {c.label}
    <div>{log[frame][c.key]} <small>{c.unit}</small></div>
    <Trace frame={frame} ids={[id]} span={130} />
  </div>
}

export function TimePlot({ frame, ids, title }: {frame: number; ids: number[]; title: string}) {
  return <div className="monitor">
    <Title>{title}</Title>
    <div className="trace-labels">{ids.map(id => {
      const c = channels[id]
      return <span key={id} style={{color:c.color}}>{c.label} {log[frame][c.key]}</span>
    })}</div>
    <div className="graph-paper"><Trace frame={frame} ids={ids} /></div>
    <div className="axis"><span>-7 s</span><span>-5 s</span><span>-3 s</span><span>-1 s</span><span>0 s</span></div>
  </div>
}

export function Bars({ frame, ids = [1,2,3] }: { frame: number; ids?: number[] }) {
  return <div className="bars"><Title>Combined bars</Title>
    {ids.map(id => channels[id]).map(c => <div key={c.key} style={{color:c.color}}>
      <span>{c.label}</span><i><b style={{width: (log[frame][c.key] - c.min) * 100 / (c.max - c.min) + '%'}} /></i>
      <strong>{log[frame][c.key]}</strong>
    </div>)}
  </div>
}
