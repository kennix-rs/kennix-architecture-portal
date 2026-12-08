import { Link, useSearchParams } from 'react-router-dom'
import { RejectedCaseRows } from '../components/RejectedCases'
import { Badge, Card, EmptyState, PageHeader } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { awaitingSignOff, canSignOff, CHECKPOINT_RULES, currentPhase, quotationVariance, REJECTION_REMINDER_HOURS, rejectedCases, signOffBy } from '../lib/rules'
import { formatDate } from '../lib/utils'

/**
 * Checkpoints waiting for sign-off (Team Leads and the Head see what they can sign; architects their own
 * requests), and the rejected cases: checkpoints the customer asked to change (CRM corrections 2, item 15).
 */
export function ApprovalsPage() {
  const { user } = useAuth()
  const { projects, users } = useData()
  const [params, setParams] = useSearchParams()
  if (!user) return null
  const rejected = rejectedCases(projects, user)
  const view = params.get('view') === 'rejected' ? 'rejected' : 'sign-off'
  const waiting = projects.filter(project => awaitingSignOff(project))
  const ownerName = (id: string) => users.find(item => item.id === id)?.name ?? id
  const mine = user.role === 'architect' ? waiting.filter(project => project.architectId === user.id) : waiting
  return <>
    <PageHeader eyebrow="Approval checkpoints" title="Approvals" description={user.role === 'architect'
      ? 'Your sign-off requests. A Team Lead signs off your checkpoints; the Head of Architecture signs off a final quotation more than 20% away from the rough one.'
      : 'Checkpoints waiting for sign-off in your team. You can’t sign off your own projects; the Head of Architecture signs off a Team Lead’s projects and any final quotation more than 20% away from the rough one.'}/>
    <div className="tabs-list mb-4" role="tablist" aria-label="Approvals">
      <button role="tab" aria-selected={view === 'sign-off'} data-state={view === 'sign-off' ? 'active' : 'inactive'} className="tab-trigger" onClick={() => setParams({})}>Sign-off requests <span className="ml-1 text-[10px] font-bold">{mine.length}</span></button>
      <button role="tab" aria-selected={view === 'rejected'} data-state={view === 'rejected' ? 'active' : 'inactive'} className="tab-trigger" onClick={() => setParams({ view: 'rejected' })}>Rejected by customer {rejected.length > 0 && <span className="ml-1 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{rejected.length}</span>}</button>
    </div>
    {view === 'rejected' ? <Card className="overflow-hidden">
      <div className="section-title"><div><h2>Rejected cases</h2><p>The customer asked for changes. Make them and re-submit for approval; the architect and their Team Lead are reminded every {REJECTION_REMINDER_HOURS} working hours until then.</p></div></div>
      {rejected.length ? <RejectedCaseRows cases={rejected} ownerName={ownerName}/> : <EmptyState title="No rejected cases" description="When a customer asks for changes on a design or the final quotation, it shows here until the revised version is re-submitted."/>}
    </Card> : <Card>
      <div className="table-wrap"><table className="data-table">
        <thead><tr><th>Customer</th><th>Checkpoint</th><th>Requested</th><th>Architect</th><th>Signs off</th><th/></tr></thead>
        <tbody>{mine.map(project => {
          const phase = currentPhase(project)!
          const checkpoint = phase.checkpoint!
          const record = project.checkpoints[checkpoint]!
          const variance = checkpoint === 'cp3' ? quotationVariance(project) : null
          const yours = canSignOff(user, project, checkpoint, users)
          return <tr key={project.journeyId}>
            <td><strong className="block text-slate-800">{project.customer.name}</strong><span className="text-[10px] text-slate-500">{project.reference}</span></td>
            <td><strong className="block text-slate-800">{phase.label}: {phase.title}</strong><span className="text-[10px] text-slate-500">{CHECKPOINT_RULES[checkpoint].freezes}</span>{variance?.outside && <Badge tone="red" className="mt-1">Final {variance.percent > 0 ? '+' : ''}{variance.percent}% vs rough</Badge>}</td>
            <td>{formatDate(record.requested?.at)}<span className="block text-[10px] text-slate-500">{record.requested?.note}</span></td>
            <td>{ownerName(project.architectId)}</td>
            <td>{yours ? <Badge tone="teal">You</Badge> : <Badge tone="slate">{signOffBy(project, checkpoint, users) === 'head' ? 'Head of Architecture' : 'Team Lead'}</Badge>}</td>
            <td><Link to={`/projects/${project.journeyId}?tab=stages`}>{yours ? 'Review' : 'Open'}</Link></td>
          </tr>
        })}</tbody>
      </table></div>
      {mine.length === 0 && <EmptyState title="Nothing waiting" description="Checkpoint sign-off requests show here."/>}
    </Card>}
  </>
}
