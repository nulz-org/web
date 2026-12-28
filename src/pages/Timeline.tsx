import { useEffect, useRef, useState } from 'react'
import { home } from '../projects'
import { timelineData, type TrackId } from '../timeline/data'
import { mountTimelineEngine, STATIONS, type TimelineEngineHandle } from '../timeline/engine'
import type { DisplayMode } from '../timeline/surface'
import styles from './Timeline.module.css'

const TRACK_BY_ID = Object.fromEntries(timelineData.tracks.map(t => [t.id, t])) as Record<
  TrackId,
  (typeof timelineData.tracks)[number]
>

const EVENT_BY_ID = Object.fromEntries(timelineData.events.map((e, idx) => [e.id, { ...e, idx }]))

export default function Timeline() {
  const [disp, setDisp] = useState<DisplayMode>('therm')
  const [playing, setPlaying] = useState(false)

  const rootRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const scrollDriverRef = useRef<HTMLDivElement>(null)
  const sceneDomRef = useRef<HTMLDivElement>(null)
  const stationRefs = useRef<Array<HTMLElement | null>>([])
  const engineRef = useRef<TimelineEngineHandle | null>(null)

  useEffect(() => {
    const rootEl = rootRef.current
    const viewportEl = viewportRef.current
    const canvas = canvasRef.current
    const scrollDriver = scrollDriverRef.current
    const sceneDom = sceneDomRef.current
    if (!rootEl || !viewportEl || !canvas || !scrollDriver || !sceneDom) return

    const params = new URLSearchParams(window.location.search)
    const dispParam = params.get('disp')
    const initDisp: DisplayMode =
      dispParam === 'therm' || dispParam === 'cvbs' || dispParam === 'na589' ? dispParam : 'therm'
    const stopRaw = params.get('stop')
    const initStop = stopRaw !== null && !Number.isNaN(Number(stopRaw)) ? Number(stopRaw) : null
    const noScrollInit = Boolean(params.get('noscr'))

    setDisp(initDisp)

    const els = STATIONS.map((_, i) => stationRefs.current[i]!).filter(Boolean)
    const handle = mountTimelineEngine({
      rootEl,
      viewportEl,
      canvas,
      scrollDriver,
      sceneDom,
      stationEls: els,
      initialDisp: initDisp,
      initialStop: initStop,
      noScrollInit,
      onPlayingChange: setPlaying,
      onDispChange: setDisp,
    })
    engineRef.current = handle
    return () => {
      handle.destroy()
      engineRef.current = null
    }
  }, [])

  function handleDisp(mode: DisplayMode) {
    setDisp(mode)
    engineRef.current?.setDisp(mode)
  }

  function handleTogglePlay() {
    const next = !playing
    setPlaying(next)
    engineRef.current?.setPlaying(next)
  }

  const totalCommits = timelineData.totals.commits.toLocaleString('en-US')
  const totalTokensB = (timelineData.totals.tokensTotal / 1e9).toFixed(1)
  const totalOutM = (timelineData.totals.tokensOutput / 1e6).toFixed(1)

  return (
    <div className={styles.root} ref={rootRef} data-theme="timeline" data-disp={disp}>
      <div className={styles.scrollDriver} ref={scrollDriverRef} />

      <div className={styles.viewport} ref={viewportRef}>
        <canvas
          ref={canvasRef}
          className={styles.stage}
          aria-label="Interactive nulz project chronograph"
        />
        <div className={styles.displayFx} aria-hidden="true" />
        <div className={styles.bootOverlay} aria-hidden="true">
          <div className={styles.bootBox}>
            <span className={styles.bootLabel}>
              <span className={styles.bootDot} />
              NULZ // CARRIER LOCK
            </span>
            <span className={styles.bootTrack}>
              <span className={styles.bootSweep} />
            </span>
          </div>
        </div>

        <div className={styles.sceneDom} ref={sceneDomRef}>
          {STATIONS.map(st => {
            if (st.key === 'intro') {
              return (
                <article
                  key={st.key}
                  ref={el => {
                    stationRefs.current[st.idx] = el
                  }}
                  className={styles.stationCopy}
                  onMouseEnter={() => engineRef.current?.setHoverIdx(st.idx)}
                  onMouseLeave={() => engineRef.current?.setHoverIdx(-1)}
                  onClick={() => engineRef.current?.scrollToStation(st.idx, false, true)}
                >
                  <div className={styles.stMeta}>
                    <div className={styles.stMetaLeft}>
                      <span className={styles.tagSolid}>
                        {timelineData.start} -&gt; {timelineData.end}
                      </span>
                      <span className={styles.tagWire}>
                        {totalCommits} COMMITS · {totalTokensB}B TOK · 6 CH
                      </span>
                    </div>
                    <span className={styles.tagDim}>00 / {timelineData.events.length}</span>
                  </div>
                  <h1 className={styles.stTitle}>
                    From a single SH7058 dump to the <em>nulz</em> ecosystem.
                  </h1>
                  <p className={styles.stDesc}>
                    Interactive chronograph built from git history, recovered head-unit archives,
                    and real AI token telemetry. Scroll to watch channels fork on stage while each
                    breakthrough locks onto its live instrument schematic.
                  </p>
                  <div className={styles.stFoot}>
                    <span className={styles.deskHint}>
                      SCROLL · <strong>[J/K]</strong> STEP · <strong>[SPACE]</strong> CRUISE ·{' '}
                      <strong>[D]</strong> DISP
                    </span>
                    <span className={styles.mobHint}>
                      SWIPE · DRAG LEFT RAIL · <strong>PLAY</strong>
                    </span>
                    <div className={styles.stLinks}>
                      <button
                        type="button"
                        className={`${styles.jumpBtn} ${styles.jumpPrimary}`}
                        onClick={ev => {
                          ev.stopPropagation()
                          engineRef.current?.scrollToStation(1)
                        }}
                      >
                        START TIMELINE -&gt;
                      </button>
                    </div>
                  </div>
                </article>
              )
            }

            if (st.key === 'finale') {
              return (
                <article
                  key={st.key}
                  ref={el => {
                    stationRefs.current[st.idx] = el
                  }}
                  className={styles.stationCopy}
                  onMouseEnter={() => engineRef.current?.setHoverIdx(st.idx)}
                  onMouseLeave={() => engineRef.current?.setHoverIdx(-1)}
                  onClick={() => engineRef.current?.scrollToStation(st.idx, false, true)}
                >
                  <div className={styles.stMeta}>
                    <div className={styles.stMetaLeft}>
                      <span className={styles.tagSolid}>{timelineData.end} · ACTIVE STATE</span>
                      <span className={styles.tagWire}>
                        {totalTokensB}B TOK · {totalOutM}M OUT ·{' '}
                        {timelineData.totals.sessions.toLocaleString('en-US')} SESSIONS
                      </span>
                    </div>
                    <span className={styles.tagDim}>END</span>
                  </div>
                  <h2 className={styles.stTitle}>
                    Six channels built from <em>one</em> bare-metal investigation.
                  </h2>
                  <div className={styles.endChips}>
                    <a
                      className={styles.eprod}
                      href="/studio/"
                      onClick={ev => ev.stopPropagation()}
                    >
                      <b>nulz studio</b>
                      <span>
                        {TRACK_BY_ID.studio.total} CMT ·{' '}
                        {timelineData.stats.studioTests.toLocaleString('en-US')} TESTS
                      </span>
                    </a>
                    <a className={styles.eprod} href="/vq/" onClick={ev => ev.stopPropagation()}>
                      <b>nulz vq</b>
                      <span>
                        {timelineData.stats.vqLayouts} LAYOUTS · {timelineData.stats.vqRoms} ROMS
                      </span>
                    </a>
                    <a className={styles.eprod} href="/08it/" onClick={ev => ev.stopPropagation()}>
                      <b>nulz 08it</b>
                      <span>50 HZ MFD · SH-4 ASM</span>
                    </a>
                    <a className={styles.eprod} href="/kb/" onClick={ev => ev.stopPropagation()}>
                      <b>nulz kb</b>
                      <span>{timelineData.stats.kbCards} CARDS · PAGERANK</span>
                    </a>
                  </div>
                  <div className={styles.stFoot}>
                    <span>
                      MIX{' '}
                      {timelineData.modelMix.map((m, idx) => (
                        <span key={m.short}>
                          {idx > 0 ? ' · ' : ''}
                          <strong>
                            {m.short} {Math.round(m.sharePct)}%
                          </strong>
                        </span>
                      ))}
                    </span>
                    <div className={styles.stLinks}>
                      <button
                        type="button"
                        className={`${styles.jumpBtn} ${styles.mobStep}`}
                        aria-label="Previous milestone"
                        onClick={ev => {
                          ev.stopPropagation()
                          engineRef.current?.stepStation(-1)
                        }}
                      >
                        &lt;- PREV
                      </button>
                      <button
                        type="button"
                        className={`${styles.jumpBtn} ${styles.jumpPrimary}`}
                        onClick={ev => {
                          ev.stopPropagation()
                          engineRef.current?.scrollToStation(0)
                        }}
                      >
                        ^ REPLAY FROM JUL 14
                      </button>
                    </div>
                  </div>
                </article>
              )
            }

            const e = st.event!
            const tr = TRACK_BY_ID[e.track]
            const up = timelineData.links
              .filter(([, b]) => b === e.id)
              .map(([a]) => EVENT_BY_ID[a])
              .filter(Boolean)
            const dn = timelineData.links
              .filter(([a]) => a === e.id)
              .map(([, b]) => EVENT_BY_ID[b])
              .filter(Boolean)

            return (
              <article
                key={st.key}
                ref={el => {
                  stationRefs.current[st.idx] = el
                }}
                className={styles.stationCopy}
                onMouseEnter={() => engineRef.current?.setHoverIdx(st.idx)}
                onMouseLeave={() => engineRef.current?.setHoverIdx(-1)}
                onClick={() => engineRef.current?.scrollToStation(st.idx, false, true)}
              >
                <div className={styles.stMeta}>
                  <div className={styles.stMetaLeft}>
                    <span className={styles.tagSolid}>{tr.code}</span>
                    <span className={styles.tagWire}>{e.date}</span>
                    <span className={styles.tagWire}>{e.kind}</span>
                    <span className={styles.tagEra}>{e.fact}</span>
                  </div>
                  <span className={styles.tagDim}>
                    {String(st.idx).padStart(2, '0')} / {timelineData.events.length}
                  </span>
                </div>
                <h2 className={styles.stTitle}>{e.title}</h2>
                <p className={styles.stDesc}>{e.desc}</p>
                <div className={styles.stFoot}>
                  <span>
                    CUM <strong>{e.cumTokB.toFixed(2)}B TOK</strong> · AI <strong>{e.model}</strong>{' '}
                    · CH <strong>{tr.total} CMT</strong>
                  </span>
                  <div className={styles.stLinks}>
                    <button
                      type="button"
                      className={`${styles.jumpBtn} ${styles.mobStep}`}
                      aria-label="Previous milestone"
                      onClick={ev => {
                        ev.stopPropagation()
                        engineRef.current?.stepStation(-1)
                      }}
                    >
                      &lt;- PREV
                    </button>
                    <button
                      type="button"
                      className={`${styles.jumpBtn} ${styles.mobStep}`}
                      aria-label="Next milestone"
                      onClick={ev => {
                        ev.stopPropagation()
                        engineRef.current?.stepStation(1)
                      }}
                    >
                      NEXT -&gt;
                    </button>
                    {up.map(u => (
                      <button
                        key={`up-${u.id}`}
                        type="button"
                        className={`${styles.jumpBtn} ${styles.deskLink}`}
                        onClick={ev => {
                          ev.stopPropagation()
                          engineRef.current?.scrollToStation(u.idx + 1)
                        }}
                      >
                        &lt;- {u.short}
                      </button>
                    ))}
                    {dn.map(d => (
                      <button
                        key={`dn-${d.id}`}
                        type="button"
                        className={`${styles.jumpBtn} ${styles.deskLink}`}
                        onClick={ev => {
                          ev.stopPropagation()
                          engineRef.current?.scrollToStation(d.idx + 1)
                        }}
                      >
                        {d.short} -&gt;
                      </button>
                    ))}
                  </div>
                </div>
              </article>
            )
          })}
        </div>

        <div className={styles.topHud} data-hud="true">
          <a href={home} className={styles.backLink}>
            &lt;- HOME
          </a>
          <button
            type="button"
            className={styles.playBtn}
            data-active={String(playing)}
            onClick={handleTogglePlay}
          >
            {playing ? (
              'PAUSE'
            ) : (
              <>
                PLAY<span className={styles.playFull}> CRUISE</span>
              </>
            )}
          </button>
          <div className={styles.reg} role="group" aria-label="Display mode">
            <span className={styles.regKey}>DISP</span>
            {(['therm', 'cvbs', 'na589'] as const).map(mode => (
              <button
                key={mode}
                type="button"
                className={styles.regBtn}
                data-active={String(disp === mode)}
                onClick={() => handleDisp(mode)}
              >
                {mode === 'na589' ? 'NA-589' : mode.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
