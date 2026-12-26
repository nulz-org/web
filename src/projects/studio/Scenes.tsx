import { useState } from 'react'
import { LinkBus, Pointer, StatusFooter, Window } from './Demo'
import { StudioIcon } from './StudioIcon'
import { useScene } from './useScene'
import { Bars, Gauge, MapGrid, TimePlot, Title, Trace } from './Instruments'
import { channels, cols, correlate, loads, log, speeds, stock, wrap } from './replay'
import styles from './Showcase.module.css'

export function LayoutDemo() {
  const [ref, scene] = useScene(139)
  const t = scene.tick
  const frame = wrap(65 + t * 3)
  const s = log[frame]
  const drag = t >= 15 && t < 33
  const added = t >= 33
  const wide = t >= 68
  const point: [number, number | string] =
    t < 9
      ? [44, 65]
      : t < 18
        ? [12, 'var(--lambda-y)']
        : t < 45
          ? [86, 20]
          : t < 68
            ? [72, 'var(--corner-y)']
            : t < 90
              ? [97, 'var(--corner-y)']
              : [88, 92]
  return (
    <div ref={ref} className={styles.story} data-reveal="" data-running={scene.running}>
      <Window
        title="Telemetry & Replay"
        status="Demo mode"
        scene={scene}
        minWidth={960}
        minHeight={521}
      >
        <div className={styles.layoutDemo} data-wide={wide} data-added={added}>
          <div className={styles.rail} aria-hidden="true">
            <span>
              <StudioIcon name="chip" size={11} /> ROM
            </span>
            <span data-active="true">
              <StudioIcon name="channels" size={11} /> Channels
            </span>
            <span>
              <StudioIcon name="sparkle" size={11} /> AI Agent
            </span>
          </div>
          <div className={styles.pickList}>
            <div className={styles.dockHeader}>
              <strong>Channels</strong>
              <span aria-hidden="true">
                <StudioIcon name="pin" size={10} />
                <StudioIcon name="close" size={10} />
              </span>
            </div>
            <div className={styles.pickSearch}>Search channels or aliases...</div>
            <div className={styles.pickTree}>
              <b>
                <StudioIcon name="down" size={9} /> Engine (3)
              </b>
              <div>
                <span>Engine speed</span>
                <em>{s.rpm} rpm</em>
              </div>
              <div>
                <span>Load</span>
                <em>{s.load} %</em>
              </div>
              <div>
                <span>Throttle</span>
                <em>{s.throttle} %</em>
              </div>
              <b>
                <StudioIcon name="down" size={9} /> Fuel &amp; Air (3)
              </b>
              <div className={drag ? styles.dragged : ''}>
                <span>Lambda</span>
                <em>{s.lambda} λ</em>
              </div>
              <div>
                <span>Air-fuel ratio</span>
                <em>{(s.lambda * 14.7).toFixed(2)}</em>
              </div>
              <div>
                <span>Fuel trim</span>
                <em>+1.2 %</em>
              </div>
              <b>
                <StudioIcon name="down" size={9} /> Performance (2)
              </b>
              <div>
                <span>0-100 km/h</span>
                <em>4.77 s</em>
              </div>
              <div>
                <span>Vehicle speed</span>
                <em>118 km/h</em>
              </div>
            </div>
            <div className={styles.pickFoot}>fx Virtual Parameters...</div>
          </div>
          <div className={styles.layoutArea}>
            <div className={styles.tabs}>
              <span>Road test</span>
              <span>Calibration</span>
              <span>Dyno</span>
              <i className={styles.newTabBtn} aria-hidden="true">
                <StudioIcon name="plus" size={11} />
              </i>
            </div>
            <div className={styles.layoutGrid}>
              {[0, 1, 2].map(id => (
                <Gauge frame={frame} id={id} key={id} />
              ))}
              {added && <Gauge frame={frame} id={3} />}
              <div className={styles.resizable}>
                <TimePlot frame={frame} ids={[0, 1]} title="Engine speed & load" />
              </div>
              <Bars frame={frame} title="Fuel & Load" />
              <div className={styles.secondPlot}>
                <TimePlot frame={frame} ids={added ? [2, 3] : [2]} title="Fuel & air" />
              </div>
              {t >= 103 && (
                <div className={styles.toast} role="status">
                  Saved session · Road test
                </div>
              )}
            </div>
          </div>
          <Pointer x={point[0]} y={point[1]} click={t === 15 || t === 66} />
          {drag && (
            <div className={styles.dragWidget} data-moving={t >= 18}>
              <span>LAMBDA</span>
              <b>{s.lambda} λ</b>
            </div>
          )}
        </div>
        <StatusFooter
          badge="CAN"
          tone="ok"
          source="PCAN_USBBUS1"
          meta="500k · 30.0 Hz"
          right={
            !added
              ? 'Drag a channel onto canvas'
              : !wide
                ? 'Lambda added'
                : t < 103
                  ? 'Plot resized'
                  : 'Road test · Saved'
          }
        />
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
            <Title>Live channels</Title>
            <div className={styles.previewHead}>
              <span>Signal</span>
              <span>Trend</span>
              <span>Value</span>
              <span>Unit</span>
            </div>
            {channels.map((channel, i) => (
              <div
                key={channel.key}
                className={styles.previewRow}
                style={{ color: channel.color }}
                data-picked={t >= 25 + i * 3}
              >
                <span>{channel.label}</span>
                <Trace frame={frame} ids={[i]} span={130} />
                <b>{log[frame][channel.key]}</b>
                <small>{channel.unit}</small>
              </div>
            ))}
          </div>
        )}
        {[0, 2, 3].map((id, i) => t >= 42 + 4 * i && <Gauge key={id} id={id} frame={frame} />)}
        {t >= 56 && <TimePlot frame={frame} ids={[0, 2]} title="Road test" />}
        {t >= 62 && <Bars frame={frame} ids={[1, 3]} title="Fuel & Load" />}
      </div>
    )

  const replay = mode === 1
  const cursor = Math.min(dip, dip - 9 + Math.floor((t - 40) / 2))
  const visited = visitedCache.get(cursor) ?? emptyCells
  return (
    <div className={styles.inspection}>
      {replay ? (
        <div className={styles.recording}>
          <Title>demo.mlg · Throttle &amp; load</Title>
          <div className={styles.traceLabels}>
            <span style={{ color: channels[2].color }}>
              <i style={{ background: channels[2].color }} aria-hidden="true" />
              Throttle <b>{log[cursor]?.throttle ?? log[dip].throttle}</b>
            </span>
            <span style={{ color: channels[1].color }}>
              <i style={{ background: channels[1].color }} aria-hidden="true" />
              Load <b>{log[cursor]?.load ?? log[dip].load}</b>
            </span>
            <small className={styles.plotUnits}>00:06.5–00:06.8</small>
          </div>
          <div className={styles.plotBody}>
            <div className={styles.yTicks} aria-hidden="true">
              <span>100</span>
              <span>50</span>
              <span>0</span>
            </div>
            <div className={styles.graphPaper}>
              <svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
                {dipTraces.map(trace => (
                  <polyline key={trace.key} stroke={trace.color} points={trace.points} />
                ))}
              </svg>
              {t >= 40 && (
                <i className={styles.loopRange} style={{ width: (cursor - dip + 9) / 3 + '%' }} />
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className={styles.review}>
          <Title detail="1 table · 7 cells">ROM Diff Summary</Title>
          <div className={styles.diffTable}>
            <div>
              <span>Table</span>
              <span>Changed</span>
              <span>Min Δ</span>
              <span>Max Δ</span>
            </div>
            <div>
              <b>Volumetric efficiency</b>
              <span>7 / 99</span>
              <span>+1</span>
              <span>+1</span>
            </div>
          </div>
          <div className={styles.diffNotice} data-warn={t >= 57 || undefined}>
            {t >= 57
              ? 'Outlier: 4500 rpm / 30% load (outside 80–90% high-load region)'
              : 'Comparing working ROM against stock...'}
          </div>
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
    ['00.000', 'RX', '0x2F4 · Lighting ECU', 'Online'],
    ['00.120', 'RX', '0x2F4 · Parking lights', 'Off'],
    ...(sent ? [['00.360', 'TX', '0x2F4 · 02 01 03 00', 'On']] : []),
    ...(on
      ? [
          ['00.420', 'RX', '0x2F5 · Left lamp', 'On'],
          ['00.440', 'RX', '0x2F5 · Right lamp', 'On'],
        ]
      : []),
  ]
  const edge = Math.max(18, 95 - (tick - 6) * 2)
  return (
    <div className={styles.canMonitor} data-on={on}>
      <div className={styles.canCard}>
        <Title detail="PCAN · 500k">CAN Bus Monitor</Title>
        <div className={styles.busTable}>
          <div>
            <span>Time (s)</span>
            <span>Dir</span>
            <span>Frame · Signal</span>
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
      </div>
      <div className={styles.canCard}>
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
      </div>
      <StatusFooter
        badge="CAN"
        tone="ok"
        source="PCAN_USBBUS1"
        meta="500k"
        right={`TX ${sent ? 1 : 0} · RX ${on ? 4 : 2}`}
      />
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
  const replied = !waiting && t >= 63
  const result = decision === 'denied' ? 'Request denied. No frame sent.' : q.result
  const toolCount = t >= 39 ? 2 : t >= 25 ? 1 : 0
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
          status="MCP Ready"
          scene={can && (decided || waiting) ? undefined : scene}
          minWidth={380}
          minHeight={457}
        >
          <div className={styles.chatDock} data-can={can}>
            <div className={styles.agentSessionBar}>
              <span className={styles.sessionCombo}>
                New Session <StudioIcon name="down" size={10} />
              </span>
              <i className={styles.agentIconBtn} aria-hidden="true">
                <StudioIcon name="plus" size={10} />
              </i>
              <i className={styles.agentIconBtn} aria-hidden="true">
                <StudioIcon name="ellipsis" size={11} />
              </i>
            </div>
            <div className={styles.agentSubBar}>
              <span>Local CLI · MCP Ready</span>
              <b>
                <StudioIcon name="plug" size={10} /> MCP
              </b>
            </div>
            <div className={styles.chatFeed}>
              <p className={styles.userBubble}>
                {q.prompt.slice(0, Math.ceil((q.prompt.length * (t + 2)) / 24))}
              </p>
              {toolCount > 0 && (
                <div className={styles.workGroup}>
                  <div className={styles.workHeader}>
                    <StudioIcon name={replied ? 'right' : 'down'} size={9} />
                    {replied
                      ? `Worked · ${toolCount} tools (54 ms)`
                      : `Working · ${toolCount} ${toolCount === 1 ? 'tool' : 'tools'}...`}
                  </div>
                  {!replied && (
                    <div className={styles.workSteps}>
                      <code>
                        <StudioIcon name="right" size={8} /> {q.tools[0]}()
                      </code>
                      {t >= 39 && (
                        <code>
                          <StudioIcon name="right" size={8} /> {q.tools[1]}()
                        </code>
                      )}
                    </div>
                  )}
                </div>
              )}
              {waiting && (
                <div className={styles.txRequest}>
                  <strong>Confirm CAN Transmit: send_can_frames</strong>
                  <code>PCAN_USBBUS1 | 500000 bit/s | active/ACK</code>
                  <span>Rationale: Turn on both parking lights in the simulator.</span>
                  <pre>1. 0x2F4 [STD DLC=8] 02 01 03 00 00 00 00 00</pre>
                  <div>
                    <button onClick={() => decide('denied')}>Deny</button>
                    <button onClick={() => decide('approved')}>Approve Once</button>
                  </div>
                </div>
              )}
              {replied && <div className={styles.reply}>{result.slice(0, (t - 62) * 5)}</div>}
            </div>
            <div className={styles.agentFooter}>
              <div className={styles.contextLine}>
                <span>Context: 14.2k / 200k (7%)</span>
                <b>Compact</b>
              </div>
              <div className={styles.quickAttach} aria-hidden="true">
                <span>
                  <StudioIcon name="crosshair" size={9} /> Pick
                </span>
                <span>
                  <StudioIcon name="replay" size={9} /> Replay
                </span>
                <span>
                  <StudioIcon name="chip" size={9} /> ROM
                </span>
                <span>
                  <StudioIcon name="camera" size={9} /> Shot
                </span>
                <span>
                  <StudioIcon name="paperclip" size={9} /> File
                </span>
              </div>
              <div className={styles.composerRow} aria-hidden="true">
                <span>Ask about telemetry, CAN frames, or ROM...</span>
                <b>
                  <StudioIcon name="send" size={11} />
                </b>
              </div>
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
          minWidth={560}
          minHeight={457}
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
