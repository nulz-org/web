import type { ReactNode } from 'react'
import { LinkBus, Pointer, StatusFooter, Window } from './Demo'
import { StudioIcon } from './StudioIcon'
import { useScene } from './useScene'
import { edits, flashSize, flashState, phases } from './flash'
import { MapGrid, Title } from './Instruments'
import { region, revision, run, syncTick, timingMap, traceStart } from './timing'
import styles from './Showcase.module.css'

const editIndex = new Map(edits.map((cell, i) => [cell, i]))
const emptyCells: number[] = []
const partialRegion = region.slice(0, 2)
const stateTags = ['IDENTIFY', 'PREFLIGHT', 'CONFIRM', 'BACKUP', 'WRITING', 'VERIFYING', 'COMPLETE']

function Controller({
  label,
  status,
  children,
}: {
  label: string
  status: string
  children: ReactNode
}) {
  return (
    <div className={styles.controller}>
      <div className={styles.controllerFace} data-part="controller-face">
        <header>
          <b>Engine ECU</b>
          <em>{status}</em>
        </header>
        <div className={styles.bankLabel}>{label}</div>
        {children}
      </div>
    </div>
  )
}

export function Flash() {
  const [ref, scene] = useScene(193)
  const t = scene.tick
  const { stage, label, progress, written, verified } = flashState(t)
  const confirm = stage === 2
  const saved = stage >= 4
  const done = stage === 6
  const pct = Math.round(progress * 100)
  const meterText =
    stage === 4
      ? `${pct}% · blk ${written}/${edits.length}`
      : stage === 5
        ? `${pct}% · blk ${verified}/${flashSize}`
        : `${pct}%`
  return (
    <div ref={ref} className={styles.story} data-reveal="" data-running={scene.running}>
      <div className={`${styles.connected} ${styles.flash}`}>
        <Window title="ECU Flasher" status="Simulator" scene={scene} minWidth={590} minHeight={404}>
          <div className={styles.flashDialog}>
            <div className={styles.ecuStatusFrame}>
              <div className={styles.identity}>
                <b>ECU: Demo controller · 1 MiB</b>
                <strong>VBAT: 13.80 V</strong>
                <span className={styles.dialogBtn}>Connection Settings...</span>
              </div>
              <div className={styles.nativeRow}>
                <span>Target:</span>
                <b>
                  CAN · ISO 15765 (Simulator) <StudioIcon name="down" size={10} />
                </b>
              </div>
              <div className={styles.connSummary}>Adapter: In-memory simulator · UDS CAN</div>
            </div>
            <fieldset className={styles.romGroup}>
              <legend>ROM Image</legend>
              <div className={styles.romPathRow}>
                <span className={styles.pathField}>calibration_rev2.bin</span>
                <span className={styles.dialogBtn}>View Diff...</span>
                <span className={styles.dialogBtn}>Browse...</span>
              </div>
              <div className={styles.romAuditRow}>
                <span>1 MiB · SHA-256: 4F8A21C9</span>
                <em>Size: OK</em>
                <em data-ok={stage > 0 || undefined}>
                  {stage ? 'Checksums: OK (2/2)' : 'Checksums: Checking...'}
                </em>
              </div>
            </fieldset>
            <div className={styles.operation}>
              {['Identify ECU', 'Read ROM', 'Write ROM', 'Verify ECU'].map((v, i) => (
                <span key={v} data-lit={i === [0, 2, 2, 1, 2, 3, 3][stage]}>
                  {v}
                </span>
              ))}
            </div>
            <div className={styles.progressRow}>
              <strong className={styles.stateLabel}>State: {stateTags[stage]}</strong>
              <div className={styles.meter} aria-label={label}>
                <i style={{ transform: 'scaleX(' + progress + ')' }} />
                <span>{meterText}</span>
              </div>
              <span className={styles.dialogBtn} data-disabled={stage < 3 || done || undefined}>
                Abort
              </span>
              <span className={styles.dialogBtn}>Clear Log</span>
            </div>
            <div className={styles.journal}>
              {phases.slice(Math.max(0, stage - 4), stage + 1).map(([at, , message], idx) => {
                const tagIdx = Math.max(0, stage - 4) + idx
                return (
                  <div key={at}>
                    <time>[{stateTags[tagIdx]}]</time> {message}
                  </div>
                )
              })}
            </div>
            {confirm && (
              <div className={styles.confirmation}>
                <div className={styles.confirmHead}>Confirm Write ROM</div>
                <div className={styles.confirmBody}>
                  <div className={styles.confirmGrid}>
                    <span>Target ECU:</span>
                    <b>Demo controller · 1 MiB</b>
                    <span>ROM File:</span>
                    <b>calibration_rev2.bin (1 MiB, SHA-256: 4F8A21C9)</b>
                    <span>Checksums:</span>
                    <em>OK (2/2)</em>
                    <span>Battery:</span>
                    <b>13.80 V</b>
                    <span>Write Mode:</span>
                    <b className={styles.confirmCombo}>
                      Changed blocks only (12 blocks) <StudioIcon name="down" size={10} />
                    </b>
                  </div>
                  <p>
                    Do not disconnect the adapter or turn off ignition while flashing is in
                    progress.
                  </p>
                  <div className={styles.confirmBtns}>
                    <span className={styles.dialogBtn}>Cancel</span>
                    <span className={styles.dialogBtn} data-lit={t >= 41}>
                      Write ROM
                    </span>
                  </div>
                </div>
                <Pointer x={t > 32 ? 82 : 34} y={t > 32 ? 87 : 52} click={t === 42} />
              </div>
            )}
          </div>
        </Window>
        <LinkBus
          label="CAN"
          detail={
            ['Identify', 'Preflight', 'Waiting', 'Read ROM', 'Write ROM', 'Readback', 'Matched'][
              stage
            ]
          }
          active={!confirm && !done}
          reverse={stage !== 4}
        />
        <Controller label="Flash · 1 MiB" status={done ? 'Verified' : 'Online'}>
          <div className={styles.memory}>
            {Array.from({ length: flashSize }, (_, i) => {
              const index = editIndex.get(i) ?? -1
              const state =
                stage === 3 && i < Math.floor(progress * flashSize)
                  ? 'read'
                  : i < verified
                    ? 'verified'
                    : index < 0
                      ? ''
                      : index < written
                        ? 'written'
                        : 'pending'
              return <i key={i} data-state={state} />
            })}
          </div>
          <div className={styles.deviceLine}>
            Changed blocks <strong>{done ? '12 verified' : written + ' / 12'}</strong>
          </div>
          <div className={styles.deviceLine}>
            Read ROM{' '}
            <strong>
              {saved ? 'original.bin' : stage === 3 ? Math.round(progress * 100) + '%' : 'Ready'}
            </strong>
          </div>
        </Controller>
      </div>
      <p className={styles.caption}>
        Simulated flash sequence. Actual writes require operator confirmation and can damage
        hardware.
      </p>
    </div>
  )
}

