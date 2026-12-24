import { useState } from 'react'
import { LinkBus, Pointer, Window } from './Demo'
import { useScene } from './useScene'
import { Bars, Gauge, MapGrid, TimePlot, Title, Trace } from './Instruments'
import { channels, cols, correlate, loads, log, speeds, stock, wrap } from './replay'
import styles from './Showcase.module.css'

export function LayoutDemo() {
  const [ref, scene] = useScene(139)
  const t = scene.tick
  const frame = wrap(65 + t * 3)
  const drag = t >= 15 && t < 33
  const added = t >= 33
  const wide = t >= 68
  const point: [number, number | string] =
    t < 9
      ? [39, 67]
      : t < 18
        ? [7, 'var(--lambda-y)']
        : t < 45
          ? [85, 21]
          : t < 68
            ? [72, 'var(--corner-y)']
            : t < 90
              ? [98, 'var(--corner-y)']
              : [93, 4]
  return (
    <div ref={ref} className={styles.story} data-reveal="" data-running={scene.running}>
      <Window title="Telemetry & Replay" status="Demo mode" scene={scene}>
        <div className={styles.layoutDemo} data-wide={wide} data-added={added}>
          <div className={styles.pickList}>
            <Title>Channels</Title>
            <small>Search channels...</small>
            <b>Engine</b>
            <span>Engine speed</span>
            <span>Load</span>
            <span>Throttle</span>
            <b>Fuel &amp; air</b>
            <span className={drag ? styles.dragged : ''}>Lambda</span>
            <span>Air-fuel ratio</span>
            <span>Fuel trim</span>
            <b>Performance</b>
            <span>Acceleration</span>
            <span>Vehicle speed</span>
          </div>
          <div className={styles.layoutArea}>
            <div className={styles.tabs}>
              <span>Road test</span>
              <span>Calibration</span>
              <span>Dyno</span>
              <small>{t >= 103 ? 'Layout saved' : 'Save layout'}</small>
            </div>
            <div className={styles.layoutGrid}>
              {[0, 1, 2].map(id => (
                <Gauge frame={frame} id={id} key={id} />
              ))}
              {added && <Gauge frame={frame} id={3} />}
              <div className={styles.resizable}>
                <TimePlot frame={frame} ids={[0, 1]} title="Engine speed & load" />
              </div>
              <Bars frame={frame} />
              <div className={styles.secondPlot}>
                <TimePlot frame={frame} ids={added ? [2, 3] : [2]} title="Fuel & air" />
              </div>
            </div>
          </div>
          <Pointer x={point[0]} y={point[1]} click={t === 15 || t === 66 || t === 101} />
          {drag && (
            <div className={styles.dragWidget} data-moving={t >= 18}>
              Lambda · Number
            </div>
          )}
        </div>
        <div className={styles.statusBar}>
          <b>CAN</b> 500 kbit/s{' '}
          <span>
            {!added
              ? 'Add a channel'
              : !wide
                ? 'Lambda added'
                : t < 103
                  ? 'Plot resized'
                  : 'Road test · Saved'}
          </span>
        </div>
      </Window>
    </div>
  )
}

const dip = log.findIndex(s => s.time === 6.8)
const section = log.slice(dip - 9, dip + 1)
const affected = correlate(dip - 9, dip)
  .flatMap(({ hits, first }, index) => (hits ? [{ index, first }] : []))
  .sort((a, b) => a.first - b.first)
