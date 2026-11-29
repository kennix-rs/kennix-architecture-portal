import { Link } from 'react-router-dom'
import { StageBadge } from '../components/arch'
import { Badge, PageHeader } from '../components/ui'
import { useData } from '../contexts/DataContext'
import { currentPhase, phaseOpenedAt, PIPELINE_GROUPS } from '../lib/rules'
import { daysBetween } from '../lib/utils'

/** One column per part of the master flow; each card shows the exact stage. */
export function PipelinePage() {
  const { projects, users } = useData()
  const ownerName = (id: string) => users.find(item => item.id === id)?.name ?? id
  const active = projects.filter(project => !project.handedOver)
  return <>
    <PageHeader eyebrow="Pipeline" title="Pipeline by stage" description="Active projects grouped by the part of the master process flow they are in. Checkpoints show whether sign-off is requested."/>
    <div className="kanban">
      {PIPELINE_GROUPS.map(group => {
        const items = active.filter(project => currentPhase(project)?.group === group)
        return <section key={group} className="kanban-col" aria-label={group}>
          <header><strong>{group}</strong><Badge tone="teal">{items.length}</Badge></header>
          {items.map(project => <Link key={project.journeyId} to={`/projects/${project.journeyId}`} className="kanban-card">
            <strong className="text-sm text-slate-900">{project.customer.name}</strong>
            <p className="mt-1 text-[11px] text-slate-500">{project.reference} · {project.customer.city}</p>
            <div className="mt-2"><StageBadge project={project}/></div>
            <p className="mt-2 text-[11px] text-slate-600">{currentPhase(project)?.title}</p>
            <p className="mt-1 text-[10px] font-semibold text-slate-400">{ownerName(project.architectId)} · {daysBetween(phaseOpenedAt(project))} days in stage</p>
          </Link>)}
          {items.length === 0 && <p className="p-4 text-center text-[11px] text-slate-400">No projects</p>}
        </section>
      })}
    </div>
  </>
}
