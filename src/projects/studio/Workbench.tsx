import { memo, useEffect, useRef, useState } from 'react'
import { StatusFooter, Window } from './Demo'
import { MapGrid, TimePlot, Title } from './Instruments'
import { StudioIcon, type StudioIconName } from './StudioIcon'
import { channels, interpolate, log, stock } from './replay'
import { Playback } from './Session'
import { playbackRate, useSession, useSessionFrame } from './sessionContext'
import { Surface } from './Surface'
import styles from './Showcase.module.css'

type TreeGroup = {
  label: string
  kind: '3d' | '2d' | 'param'
  icon: StudioIconName
  tables: string[]
}

const tree: TreeGroup[] = [
  {
    label: 'Fueling',
    kind: '3d',
    icon: 'grid3d',
    tables: ['Volumetric efficiency', 'Target lambda', 'Fuel compensation'],
  },
  {
    label: 'Ignition',
    kind: '3d',
    icon: 'grid3d',
    tables: ['Ignition timing', 'Knock correction'],
  },
  {
    label: 'Cam timing',
    kind: '3d',
    icon: 'grid3d',
    tables: ['Intake cam advance', 'Exhaust cam retard'],
  },
  {
    label: 'Throttle & airflow',
    kind: '2d',
    icon: 'curve2d',
    tables: ['Drive-by-wire request', 'MAF sensor transfer'],
  },
  {
    label: 'Limits',
    kind: 'param',
    icon: 'param',
    tables: ['Rev limiter', 'Speed limiter'],
  },
  {
    label: 'Thermal',
    kind: 'param',
    icon: 'param',
    tables: ['Cooling fan high', 'Cooling fan low'],
  },
]

