import { useEffect, useRef, useState } from 'react'
import { repository } from './product'
import { LinkBus, StatusFooter, Window } from './Demo'
import { useScene } from './useScene'
import { Gauge, TimePlot } from './Instruments'
import { wrap } from './replay'
import styles from './Showcase.module.css'

const docs = repository + '/blob/master/docs/'
const groups = [
  [
    'ROM editor',
    '#workspace',
    'RomRaider XML',
    'nulz JSON',
    '2D curves',
    '3D maps',
    'Multi-ROM diff',
    'Copy cells',
    'Mirror tables',
    'Undo & redo',
  ],
  [
    'Live tuning',
    '#live',
    'RAM sync',
    'Live tables',
    'Scalars',
    'Switches',
    'Cell tracking',
    'Cell dwell time',
    'Hit counts',
    'Cell statistics',
  ],
  [
    'ECU tools',
    '#flashing',
    'Read & write ROM',
    'Backup',
    'Checksums',
    'Verification',
    'Flash recovery',
    'DTC manager',
    'Readiness',
    'Fuel trims',
  ],
  [
    'Telemetry',
    '#adapters',
    'CAN',
    'ISO-TP',
    'UDS',
    'J2534',
    'K-Line',
    'OBD-II',
    'DBC',
    'Raw bus capture',
    'Listen only',
    'Wideband',
    'GPS',
  ],
  [
    'Recording & replay',
    docs + 'features.md',
    'MLG',
    'CSV',
    'TRC',
    'candump',
    'A/B loops',
    'Markers',
    'Frame stepping',
    'Clip export',
    'Crash recovery',
  ],
  [
    'Workspace',
    '#layouts',
    'Drag & drop',
    'Number cards',
    'Gauges',
    'Bars',
    'Time plots',
    'Channel tables',
    'Notes',
    'Tabs',
    'Themes',
  ],
  [
    'Analysis',
    docs + 'features.md',
    'Road dyno',
    'Acceleration timers',
    'Run overlays',
    'Virtual channels',
    'Event detection',
    'Log correlation',
  ],
  [
    'Plugins',
    docs + 'plugins.md',
    'Catalog',
    'ECU packs',
    'Presets',
    'ROM formats',
    'Protocol drivers',
    'AI tools',
    'SDK',
    'Updates',
  ],
]

export function Overview() {
  const ref = useRef<HTMLDivElement>(null)
  const [running, setRunning] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setRunning(entry.isIntersecting), {
      rootMargin: '100px 0px',
    })
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={ref} className={styles.cloud} data-reveal="" data-running={running}>
      <svg viewBox="0 0 900 450" preserveAspectRatio="none" aria-hidden="true">
        {[
          [150, 75],
          [450, 75],
          [750, 75],
          [150, 225],
          [750, 225],
          [150, 375],
          [450, 375],
          [750, 375],
        ].map(([x, y], i) => (
          <path key={i} d={`M450 225 C${x} 225 450 ${y} ${x} ${y}`} />
        ))}
      </svg>
      <a href="#assistant" className={styles.nucleus}>
        <i className={styles.mark} aria-hidden="true">
          <svg viewBox="0 0 299 136" width="60" height="32">
            <use href="/studio.svg#mark" />
          </svg>
          <svg className={styles.glow} viewBox="0 0 299 136" width="60" height="32">
            <use href="/studio.svg#mark" />
          </svg>
        </i>
        <strong>nulz studio</strong>
        <span>
          AI agent · UI element picker
          <br />
          ROM edits · CAN requests
        </span>
      </a>
      {groups.map(([title, href, ...tools], i) => {
        const external = href.startsWith('http')
        return (
          <a
            href={href}
            key={title}
            style={{ animationDelay: -i * 1.5 + 's' }}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
          >
            <strong>{title}</strong>
            <span>
              {tools.map(tool => (
                <span key={tool}>{tool}</span>
              ))}
            </span>
          </a>
        )
      })}
    </div>
  )
}

const connections = [
  ['gs_usb', 'CANable · candleLight · Korlan USB-CAN', 'CANable · candleLight · Korlan'],
  ['PCAN', 'PEAK PCAN-USB'],
  [
    'J2534',
    'Scanmatik SM2 / Pro · Tactrix OpenPort 2.0 · DrewTech Mongoose',
    'Scanmatik · OpenPort · Mongoose',
  ],
  ['CAN', 'Kvaser · Vector · SocketCAN'],
  ['SLCAN', 'Lawicel · Serial CAN'],
  ['K-Line', 'VAG-KKL · FTDI'],
]

const dwellTicks = 40
const cycleTicks = connections.length * dwellTicks

export function Adapters() {
  const [ref, scene] = useScene(cycleTicks - 1)
  const [selection, select] = useState<{ index: number; tick: number }>()
  const elapsed = (scene.tick - (selection?.tick ?? 0) + cycleTicks) % cycleTicks
  const current = scene.quiet
    ? (selection?.index ?? 2)
    : ((selection?.index ?? 0) + Math.floor(elapsed / dwellTicks)) % connections.length
  const [transport] = connections[current]
  const frame = wrap(scene.tick * 3)
  const rate = transport === 'K-Line' ? '10.4k' : '500k'
  return (
    <div ref={ref} className={styles.story} data-reveal="" data-running={scene.running}>
      <div className={`${styles.connected} ${styles.hardware}`}>
        <div className={styles.adapterList} role="group" aria-label="Adapter type">
          {connections.map(([type, models, short], i) => (
            <button
              key={type}
              type="button"
              aria-pressed={i === current}
              onClick={() => select({ index: i, tick: scene.tick })}
            >
              <span className={styles.protocol}>{type}</span>
              <span className={styles.models}>
                {short ? (
                  <>
                    <span>{models}</span>
                    <span title={models}>{short}</span>
                  </>
                ) : (
                  models
                )}
              </span>
            </button>
          ))}
        </div>
        <LinkBus label={transport} detail="Data stream" />
        <Window
          title="Telemetry & Replay"
          status={transport}
          scene={scene}
          minWidth={396}
          minHeight={323}
        >
          <div className={styles.adapterCanvas}>
            <div className={styles.adapterGauges}>
              <Gauge frame={frame} id={0} />
              <Gauge frame={frame} id={1} />
            </div>
            <TimePlot title="Live channels" ids={[0, 1]} frame={frame} />
          </div>
          <StatusFooter
            badge={transport === 'K-Line' ? 'KLINE' : 'CAN'}
            tone="ok"
            source={transport}
            meta={`${rate} · 50.0 Hz`}
            right="Connected"
          />
        </Window>
      </div>
      <p className={styles.caption}>
        Available operations depend on the driver, ECU and plugin.{' '}
        <a href={docs + 'integrations.md'} target="_blank" rel="noopener noreferrer">
          Adapter and driver guide
        </a>
      </p>
    </div>
  )
}
