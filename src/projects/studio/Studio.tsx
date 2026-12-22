import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { ProjectPage, type Chapter } from '../../layouts/ProjectPage'
import { Assistant, LayoutDemo } from './Scenes'
import { Flash, LiveTune } from './ECU'
import { Adapters, Overview } from './Overview'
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
        Read your ECU. <em>Write your tune.</em>
      </>
    ),
    description:
      'Read the original ROM into Studio, edit the maps and write your changes back to a supported ECU.',
    demo: <Flash />,
  },
  {
    id: 'live',
    label: 'Live tuning',
    title: (
      <>
        Change the map. <em>Watch the timing.</em>
      </>
    ),
    description: 'Edit the active ignition cells and watch spark advance change without a reflash.',
    demo: <LiveTune />,
  },
  {
    id: 'layouts',
    label: 'Workspace',
    title: (
      <>
        Your channels. <em>Your layout.</em>
      </>
    ),
    description: 'Drag in gauges, resize plots and save a layout for each kind of drive.',
    demo: <LayoutDemo />,
  },
  {
    id: 'assistant',
    label: 'AI + MCP',
    title: (
      <>
        Ask your assistant. <em>Watch Studio respond.</em>
      </>
    ),
    description:
      'Build a dashboard, trace a dip to your ROM, review edits or send a CAN command with your confirmation.',
    demo: <Assistant />,
  },
  {
    id: 'adapters',
    label: 'Adapters',
    title: (
      <>
        Connect with <em>the gear you have.</em>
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
        One workspace. <em>The whole toolkit.</em>
      </>
    ),
    description: 'Explore the tools in Studio and the capabilities available through ECU plugins.',
    demo: <Overview />,
  },
  {
    id: 'start',
    label: 'Get Studio',
    title: (
      <>
        Open Studio. <em>Try a sample drive.</em>
      </>
    ),
    description: 'Try demo mode without an adapter, then add your ECU plugin.',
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
        credit={
          <>
            Page design inspired by awesome{' '}
            <a href="https://stencil.so/tern" target="_blank" rel="noopener noreferrer">
              Tern <Icon name="external" size={12} />
            </a>
          </>
        }
      >
        <div className={styles.headline}>
          <h1 aria-label="ECU flashing, live tuning and log analysis in one workspace">
            <Benefits />
            <span>All in one</span>
            <span>workspace.</span>
          </h1>
          <p>
            Free, extensible, universal tool for editing calibrations, flashing ECUs, and recording
            and exploring logs.
          </p>
          <div className={styles.install}>
            <Download />
          </div>
        </div>
      </ProjectPage>
    </Session>
  )
}
