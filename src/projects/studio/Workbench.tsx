import { memo, useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Window } from './Demo'
import { MapGrid, TimePlot, Title } from './Instruments'
import { channels, log } from './replay'
import { Playback } from './Session'
import { playbackRate, useSession, useSessionFrame } from './sessionContext'
import { Surface } from './Surface'
import styles from './Showcase.module.css'

const tree = [
  ['Fueling', 'Volumetric efficiency', 'Target lambda', 'Fuel compensation'],
  ['Ignition', 'Ignition timing', 'Knock correction'],
  ['Cam timing', 'Intake cam advance', 'Exhaust cam retard'],
  ['Throttle & airflow', 'Drive-by-wire request', 'MAF sensor transfer'],
  ['Limits', 'Rev limiter', 'Speed limiter'],
  ['Thermal', 'Cooling fan high', 'Cooling fan low'],
]

const Explorer = memo(function Explorer() {
  return (
    <aside className={styles.explorer}>
      <Title>ROM</Title>
      <div className={styles.romActions}>
        <span>Open</span>
        <span>Compare</span>
        <span>Export</span>
      </div>
      <div className={styles.selector}>
        calibration_rev2.bin <Icon name="down" size={12} />
      </div>
      <div className={styles.filterLine}>
        Filter maps...<b>L5</b>
        <b>Mod</b>
      </div>
      <div className={styles.tree}>
        {tree.map(([label, ...tables]) => (
          <div key={label}>
            <b>
              <Icon name="down" size={12} />
              {label} ({tables.length})
            </b>
            {tables.map(name => (
              <span key={name}>
                <Icon name="grid" size={10} />
                {name}
              </span>
            ))}
          </div>
        ))}
      </div>
    </aside>
  )
})

const SurfacePanel = memo(function SurfacePanel() {
  return (
    <div className={styles.panel}>
      <Title detail="Drag to orbit">VE · 3D Surface</Title>
      <div className={styles.mapTools}>
        <span>Table</span>
        <b>Heat</b>
        <b>Cross</b>
        <b>Trail</b>
        <small>Orbit · Iso</small>
      </div>
      <Surface />
    </div>
  )
})

export function Workspace() {
  const ref = useRef<HTMLElement>(null)
  const [visible, setVisible] = useState(false)
  const { playing, seek } = useSession()
  const frame = useSessionFrame(visible)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      rootMargin: '200px 0px',
    })
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  const s = log[frame]
  return (
    <figure ref={ref}>
      <Window title="nulz studio" status="Demo mode">
        <div className={styles.toolbar}>
          <span>File</span>
          <span>ECU</span>
          <span>ROM</span>
          <span>View</span>
          <span>Tools</span>
          <div>
            <a href="#flashing">Flasher</a>
            <a href="#live">Live tuning</a>
            <a href="#layouts">Widgets</a>
          </div>
          <small>ROM · calibration_rev2.bin</small>
        </div>
        <div className={styles.workspace}>
          <div className={styles.rail}>
            <span>ROM</span>
            <span>Channels</span>
            <span>AI Agent</span>
          </div>
          <Explorer />
          <div className={styles.workArea}>
            <div className={styles.tabs}>
              <a href="#workspace">ROM Calibration</a>
              <a href="#layouts">Telemetry &amp; Replay</a>
              <a href="#overview">Performance &amp; Dyno</a>
              <a href="#assistant">AI Assistant</a>
            </div>
            <div className={styles.dock}>
              <div className={styles.panel}>
                <MapGrid frame={frame} />
              </div>
              <SurfacePanel />
              <TimePlot title="Engine speed & load" ids={[0, 1]} frame={frame} />
              <div className={styles.readings}>
                <Title detail="Current">Channels</Title>
                {channels.map(c => (
                  <div key={c.key} style={{ color: c.color }}>
                    {c.label}
                    <span>
                      {s[c.key]} {c.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className={styles.transport}>
          <Playback />
          <span>{playbackRate}x</span>
          <span>demo.mlg</span>
          <input
            type="range"
            min={0}
            max={log.length - 1}
            value={frame}
            aria-label="Seek recording"
            aria-valuetext={s.time.toFixed(2) + ' seconds'}
            onChange={e => seek(e.target.valueAsNumber)}
          />
          <time>{s.time.toFixed(2)} / 18 s</time>
        </div>
        <div className={styles.statusBar}>
          <b>{playing ? 'REPLAY' : 'PAUSED'}</b> Trace · 30 Hz <span>ROM · 1 open</span>
        </div>
      </Window>
      <figcaption className={styles.caption}>
        Scrub the recording to follow the same point on both maps. Drag the 3D surface to rotate it.
      </figcaption>
    </figure>
  )
}
