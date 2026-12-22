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

const chapters: Chapter[] = [
  {
    id: 'flashing',
    label: 'ECU flashing',
    title: <>Read your ECU. <em>Write your tune.</em></>,
    description: 'Read the original ROM into Studio, edit the maps and write your changes back to a supported ECU.',
    demo: <Flash />,
  },
  {
    id: 'live',
    label: 'Live tuning',
    title: <>Change the map. <em>Watch the timing.</em></>,
    description: 'Edit the active ignition cells and watch spark advance change without a reflash.',
    demo: <LiveTune />,
  },
  {
    id: 'layouts',
    label: 'Workspace',
    title: <>Your channels. <em>Your layout.</em></>,
    description: 'Drag in gauges, resize plots and save a layout for each kind of drive.',
    demo: <LayoutDemo />,
  },
  {
    id: 'assistant',
    label: 'AI + MCP',
    title: <>Ask your assistant. <em>Watch Studio respond.</em></>,
    description: 'Build a dashboard, trace a dip to your ROM, review edits or send a CAN command with your confirmation.',
    demo: <Assistant />,
  },
  {
    id: 'adapters',
    label: 'Adapters',
    title: <>Connect with <em>the gear you have.</em></>,
    description: 'Log your ECU, wideband and GPS together with the adapters you already own.',
    demo: <Adapters />,
  },
  {
    id: 'overview',
    label: 'Overview',
    title: <>One workspace. <em>The whole toolkit.</em></>,
    description: 'Explore the tools in Studio and the capabilities available through ECU plugins.',
    demo: <Overview />,
  },
  {
    id: 'start',
    label: 'Get Studio',
    title: <>Open Studio. <em>Try a sample drive.</em></>,
    description: 'Try demo mode without an adapter, then add your ECU plugin.',
    demo: <div className="start">
      <div className="install">
        <Download />
      </div>
      <div className="resources">
        <a href={`${repository}#quick-start`}>Build from source <Icon name="external" size={13} /></a>
        <a href={`${repository}/blob/master/docs/plugins.md`}>Plugin guide <Icon name="external" size={13} /></a>
        <a href={studio.license}>License</a>
      </div>
    </div>,
  },
]

export default function Studio() {
  return <Session>
    <ProjectPage project={studio} brand={<img src="/studio-wordmark.png" alt={studio.name} width="1280" height="640" />}
      chapters={chapters} preview={<Workspace />}>
      <SignalField />
      <div className="headline">
        <h1 aria-label="ECU flashing, live tuning and log analysis in one workspace">
          <span className="benefits" aria-hidden="true">
            {['ECU flashing','Live tuning','Log analysis','ROM editing','AI assistance'].map(text => <b key={text}>{text}.</b>)}
          </span>
          <span>All in one</span><span>workspace.</span>
        </h1>
        <p>Record a pull, find the cells you hit and tune them live.</p>
        <div className="install">
          <Download />
          <small><a href={repository}>Free &amp; Open Source</a></small>
        </div>
      </div>
    </ProjectPage>
  </Session>
}
