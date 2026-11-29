import * as Tabs from '@radix-ui/react-tabs'
import { ArrowLeft, Lock, MessageSquarePlus, UserRoundCog } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { Fact, FileName, PhaseStrip, StageBadge } from '../components/arch'
import { VarianceNote } from '../components/project/Panels'
import { RequirementsTab } from '../components/project/RequirementsTab'
import { StagesTab } from '../components/project/StagesTab'
import { ReassignDialog } from '../components/ReassignDialog'
import { CustomerCard, SalesBriefCard } from '../components/SalesBrief'
import { Badge, Button, Card, Field, Progress } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { currentPhase, finalQuotation, paymentSummary, percentDone, phaseOpenedAt } from '../lib/rules'
import { canManage, daysBetween, formatDate, formatINR } from '../lib/utils'
import { architectureService } from '../services/architectureService'
import type { Project } from '../types'

const TABS = ['overview', 'requirements', 'stages', 'notes'] as const
type Tab = typeof TABS[number]

export function ProjectDetailPage() {
  const { journeyId } = useParams()
  const { user } = useAuth()
  const { state, projects, users, run } = useData()
  const [params, setParams] = useSearchParams()
  const [comment, setComment] = useState('')
  const [reassignOpen, setReassignOpen] = useState(false)
  const project = projects.find(item => item.journeyId === journeyId)
  if (!user || !state) return null
  if (!project) return <Navigate to="/projects" replace/>
  const readOnly = !!project.handedOver
  const phase = currentPhase(project)
  const fallback: Tab = readOnly ? 'overview' : phase?.id === 'p2' ? 'requirements' : 'stages'
  const tab = (TABS as readonly string[]).includes(params.get('tab') ?? '') ? params.get('tab') as Tab : fallback
  const setTab = (value: string) => setParams(value === fallback ? {} : { tab: value }, { replace: true })
  const architect = users.find(item => item.id === project.architectId)?.name ?? project.architectId

  return <>
    <Link to="/projects" className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800"><ArrowLeft size={14}/> Projects</Link>
    <Card className="mb-5 overflow-hidden">
      <div className="bg-gradient-to-r from-[#10243e] to-[#17395f] p-5 text-white sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div>
            <div className="flex flex-wrap gap-2"><Badge tone="teal">{project.reference}</Badge><StageBadge project={project}/><Badge tone="slate">{project.sales.packageType}</Badge></div>
            <h1 className="mt-3 text-2xl font-bold">{project.customer.name}</h1>
            <p className="mt-1 text-sm text-slate-300">{project.journeyId} · {project.customer.mobile} · {project.customer.location}, {project.customer.city}</p>
          </div>
          {!readOnly && canManage(user.role) && <Button variant="secondary" onClick={() => setReassignOpen(true)}><UserRoundCog size={15}/> Reassign</Button>}
        </div>
        <dl className="mt-5 grid gap-4 border-t border-white/10 pt-4 text-xs sm:grid-cols-2 lg:grid-cols-4 [&_dd]:text-white [&_dt]:text-slate-400">
          <Fact label="Architect" value={architect}/>
          <Fact label="Now" value={phase ? `${phase.label}: ${phase.title}` : `Handed over to ${project.handedOver?.projectManager}`}/>
          <Fact label="In this stage" value={phase ? `${daysBetween(phaseOpenedAt(project))} days` : formatDate(project.handedOver?.at, false)}/>
          <Fact label="From Sales" value={`${formatDate(project.receivedAt, false)} · ${project.handover.owner}`}/>
        </dl>
      </div>
      <div className="p-4">
        <PhaseStrip project={project}/>
        <div className="mt-3 flex items-center gap-3"><div className="flex-1"><Progress value={percentDone(project)}/></div><span className="text-[11px] font-semibold text-slate-500">{percentDone(project)}% of the flow</span></div>
        {readOnly && <p className="mt-3 flex items-center gap-2 rounded-lg bg-green-50 p-3 text-xs text-green-800"><Lock size={14}/>Handed over to the Project Management team ({project.handedOver!.projectManager}) on {formatDate(project.handedOver!.at)}. This project is read-only here.</p>}
      </div>
    </Card>

    <Tabs.Root value={tab} onValueChange={setTab}>
      <Tabs.List className="tabs-list" aria-label="Project sections">
        <Tabs.Trigger className="tab-trigger" value="overview">Overview</Tabs.Trigger>
        <Tabs.Trigger className="tab-trigger" value="requirements">Requirements</Tabs.Trigger>
        <Tabs.Trigger className="tab-trigger" value="stages">Stages & approvals</Tabs.Trigger>
        <Tabs.Trigger className="tab-trigger" value="notes">Notes & activity ({project.comments.length})</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="overview" className="tab-content"><Overview project={project}/></Tabs.Content>
      <Tabs.Content value="requirements" className="tab-content"><RequirementsTab key={`${project.journeyId}-${project.steps.s2?.completedAt ?? ''}`} project={project} readOnly={readOnly}/></Tabs.Content>
      <Tabs.Content value="stages" className="tab-content"><StagesTab key={`${project.journeyId}-${phase?.id ?? 'done'}`}project={project} readOnly={readOnly} focusCurrent={params.get('tab') === 'stages'} onOpenRequirements={() => setTab('requirements')}/></Tabs.Content>
      <Tabs.Content value="notes" className="tab-content">
        <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
          <Card>
            <div className="section-title"><div><h2>Team notes</h2><p>Architecture team only, oldest first</p></div></div>
            <div className="timeline p-5">{project.comments.map(entry => <div key={entry.id} className="timeline-item">
              <div className="flex flex-wrap items-center gap-2 text-[11px]"><strong className="text-slate-800">{entry.author}</strong><span className="text-slate-400">{formatDate(entry.createdAt)}</span></div>
              <p className="mt-1 text-sm text-slate-700">{entry.text}</p>
            </div>)}</div>
            {!readOnly && <div className="border-t border-slate-100 p-4">
              <Field label="Add a note"><textarea value={comment} onChange={event => setComment(event.target.value)} placeholder="For the team: decisions, follow-ups, what the customer said"/></Field>
              <Button className="mt-3" variant="secondary" onClick={async () => { if (await run(() => architectureService.addComment(project.journeyId, comment, user), 'Note added')) setComment('') }}><MessageSquarePlus size={15}/> Add note</Button>
            </div>}
          </Card>
          <Card><div className="section-title"><div><h2>Activity</h2><p>Every change, newest first</p></div></div><div className="timeline p-5">{project.activities.map(item => <div key={item.id} className="timeline-item"><strong className="text-xs text-slate-900">{item.type}</strong><p className="mt-0.5 text-xs text-slate-600">{item.description}</p><span className="text-[10px] text-slate-400">{item.actor} · {formatDate(item.createdAt)}</span></div>)}</div></Card>
        </div>
      </Tabs.Content>
    </Tabs.Root>
    {reassignOpen && <ReassignDialog kind="project" journeyId={project.journeyId} architectId={project.architectId} open={reassignOpen} onOpenChange={setReassignOpen}/>}
  </>
}

