import { Link } from 'react-router-dom'
import { Avatar, Badge, Card, PageHeader } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { awaitingSignOff, currentPhase, needsQuotation, visibleOwnerIds } from '../lib/rules'
import { roleLabel } from '../lib/utils'

/** Team Leads see their team, the Head of Architecture everyone. */
export function TeamPage() {
  const { user } = useAuth()
  const { state, users } = useData()
  if (!state || !user) return null
  const team = users.filter(member => visibleOwnerIds(user, users).has(member.id))
  return <>
    <PageHeader eyebrow="Management" title="Team" description="Estimates and projects per architect."/>
    <Card><div className="table-wrap"><table className="data-table">
      <thead><tr><th>Person</th><th>Quotations to upload</th><th>Active projects</th><th>In design (stages 1–6)</th><th>Awaiting sign-off</th><th>Handed over to PM</th></tr></thead>
      <tbody>{team.map(member => {
        const projects = state.projects.filter(project => project.architectId === member.id)
        const active = projects.filter(project => !project.handedOver)
        const inDesign = active.filter(project => ['Handover & requirements', 'Site checks & feasibility', 'Design'].includes(currentPhase(project)?.group ?? ''))
        return <tr key={member.id}>
          <td><div className="person"><Avatar name={member.name} size="sm"/><div><strong>{member.name}</strong><span>{roleLabel(member.role)}</span></div></div></td>
          <td>{state.estimates.filter(estimate => estimate.architectId === member.id && needsQuotation(estimate)).length}</td>
          <td><Link to={`/projects?owner=${member.id}`}>{active.length}</Link></td>
          <td>{inDesign.length}</td>
          <td>{active.filter(project => awaitingSignOff(project)).length ? <Badge tone="amber">{active.filter(project => awaitingSignOff(project)).length}</Badge> : '—'}</td>
          <td>{projects.length - active.length}</td>
        </tr>
      })}</tbody>
    </table></div></Card>
  </>
}

export function ProfilePage() {
  const { user } = useAuth()
  const { users } = useData()
  if (!user) return null
  const manager = users.find(item => item.id === user.managerId)
  return <>
    <PageHeader eyebrow="Account" title="Profile & settings" description="Preview identity and Architecture access."/>
    <div className="grid gap-5 lg:grid-cols-[.7fr_1.3fr]">
      <Card className="p-6 text-center"><Avatar name={user.name} size="lg"/><h2 className="mt-4 text-lg font-bold text-slate-900">{user.name}</h2><p className="mt-1 text-xs text-slate-500">{user.title}</p><Badge tone="teal" className="mt-2">{roleLabel(user.role)}</Badge></Card>
      <Card className="p-6"><h2 className="text-sm font-bold text-slate-900">Access</h2><dl className="mt-4 space-y-3 text-sm">
        <Row label="Email" value={user.email}/>
        <Row label="Reports to" value={manager?.name ?? '—'}/>
        <Row label="Projects and estimates" value={user.role === 'architect' ? 'Your own' : user.role === 'team_lead' ? 'Your team' : 'All of Architecture'}/>
        <Row label="Sign off checkpoints" value={user.role === 'architect' ? 'No (Team Lead or Head)' : user.role === 'team_lead' ? 'Yes, not your own projects' : 'Yes, including Team Leads’ projects and quotations more than 20% off'}/>
        <Row label="Reassign" value={user.role === 'architect' ? 'No' : 'Yes'}/>
      </dl></Card>
    </div>
  </>
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3 border-b border-slate-100 pb-3 last:border-0"><dt className="text-slate-500">{label}</dt><dd className="text-right font-semibold text-slate-800">{value}</dd></div>
}