export function LiveTune() {
  const [ref, scene] = useScene(run.length - 1)
  const t = scene.tick
  const edited = t >= 40
  const synced = t >= syncTick
  const s = run[t]
  const start = traceStart(t)
  const cells = t < 16 ? emptyCells : t < 28 ? partialRegion : region
  const status = synced ? 'SYNCED' : edited ? 'PENDING' : 'LIVE'
  const syncState = synced ? 'synced' : edited ? 'pending' : undefined
  return (
    <div ref={ref} className={styles.story} data-reveal="" data-running={scene.running}>
      <div className={`${styles.connected} ${styles.liveTune}`}>
        <Controller label="RAM · Ignition timing" status={synced ? 'Synced' : 'Online'}>
          <div className={styles.ramCells} data-part="ram-cells" data-synced={synced}>
            {region.map(i => (
              <span key={i}>{synced ? revision[i] : timingMap[i]}°</span>
            ))}
          </div>
          <div className={styles.deviceLine}>
            RAM <strong>{synced ? 'Updated · +2°' : edited ? 'Writing...' : 'Original'}</strong>
          </div>
          <div className={styles.deviceLine}>
            Flash <strong>Unchanged</strong>
          </div>
        </Controller>
        <LinkBus
          label="CAN"
          detail={synced ? 'In sync' : edited ? 'RAM write' : 'Telemetry'}
          reverse={edited && !synced}
        />
        <Window
          title="ROM Calibration"
          status="Live tuning"
          scene={scene}
          minWidth={590}
          minHeight={495}
        >
          <div className={styles.liveToolbar}>
            <span className={styles.livePill} data-state={status}>
              <i aria-hidden="true" />
              Live · {synced ? '1/8 RAM' : edited ? 'Syncing' : 'Armed'}
            </span>
            <span className={styles.romPill}>ROM · calibration_rev2.bin</span>
            <small>
              {cells.length} cells{edited ? ' · +2°' : ''}
            </small>
          </div>
          <div className={styles.timingDock}>
            <div className={styles.liveTopRow}>
              <div className={styles.angleCard}>
                <div className={styles.gaugeHead}>
                  <span>SPARK ADVANCE</span>
                  <i aria-hidden="true">
                    <StudioIcon name="down" size={9} />
                    <StudioIcon name="ellipsis" size={11} />
                  </i>
                </div>
                <div className={styles.angleReadout}>
                  <strong>{s.angle.toFixed(1)}°</strong>
                  <small>BTDC</small>
                </div>
                <svg
                  className={styles.traces}
                  viewBox="0 0 65 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <polyline
                    stroke="#38cccc"
                    points={run
                      .slice(start, t + 1)
                      .map((sample, i) =>
                        [65 + start + i - t, 90 - (sample.angle - 18) * 8].join(','),
                      )
                      .join(' ')}
                  />
                </svg>
              </div>
              <div className={styles.liveTraceCard}>
                <Title>Live Ignition Trace</Title>
                <div className={styles.traceLabels}>
                  <span style={{ color: '#38cccc' }}>
                    <i style={{ background: '#38cccc' }} aria-hidden="true" />
                    Spark advance <b>{s.angle.toFixed(1)}</b>
                  </span>
                  <small className={styles.plotUnits}>deg</small>
                </div>
                <div className={styles.plotBody}>
                  <div className={styles.yTicks} aria-hidden="true">
                    <span>28</span>
                    <span>23</span>
                    <span>18</span>
                  </div>
                  <div className={styles.graphPaper}>
                    <svg viewBox="0 0 65 100" preserveAspectRatio="none" aria-hidden="true">
                      <polyline
                        stroke="#38cccc"
                        points={run
                          .slice(start, t + 1)
                          .map((sample, i) =>
                            [65 + start + i - t, 90 - (sample.angle - 18) * 8].join(','),
                          )
                          .join(' ')}
                      />
                    </svg>
                    {synced && t - syncTick < 65 && (
                      <i
                        className={styles.syncMarker}
                        style={{ right: ((t - syncTick) / 65) * 100 + '%' }}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div className={styles.liveMap}>
              <MapGrid
                ignition
                frame={t}
                track={run}
                values={edited ? revision : timingMap}
                selected={cells}
                edited={edited}
                badge={status}
                syncState={syncState}
              />
              {t < 51 && (
                <Pointer
                  x={t < 8 ? 22 : t < 18 ? 62 : 78}
                  y={t < 8 ? 82 : t < 18 ? 38 : 46}
                  click={t === 16 || t === 40}
                />
              )}
            </div>
          </div>
          <StatusFooter
            badge="CAN"
            tone="ok"
            source="PCAN_USBBUS1"
            meta="500k"
            right={`${s.rpm} rpm · ${s.load}%`}
          />
        </Window>
      </div>
      <p className={styles.caption}>
        Illustrative timing values. Live tuning requires compatible firmware and a supported ECU
        plugin. RAM changes are temporary.
      </p>
    </div>
  )
}
