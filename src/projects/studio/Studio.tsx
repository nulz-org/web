import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { ProjectPage, type Chapter } from '../../layouts/ProjectPage'
import { Assistant, LayoutDemo } from './Scenes'
import { Flash, LiveTune } from './ECU'
import { Adapters, Overview } from './Overview'
import { RomBuilder } from './RomBuilder'
import { Download } from './Download'
import { SignalField } from './SignalField'
import { Session } from './Session'
import { Workspace } from './Workbench'
import { repository, studio } from './product'
import { useScrollMotion } from './scroll'
import styles from './Studio.module.css'

const chapters: Chapter[] = [
  {
    id: 'flashing',
    label: 'ECU flashing',
    title: (
      <>
        Read, write and <em>verify ROMs.</em>
      </>
    ),
    description:
      'Studio runs preflight checks, backs up the original ROM and verifies the write by reading it back.',
    demo: <Flash />,
  },
  {
    id: 'live',
    label: 'Live tuning',
    title: (
      <>
        Live <em>calibration.</em>
      </>
    ),
    description: 'Apply calibration changes directly to RAM and monitor their effect in real time.',
    demo: <LiveTune />,
  },
  {
    id: 'rom-builder',
    label: 'ROM builder',
    title: (
      <>
        Build custom <em>ROMs.</em>
      </>
    ),
    description:
      'Inspect a base binary, pick modular plugin features against live Flash and RAM budgets, and hand off directly to the editor or flasher.',
    demo: <RomBuilder />,
  },
  {
    id: 'layouts',
    label: 'Workspace',
    title: (
      <>
        Configurable <em>dashboards.</em>
      </>
    ),
    description: 'Arrange gauges, plots and channel tables into reusable dashboard layouts.',
    demo: <LayoutDemo />,
  },
  {
    id: 'assistant',
    label: 'AI assistant',
    title: (
      <>
        Built-in <em>AI agent.</em>
      </>
    ),
    description:
      'Connect Claude Code, Codex, Cursor, Antigravity, OpenCode, or Kimi to 45+ local MCP tools to build dashboards, correlate logs with maps, run diagnostics, and review ROM edits.',
    demo: <Assistant />,
  },
  {
    id: 'adapters',
    label: 'Adapters',
    title: (
      <>
        Hardware <em>interfaces.</em>
      </>
    ),
    description: 'Log your ECU, wideband and GPS together with the adapters you already own.',
    demo: <Adapters />,
  },
  {
    id: 'overview',
    label: 'Overview',
    title: (
      <>
        Tools and <em>plugins.</em>
      </>
    ),
    description:
      'Write an external plugin with nulz-studio-sdk for a reverse-engineered OEM ECU, proprietary controllers (Link, MoTeC), or open-source ECUs (rusEFI, MegaSquirt, Speeduino).',
    demo: <Overview />,
  },
  {
    id: 'start',
    label: 'Get Studio',
    title: (
      <>
        Try <em>demo mode.</em>
      </>
    ),
    description: 'Explore Studio with simulated telemetry. No vehicle or adapter required.',
    demo: (
      <div className={styles.start}>
        <div className={styles.install}>
          <Download />
        </div>
        <div className={styles.resources}>
          <a href={`${repository}#quick-start`} target="_blank" rel="noopener noreferrer">
            Build from source <Icon name="external" size={13} />
          </a>
          <a
            href={`${repository}/blob/master/docs/plugins.md`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Plugin guide <Icon name="external" size={13} />
          </a>
          <a href={studio.license} target="_blank" rel="noopener noreferrer">
            License
          </a>
        </div>
      </div>
    ),
  },
]

const benefits = ['ECU flashing', 'Live tuning', 'Log analysis', 'ROM editing', 'AI assistance']

function Benefits() {
  const ref = useRef<HTMLSpanElement>(null)
  const [running, setRunning] = useState(true)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setRunning(entry.isIntersecting))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return (
    <span ref={ref} className={styles.benefits} aria-hidden="true" data-running={running}>
      {benefits.map(text => (
        <b key={text}>{text}.</b>
      ))}
    </span>
  )
}

export default function Studio() {
  const rootRef = useRef<HTMLDivElement>(null)
  const reelRef = useRef<HTMLDivElement>(null)
  useScrollMotion(rootRef, reelRef)
  return (
    <Session>
      <ProjectPage
        rootRef={rootRef}
        reelRef={reelRef}
        project={studio}
        backdrop={<SignalField />}
        brand={
          <img
            src={studio.logo}
            alt={studio.name}
            width="1166"
            height="146"
            fetchPriority="high"
            decoding="async"
          />
        }
        chapters={chapters}
        preview={<Workspace />}
      >
        <div className={styles.headline}>
          <h1 aria-label="ECU flashing, live tuning and log analysis in one workspace">
            <Benefits />
            <span>All in one</span>
            <span>workspace.</span>
          </h1>
          <p>
            Extensible desktop ECU workbench for macOS, Windows, and Linux. Plug in a
            reverse-engineered OEM ECU or any standalone controller.
          </p>
          <div className={styles.install}>
            <Download />
          </div>
        </div>
      </ProjectPage>
    </Session>
  )
}