function Overview({ project }: { project: Project }) {
  const h = project.handover
  const payment = paymentSummary(project)
  const final = finalQuotation(project)
  return <div className="grid gap-5 lg:grid-cols-2">
    <div className="space-y-5">
      <Card className="p-5">
        <h2 className="text-sm font-bold text-slate-900">Handover from Sales</h2>
        <p className="mt-1 text-xs text-slate-500">{h.reference} · {h.owner}</p>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <Fact label="Rough quotation (±20%)" value={`${h.quotation.number} · ${formatINR(h.quotation.amount)}`}/>
          <Fact label="Attachment" value={<FileName name={h.quotation.fileName}/>}/>
          <Fact label="Token paid" value={`${formatINR(h.token.amount)} · ${formatDate(h.token.paidAt, false)}`}/>
          <Fact label="Payment reference" value={h.token.reference}/>
          <Fact label="Handover call" value={formatDate(h.handoverCallAt)}/>
          <Fact label="Project reference" value={project.reference}/>
        </dl>
      </Card>
      <Card className="p-5">
        <h2 className="text-sm font-bold text-slate-900">Quotation and payment</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <Fact label="Final quotation" value={final ? formatINR(final) : 'At stage 10'}/>
          <Fact label="Initial payment (20%)" value={final ? `${formatINR(payment.received)} of ${formatINR(payment.due)} received` : 'At stage 12'}/>
        </dl>
        <div className="mt-4"><VarianceNote project={project}/></div>
      </Card>
      <CustomerCard customer={project.customer}/>
    </div>
    <SalesBriefCard brief={project.sales} owner={h.owner}/>
  </div>
}
