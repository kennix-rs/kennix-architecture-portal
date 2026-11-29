import { ChevronRight, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { StageBadge } from '../components/arch'
import { Card, EmptyState, PageHeader, Progress } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { awaitingSignOff, currentPhase, percentDone, phaseOpenedAt, PHASES, PIPELINE_GROUPS } from '../lib/rules'
import { canManage, cn, daysBetween, formatDate } from '../lib/utils'
import type { Project } from '../types'

const VIEWS = [
  { key: 'active', label: 'Active', test: (project: Project) => !project.handedOver },
  { key: 'sign-off', label: 'Awaiting sign-off', test: (project: Project) => !!awaitingSignOff(project) },
  { key: 'handed-over', label: 'Handed over to PM', test: (project: Project) => !!project.handedOver },
  { key: 'all', label: 'All', test: () => true },
] as const

export function ProjectsPage() {
  const { user } = useAuth()
  const { projects, users } = useData()
  const [params, setParams] = useSearchParams()
  const view = VIEWS.find(item => item.key === params.get('view')) ?? VIEWS[0]
  const phase = params.get('phase') ?? 'All'
  const group = params.get('group') ?? ''
  const owner = params.get('owner') ?? 'All'
  const search = params.get('search') ?? ''
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (!value || value === 'All' || value === 'active') next.delete(key)
    else next.set(key, value)
    if (key === 'phase') next.delete('group')
    setParams(next, { replace: true })
  }
  const query = search.trim().toLowerCase()
  const rows = projects.filter(project => {
    const at = currentPhase(project)
    return view.test(project)
      && (phase === 'All' || at?.id === phase)
      && (!group || at?.group === group)
      && (owner === 'All' || project.architectId === owner)
      && (!query || [project.journeyId, project.reference, project.customer.name, project.customer.mobile, project.customer.city, project.customer.location].some(value => value.toLowerCase().includes(query)))
  })
  const ownerName = (id: string) => users.find(item => item.id === id)?.name ?? id
  const team = users.filter(item => projects.some(project => project.architectId === item.id))

  return <>
    <PageHeader eyebrow="After the token" title="Projects" description="Journeys Sales handed over once the customer paid the token. Each one follows the 14 stages and 4 approval checkpoints of the KENNIX master process flow, up to the handover to Project Management."/>
    <div className="tabs-list mb-4" role="tablist" aria-label="Project views">
      {VIEWS.map(item => <button key={item.key} role="tab" aria-selected={item.key === view.key} data-state={item.key === view.key ? 'active' : 'inactive'} className="tab-trigger" onClick={() => set('view', item.key)}>
        {item.label} <span className="ml-1 rounded-full bg-slate-100 px-1.5 text-[10px] text-slate-600">{projects.filter(item.test).length}</span>
      </button>)}
    </div>
    <Card className="mb-4 p-4">
      <div className={cn('grid gap-3', canManage(user!.role) ? 'md:grid-cols-[1fr_260px_220px]' : 'md:grid-cols-[1fr_260px]')}>
        <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/><input className="input pl-9!" value={search} onChange={event => set('search', event.target.value)} placeholder="Search customer, project, Journey ID, city…" aria-label="Search projects"/></div>
        <select className="input" aria-label="Stage" value={phase} onChange={event => set('phase', event.target.value)}><option value="All">{group || 'All stages'}</option>{PHASES.map(item => <option key={item.id} value={item.id}>{item.label}: {item.title}</option>)}</select>
        {canManage(user!.role) && <select className="input" aria-label="Architect" value={owner} onChange={event => set('owner', event.target.value)}><option value="All">Every architect</option>{team.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>}
      </div>
      {group && <p className="mt-2 text-[11px] text-slate-500">Showing {group} ({PIPELINE_GROUPS.indexOf(group as never) + 1} of {PIPELINE_GROUPS.length} pipeline columns). <button type="button" className="font-bold text-teal-700" onClick={() => set('group', '')}>Show all stages</button></p>}
    </Card>
    <Card>
      <div className="table-wrap"><table className="data-table">
        <thead><tr><th>Customer</th><th>Project</th><th>Stage</th><th>In stage</th><th>Progress</th><th>Architect</th><th/></tr></thead>
        <tbody>{rows.map(project => {
          const at = currentPhase(project)
          return <tr key={project.journeyId}>
            <td><strong className="block text-slate-800">{project.customer.name}</strong><span className="text-[10px] text-slate-500">{project.customer.location}, {project.customer.city}</span></td>
            <td><Link to={`/projects/${project.journeyId}`}>{project.reference}</Link><span className="mt-0.5 block text-[10px] text-slate-500">{project.journeyId}</span></td>
            <td><StageBadge project={project}/><span className="mt-1 block max-w-[260px] text-[10px] text-slate-500">{at ? at.title : `Handed over ${formatDate(project.handedOver?.at, false)}`}</span></td>
            <td>{at ? `${daysBetween(phaseOpenedAt(project))} days` : '—'}</td>
            <td className="w-36"><Progress value={percentDone(project)}/><span className="mt-1 block text-[10px] text-slate-500">{percentDone(project)}%</span></td>
            <td>{ownerName(project.architectId)}</td>
            <td><Link to={`/projects/${project.journeyId}`} className="btn btn-ghost btn-icon" aria-label={`Open ${project.customer.name}`}><ChevronRight size={16}/></Link></td>
          </tr>
        })}</tbody>
      </table></div>
      {rows.length === 0 && <EmptyState title="No matching projects" description="Change the tab, stage or search to see more."/>}
    </Card>
  </>
}
