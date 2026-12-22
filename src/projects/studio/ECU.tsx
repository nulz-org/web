import type { ReactNode } from 'react'
import { LinkBus, Pointer, Window, useScene } from './Demo'
import { edits, flashSize, flashState, phases } from './flash'
import { MapGrid } from './Instruments'
import { region, revision, run, syncTick, timingMap, traceStart } from './timing'

const editIndex = new Map(edits.map((cell, i) => [cell, i]))
const emptyCells: number[] = []
const partialRegion = region.slice(0, 2)

function Controller({ label, status, children }: { label: string; status: string; children: ReactNode }) {
  return <div className="controller">
    <div className="controller-face">
      <header><b>Engine ECU</b><em>{status}</em></header>
      <div className="bank-label">{label}</div>
      {children}
    </div>
  </div>
}

export function Flash() {
  const scene = useScene(193)
  const t = scene.tick
  const { stage, label, progress, written, verified } = flashState(t)
  const confirm = stage === 2
  const saved = stage >= 4
  const done = stage === 6
  return <div ref={scene.ref} className="story" data-running={scene.running}>
    <div className="connected">
      <Window title="ECU Flasher" status="Simulator" scene={scene}>
        <div className="flash-dialog">
          <div className="identity"><b>ECU</b> Demo controller <strong>13.8 V</strong><em>Connected</em></div>
          <div className="native-row"><span>Target</span><b>CAN · ISO 15765</b><span>Mode</span><b>Changed blocks</b></div>
          <div className="rom-line"><b>ROM image</b><span>calibration_rev2.bin</span>
            <small>1 MiB</small><em>{stage ? 'Checksums OK' : 'Checking'}</em></div>
          <div className="operation">{['Identify ECU','Read ROM','Write ROM','Verify ECU'].map((v, i) =>
            <span key={v} data-lit={i === [0,2,2,1,2,3,3][stage]}>{v}</span>)}</div>
          <div className="journal">
            {phases.slice(Math.max(0, stage - 4), stage + 1).map(([at,, message]) =>
              <div key={at}><time>{(at / 10).toFixed(1)}s</time>{message}</div>)}
          </div>
          <div className="meter-label">{label}<span>{stage === 4 ? written + ' / 12 blocks' : stage === 5 ? verified + ' / 64 blocks' : Math.round(progress * 100) + '%'}</span></div>
          <div className="meter"><i style={{transform: 'scaleX(' + progress + ')'}} /></div>
          {confirm && <div className="confirmation">
            <b>Confirm Write ROM</b><p>calibration_rev2.bin · 12 changed blocks</p>
            <div>Operator confirmation <strong>{t > 42 ? 'Confirmed' : 'Required'}</strong></div>
            <span>Cancel</span><span data-lit={t >= 41}>Write ROM</span>
            <Pointer x={t > 32 ? 81 : 32} y={t > 32 ? 86 : 51} click={t === 42} />
          </div>}
        </div>
      </Window>
      <LinkBus label="CAN" detail={['Identify','Preflight','Waiting','Read ROM','Write ROM','Readback','Matched'][stage]}
        active={!confirm && !done} reverse={stage !== 4} />
      <Controller label="Flash · 1 MiB" status={done ? 'Verified' : 'Online'}>
        <div className="memory">{Array.from({length: flashSize}, (_, i) => {
          const index = editIndex.get(i) ?? -1
          const state = stage === 3 && i < Math.floor(progress * flashSize) ? 'read' : i < verified ? 'verified' : index < 0 ? '' : index < written ? 'written' : 'pending'
          return <i key={i} data-state={state} />
        })}</div>
        <div className="device-line">Changed blocks <strong>{done ? '12 verified' : written + ' / 12'}</strong></div>
        <div className="device-line">Read ROM <strong>{saved ? 'original.bin' : stage === 3 ? Math.round(progress * 100) + '%' : 'Ready'}</strong></div>
      </Controller>
    </div>
    <p className="caption">Simulated flash sequence. Actual writes require operator confirmation and can damage hardware.</p>
  </div>
}

export function LiveTune() {
  const scene = useScene(run.length - 1)
  const t = scene.tick
  const edited = t >= 40
  const synced = t >= syncTick
  const s = run[t]
  const start = traceStart(t)
  const cells = t < 16 ? emptyCells : t < 28 ? partialRegion : region
  const status = synced ? 'SYNCED' : edited ? 'PENDING' : 'LIVE'
  return <div ref={scene.ref} className="story" data-running={scene.running}>
    <div className="connected live-tune">
      <Controller label="RAM · Ignition timing" status={synced ? 'Synced' : 'Online'}>
        <div className="ram-cells" data-synced={synced}>
          {region.map(i => <span key={i}>{synced ? revision[i] : timingMap[i]}°</span>)}
        </div>
        <div className="device-line">RAM <strong>{synced ? 'Updated · +2°' : edited ? 'Writing...' : 'Original'}</strong></div>
        <div className="device-line">Flash <strong>Unchanged</strong></div>
      </Controller>
      <LinkBus label="CAN" detail={synced ? 'In sync' : edited ? 'RAM write' : 'Telemetry'} reverse={edited && !synced} />
      <Window title="ROM Calibration" status="Live tuning" scene={scene}>
        <div className="timing-dock">
          <div className="angle-value"><div>Spark advance
            <strong>{s.angle.toFixed(1)}° <small>BTDC</small></strong></div>
            <div className="graph-paper">
              <svg viewBox="0 0 65 100" preserveAspectRatio="none" aria-hidden="true">
                <polyline stroke="#65ecd4" points={run.slice(start,t + 1).map((sample,i) =>
                  [65 + start + i - t, 90 - (sample.angle - 18) * 8].join(',')).join(' ')} />
              </svg>
              {synced && t - syncTick < 65 && <i style={{right: (t - syncTick) / 65 * 100 + '%'}} />}
            </div>
          </div>
          <div className="live-map">
            <MapGrid ignition frame={t} track={run} values={edited ? revision : timingMap} selected={cells} edited={edited} badge={status} />
            <div className="edit-strip">{cells.length} cells selected <span>{s.rpm} rpm · {s.load}%</span><b>{edited ? '+2°' : 'BTDC'}</b></div>
            {t < 51 && <Pointer x={t < 8 ? 22 : t < 18 ? 62 : 78} y={t < 8 ? 82 : t < 18 ? 34 : 42} click={t === 16 || t === 40} />}
          </div>
        </div>
      </Window>
    </div>
    <p className="caption">Illustrative timing values. Live tuning requires compatible firmware and a supported ECU plugin. RAM changes are temporary.</p>
  </div>
}
