// Lazy route: the .kiro files are bundled as text at build time (?raw), so this chunk stays out of the entry bundle.
import { Link } from 'react-router-dom'
import { useMeta } from '../lib/useMeta'
import requirements from '../../.kiro/specs/homestead/requirements.md?raw'
import design from '../../.kiro/specs/homestead/design.md?raw'
import tasks from '../../.kiro/specs/homestead/tasks.md?raw'
import product from '../../.kiro/steering/product.md?raw'
import designRules from '../../.kiro/steering/design.md?raw'
import tech from '../../.kiro/steering/tech.md?raw'
import hook from '../../.kiro/hooks/spec-task-build.kiro.hook?raw'

type Doc = { path: string; text: string; note: string }
const groups: { id: string; title: string; intro: string; docs: Doc[] }[] = [
  {
    id: 'specs', title: 'Specs',
    intro: 'The plan the app was built from: user stories with acceptance criteria, the design, and the numbered task list that was ticked off as work landed.',
    docs: [
      { path: '.kiro/specs/homestead/requirements.md', text: requirements, note: 'User stories and acceptance criteria' },
      { path: '.kiro/specs/homestead/design.md', text: design, note: 'Architecture, data model and security design' },
      { path: '.kiro/specs/homestead/tasks.md', text: tasks, note: 'Build order, ticked as each task landed' },
    ],
  },
  {
    id: 'steering', title: 'Steering',
    intro: 'Standing rules that were loaded into every Kiro session, so voice, design and stack choices stayed consistent.',
    docs: [
      { path: '.kiro/steering/product.md', text: product, note: 'Product voice and scope' },
      { path: '.kiro/steering/design.md', text: designRules, note: 'Design rules' },
      { path: '.kiro/steering/tech.md', text: tech, note: 'Stack conventions' },
    ],
  },
  {
    id: 'hook', title: 'Hook',
    intro: 'Runs when tasks.md is edited: if a task was just ticked, the agent runs the build and reports the result.',
    docs: [{ path: '.kiro/hooks/spec-task-build.kiro.hook', text: hook, note: 'Build check on spec task completion' }],
  },
]

export default function BuiltWithKiro() {
  useMeta('Built with Kiro · Homestead', 'The Kiro specs, steering files and hook this app was built from, shown as plain text.')
  return (
    <section className="mx-auto max-w-3xl px-4 py-10"><div className="hs-crumb-strip mb-4" aria-hidden="true" />
      <h1 className="t-h1 uppercase">Built with Kiro</h1>
      <p className="t-prose mt-2">Homestead was planned and built with Kiro. These are the real files from the repository's <code>.kiro</code> folder, copied into this page when the site was built. Nothing here is edited for display.</p>
      <ul className="mt-4 flex flex-wrap gap-3" aria-label="Jump to a section">
        {groups.map((g) => <li key={g.id}><a href={`#${g.id}`} className="btn btn-paper">{g.title}</a></li>)}
        <li><Link to="/" className="btn btn-paper">Home</Link></li>
      </ul>
      {groups.map((g) => (
        <section key={g.id} id={g.id} className="mt-10 scroll-mt-4" aria-labelledby={`${g.id}-h`}>
          <h2 id={`${g.id}-h`} className="t-h2 uppercase">{g.title}</h2>
          <p className="mt-1">{g.intro}</p>
          <div className="mt-4 space-y-4">
            {g.docs.map((d) => (
              <details key={d.path} className="card p-4">
                <summary className="min-h-11 cursor-pointer font-bold">{d.note} <span className="block break-all text-sm font-normal">{d.path}</span></summary>
                <pre tabIndex={0} aria-label={`Contents of ${d.path}`} className="mt-3 max-h-[28rem] overflow-auto whitespace-pre-wrap break-words rounded-chunk border-[3px] border-ink bg-paper p-3 text-xs">{d.text}</pre>
              </details>
            ))}
          </div>
        </section>
      ))}
    </section>
  )
}