const emptyCells: number[] = []
const visitedCache = new Map<number, number[]>()
for (let c = dip - 9; c <= dip; c++) {
  visitedCache.set(
    c,
    affected.filter(cell => cell.first <= c).map(cell => cell.index),
  )
}
const dipTraces = [channels[2], channels[1]].map(c => ({
  key: c.key,
  color: c.color,
  points: log
    .slice(0, 301)
    .map((s, i) => i + ',' + ((100 - s[c.key]) * 0.95).toFixed(1))
    .join(' '),
}))
const changes = [17, 18, 19, 28, 29, 30, 83]
const draft = stock.map((v, i) => (changes.includes(i) ? v + 1 : v))
const extra = changes.at(-1)!
const requests = [
  {
    tab: 'Build a dashboard',
    prompt:
      'Create a road test dashboard. Put RPM, throttle and lambda above a plot and bar gauges.',
    tools: ['get_dashboard_state', 'manage_widgets'],
    result:
      'Added five widgets to Road test. The plot tracks engine speed and throttle together. Lambda and load are on the bars.',
  },
  {
    tab: 'Analyze throttle lift',
    prompt:
      'Show me the throttle drop at 6.8 s and highlight the corresponding cells in the VE map.',
    tools: ['control_replay', 'correlate_replay_with_rom_table'],
    result: `Throttle fell from ${section[0].throttle}% to ${log[dip].throttle}% in 0.3 s. Load fell with it. I highlighted the ${affected.length} cells visited during the lift.`,
  },
  {
    tab: 'Review edits',
    prompt: 'I only meant to change the high-load area. Check my edits before I export.',
    tools: ['get_rom_diff', 'read_rom_table'],
    result: `Seven cells changed. Six are at 80–90% load. One is outside that range, at ${speeds[extra % cols]} rpm and ${loads[Math.floor(extra / cols)]}% load. Review that cell before export.`,
  },
  {
    tab: 'Send a CAN frame',
    prompt: 'Switch on the parking lights on my test vehicle.',
    tools: ['control_can_connection', 'send_can_frames'],
    result: 'You confirmed the request. The lighting controller reports both parking lights on.',
  },
]

function Analysis({ mode, t }: { mode: number; t: number }) {
  const frame = wrap(53 + 3 * t)
  if (!mode)
    return (
      <div className={styles.generatedLayout}>
        {t < 42 && (
          <div className={styles.channelPreview}>
            <Title detail="Road test">Available channels</Title>
            {channels.map((channel, i) => (
              <div key={channel.key} style={{ color: channel.color }} data-picked={t >= 25 + i * 3}>
                <span>{channel.label}</span>
                <Trace frame={frame} ids={[i]} span={130} />
                <b>
                  {log[frame][channel.key]} {channel.unit}
                </b>
              </div>
            ))}
          </div>
        )}
        {[0, 2, 3].map((id, i) => t >= 42 + 4 * i && <Gauge key={id} id={id} frame={frame} />)}
        {t >= 56 && <TimePlot frame={frame} ids={[0, 2]} title="Road test" />}
        {t >= 62 && <Bars frame={frame} ids={[1, 3]} />}
      </div>
    )

  const replay = mode === 1
  const cursor = Math.min(dip, dip - 9 + Math.floor((t - 40) / 2))
  const visited = visitedCache.get(cursor) ?? emptyCells
  return (
    <div className={styles.inspection}>
      {replay ? (
        <div className={styles.recording}>
          <Title detail="6.50–6.80 s">demo.mlg · Throttle &amp; load</Title>
          <div className={styles.graphPaper}>
            <svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
              {dipTraces.map(trace => (
                <polyline key={trace.key} stroke={trace.color} points={trace.points} />
              ))}
            </svg>
            {t >= 40 && <i style={{ width: (cursor - dip + 9) / 3 + '%' }} />}
          </div>
        </div>
      ) : (
        <div className={styles.review}>
          <Title detail="7 changes">ROM Diff Summary</Title>
          <p>Fueling · Volumetric efficiency</p>
          <span>{t >= 57 ? 'Outlier · 4500 rpm / 30% load' : 'Comparing ROM images…'}</span>
        </div>
      )}
      <MapGrid
        values={replay ? stock : draft}
        selected={replay ? visited : t < 51 ? emptyCells : changes}
        edited={!replay}
        badge={replay ? 'REPLAY' : 'MODIFIED'}
        outlier={!replay && t >= 57 ? extra : undefined}
      />
    </div>
  )
}

type Decision = 'pending' | 'approved' | 'denied'