const Explorer = memo(function Explorer() {
  return (
    <aside className={styles.explorer}>
      <div className={styles.dockHeader}>
        <strong>ROM</strong>
        <span aria-hidden="true">
          <StudioIcon name="pin" size={11} />
          <StudioIcon name="close" size={11} />
        </span>
      </div>
      <div className={styles.explorerBody}>
        <div className={styles.romActions}>
          <span>
            <StudioIcon name="folderOpen" size={11} /> Open
          </span>
          <span>
            <StudioIcon name="compare" size={11} /> Compare
          </span>
          <span>
            <StudioIcon name="exportUp" size={11} /> Export
          </span>
        </div>
        <div className={styles.selectorRow}>
          <div className={styles.selector}>
            <span>calibration_rev2.bin</span>
            <StudioIcon name="down" size={11} />
          </div>
          <i className={styles.selectorClose} aria-hidden="true">
            <StudioIcon name="close" size={10} />
          </i>
        </div>
        <div className={styles.filterLine}>
          <span className={styles.filterInput}>Filter maps...</span>
          <b>
            L5 <StudioIcon name="down" size={9} />
          </b>
          <b>Mod</b>
        </div>
        <div className={styles.romMeta}>calibration_rev2.bin</div>
        <div className={styles.tree}>
          {tree.map(group => (
            <div key={group.label} data-kind={group.kind}>
              <b>
                <StudioIcon name="down" size={10} />
                {group.label} ({group.tables.length})
              </b>
              {group.tables.map(name => (
                <span key={name}>
                  <StudioIcon name={group.icon} size={11} />
                  {name}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className={styles.explorerFoot}>
        <span>
          <StudioIcon name="diff" size={11} /> Diff (0)
        </span>
        <span>
          <StudioIcon name="defs" size={11} /> Defs
        </span>
        <span>
          <StudioIcon name="info" size={11} /> Info
        </span>
      </div>
    </aside>
  )
})

function SurfacePanel({ frame }: { frame: number }) {
  const s = log[frame]
  const ve = Math.round(interpolate(stock, s.x, s.y))
  return (
    <div className={styles.panel}>
      <Title help closable>
        VE · 3D Surface
      </Title>
      <div className={styles.mapTools}>
        <span>Table</span>
        <b>Heat</b>
        <b>Cross</b>
        <b>Trail</b>
        <b>Hits</b>
        <div className={styles.mapToolMeta}>
          <small>VE %</small>
          <strong className={styles.liveReadout}>
            {s.rpm} / {s.load} -&gt; {ve}
          </strong>
        </div>
      </div>
      <Surface />
    </div>
  )
}

function fmtReplayClock(sec: number) {
  const mins = Math.floor(sec / 60)
  const rem = sec - mins * 60
  return `${String(mins).padStart(2, '0')}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`
}

export function Workspace() {
  const ref = useRef<HTMLElement>(null)
  const [visible, setVisible] = useState(false)
  const { seek } = useSession()
  const frame = useSessionFrame(visible)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      rootMargin: '200px 0px',
    })
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  const s = log[frame]
  const progress = (frame / (log.length - 1)) * 100
  return (
    <figure ref={ref}>
      <Window title="nulz studio" status="calibration_rev2.bin" minWidth={1080} minHeight={657}>
        <div className={styles.menubar} aria-hidden="true">
          <span>File</span>
          <span>ECU</span>
          <span>ROM</span>
          <span>View</span>
          <span>Tools</span>
        </div>
        <div className={styles.toolbar}>
          <i className={styles.grip} aria-hidden="true" />
          <span className={styles.tbBtn}>
            <StudioIcon name="plugOff" size={11} /> Disconnect
          </span>
          <span className={styles.tbBtn}>
            <StudioIcon name="rec" size={10} /> Record
          </span>
          <span className={`${styles.tbBtn} ${styles.tbMuted}`}>
            <StudioIcon name="mark" size={11} /> Mark
          </span>
          <span className={styles.tbBtn} data-active="true">
            <StudioIcon name="replay" size={11} /> Replay
          </span>
          <i className={styles.tbSep} aria-hidden="true" />
          <a href="#flashing" className={styles.tbBtn}>
            <StudioIcon name="chip" size={11} /> Flasher
          </a>
          <a href="#live" className={styles.tbBtn}>
            <i className={styles.liveDotIcon} aria-hidden="true" /> Live
          </a>
          <a href="#layouts" className={styles.tbBtn}>
            <StudioIcon name="gear" size={11} /> Settings
          </a>
          <small className={styles.romPill}>ROM · calibration_rev2.bin</small>
        </div>
        <div className={styles.workspace}>
          <div className={styles.rail} aria-hidden="true">
            <span data-active="true">
              <StudioIcon name="chip" size={11} /> ROM
            </span>
            <span>
              <StudioIcon name="channels" size={11} /> Channels
            </span>
            <span>
              <StudioIcon name="sparkle" size={11} /> AI Agent
            </span>
          </div>
          <Explorer />
          <div className={styles.workArea}>
            <div className={styles.tabs}>
              <a href="#workspace">ROM Calibration</a>
              <a href="#layouts">Telemetry &amp; Replay</a>
              <a href="#overview">Performance &amp; Dyno</a>
              <a href="#assistant">AI Assistant</a>
              <i className={styles.newTabBtn} aria-hidden="true">
                <StudioIcon name="plus" size={11} />
              </i>
            </div>
            <div className={styles.dock}>
              <div className={styles.panel}>
                <MapGrid frame={frame} showHits />
              </div>
              <SurfacePanel frame={frame} />
              <TimePlot title="Engine speed & load" ids={[0, 1]} frame={frame} />
              <div className={styles.readings}>
                <Title>Channels</Title>
                {channels.map(c => (
                  <div key={c.key} className={styles.signalRow}>
                    <span style={{ color: c.color }}>{c.label}</span>
                    <b style={{ color: c.color }}>{s[c.key]}</b>
                    <small>{c.unit}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className={styles.transport}>
          <div className={styles.transportRow}>
            <Playback />
            <span className={styles.tbCombo}>
              {playbackRate}x <StudioIcon name="down" size={9} />
            </span>
            <i className={styles.tbSep} aria-hidden="true" />
            <span className={styles.tbIconBtn} aria-hidden="true">
              <StudioIcon name="loop" size={11} />
            </span>
            <span className={styles.tbIconBtn} aria-hidden="true">
              IN
            </span>
            <span className={styles.tbIconBtn} aria-hidden="true">
              OUT
            </span>
            <i className={styles.tbSep} aria-hidden="true" />
            <span className={styles.tbIconBtn} aria-hidden="true">
              <StudioIcon name="events" size={11} />
            </span>
            <span className={styles.tbIconBtn} aria-hidden="true">
              <StudioIcon name="exportUp" size={11} />
            </span>
            <i className={styles.tbSep} aria-hidden="true" />
            <span className={styles.tbBtn} aria-hidden="true">
              <StudioIcon name="folderOpen" size={11} /> Open...
            </span>
            <span className={styles.replayFile}>demo.mlg</span>
            <time>{fmtReplayClock(s.time)} / 00:18.0</time>
          </div>
          <div className={styles.scrubberWrap}>
            <div className={styles.scrubberTrack} aria-hidden="true">
              <i className={styles.scrubberFill} style={{ width: progress + '%' }} />
              <b className={styles.scrubberPin} style={{ left: '36%', background: '#62ca63' }} />
              <b className={styles.scrubberPin} style={{ left: '62%', background: '#ffc34c' }} />
              <i className={styles.scrubberThumb} style={{ left: progress + '%' }} />
            </div>
            <input
              type="range"
              min={0}
              max={log.length - 1}
              value={frame}
              aria-label="Seek recording"
              aria-valuetext={s.time.toFixed(2) + ' seconds'}
              onChange={e => seek(e.target.valueAsNumber)}
            />
          </div>
        </div>
        <StatusFooter
          badge="FILE"
          tone="amber"
          source="Trace"
          meta="30.0 Hz"
          right="ROM · 1 open"
        />
      </Window>
      <figcaption className={styles.caption}>
        Scrub the recording to follow the same point on both maps. Drag the 3D surface to rotate it.
      </figcaption>
    </figure>
  )
}