function CanMonitor({ tick, decision }: { tick: number; decision: Decision }) {
  const sent = decision === 'approved'
  const on = sent && tick >= 6
  const status =
    decision === 'denied' ? 'Denied' : !sent ? 'Monitoring' : on ? 'Confirmed' : 'Sending'
  const rows = [
    ['00.000', 'RX', 'Lighting controller', 'Online'],
    ['00.120', 'RX', 'Parking lights', 'Off'],
    ...(sent ? [['00.360', 'TX', 'Parking lights', 'On']] : []),
    ...(on
      ? [
          ['00.420', 'RX', 'Left lamp', 'On'],
          ['00.440', 'RX', 'Right lamp', 'On'],
        ]
      : []),
  ]
  const edge = Math.max(18, 95 - (tick - 6) * 2)
  return (
    <div className={styles.canMonitor} data-on={on}>
      <Title detail="PCAN · 500 kbit/s">CAN monitor</Title>
      <div className={styles.busTable}>
        <div>
          <span>Time (s)</span>
          <span>Dir</span>
          <span>Signal</span>
          <span>Value</span>
        </div>
        {rows.map(([time, dir, name, value]) => (
          <div key={time} data-dir={dir}>
            <span>{time}</span>
            <b>{dir}</b>
            <span>{name}</span>
            <span>{value}</span>
          </div>
        ))}
      </div>
      <Title detail={status}>Parking lights</Title>
      {['Left', 'Right'].map((label, i) => (
        <div className={styles.lampChannel} key={label}>
          <span>{label}</span>
          <div className={styles.graphPaper}>
            <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
              <polyline
                stroke="currentColor"
                points={on ? `0,33 ${edge + i},33 ${edge + i},7 100,7` : '0,33 100,33'}
              />
            </svg>
          </div>
          <b>{on ? 'ON' : 'OFF'}</b>
        </div>
      ))}
      <div className={styles.statusBar}>
        <b>Simulator</b>{' '}
        <span>
          TX {sent ? 1 : 0} · RX {on ? 4 : 2}
        </span>
      </div>
    </div>
  )
}

export function Assistant() {
  const [mode, setMode] = useState(0)
  const q = requests[mode]
  const [decision, setDecision] = useState<Decision>('pending')
  const can = mode === 3
  const [ref, scene] = useScene(165, !can)
  const decided = can && decision !== 'pending'
  const t = decided ? 55 + scene.tick : scene.tick
  const waiting = can && !decided && t >= 39
  const result = decision === 'denied' ? 'Request denied. No frame sent.' : q.result
  function decide(value: Decision) {
    setDecision(value)
    scene.restart()
  }
  return (
    <div className={styles.story} data-reveal="" data-running={scene.running} ref={ref}>
      <div className={styles.scenarios}>
        {requests.map((request, i) => (
          <button
            key={request.tab}
            aria-pressed={mode === i}
            onClick={() => {
              setMode(i)
              decide('pending')
            }}
          >
            {request.tab}
          </button>
        ))}
      </div>
      <div className={`${styles.connected} ${styles.ai}`}>
        <Window
          title="AI Agent"
          status="Example"
          scene={can && (decided || waiting) ? undefined : scene}
        >
          <div className={styles.chatDock} data-can={can}>
            <div className={styles.agentRow}>
              <span>Local CLI</span>
              <em>Ready</em>
            </div>
            <p>{q.prompt.slice(0, Math.ceil((q.prompt.length * (t + 2)) / 24))}</p>
            {t >= 25 && <code>{q.tools[0]}()</code>}
            {t >= 39 && <code>{q.tools[1]}()</code>}
            {waiting && (
              <div className={styles.txRequest}>
                <strong>Confirm CAN transmission</strong>
                <code>PCAN · 500 kbit/s · active/ACK</code>
                <span>Turn on both parking lights in the simulator.</span>
                <div>
                  <button onClick={() => decide('denied')}>Deny</button>
                  <button onClick={() => decide('approved')}>Approve once</button>
                </div>
              </div>
            )}
            {!waiting && t >= 63 && (
              <div className={styles.reply}>{result.slice(0, (t - 62) * 5)}</div>
            )}
            <div className={styles.contextLine}>
              Context{' '}
              {can ? (
                <b>CAN · PCAN</b>
              ) : (
                <>
                  <b>Replay</b>
                  <b>ROM</b>
                  <b>UI</b>
                </>
              )}
            </div>
          </div>
        </Window>
        <LinkBus
          label="MCP"
          detail={waiting ? 'Confirm' : t < 25 ? 'Local' : t < 60 ? 'Request' : 'Result'}
          active={decision !== 'denied' && !waiting && t >= 25 && t < 90}
          reverse={t >= 60}
        />
        <Window
          title={['Road test', 'Telemetry & Replay', 'ROM Calibration', 'Telemetry & Replay'][mode]}
          status="nulz studio"
        >
          {can ? (
            <CanMonitor tick={scene.tick} decision={decision} />
          ) : (
            <Analysis mode={mode} t={t} />
          )}
        </Window>
      </div>
      <p className={styles.caption}>
        {can
          ? 'Simulated vehicle. Sending a real CAN command requires operator confirmation and vehicle-specific support.'
          : 'Scripted examples with a sample log and ROM. Studio connects to the local AI client you choose.'}
      </p>
    </div>
  )
}
