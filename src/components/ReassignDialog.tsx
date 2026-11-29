import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { visibleOwnerIds } from '../lib/rules'
import { architectureService } from '../services/architectureService'
import { Button, Field, Modal } from './ui'

export function ReassignDialog({ kind, journeyId, architectId, open, onOpenChange }: { kind: 'project' | 'estimate'; journeyId: string; architectId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { user } = useAuth()
  const { users, run } = useData()
  const team = user ? users.filter(item => visibleOwnerIds(user, users).has(item.id) && item.id !== architectId) : []
  const [target, setTarget] = useState(team[0]?.id ?? '')
  const [reason, setReason] = useState('')
  if (!user) return null
  return <Modal open={open} onOpenChange={onOpenChange} title={kind === 'project' ? 'Reassign project' : 'Reassign estimate'} description="Moves it to another architect in your team."
    footer={<><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={async () => { if (await run(() => architectureService.reassign(kind, journeyId, target, reason, user), 'Reassigned')) onOpenChange(false) }}>Reassign</Button></>}>
    <div className="grid gap-3">
      <Field label="Architect" required><select value={target} onChange={event => setTarget(event.target.value)}>{team.map(item => <option key={item.id} value={item.id}>{item.name} · {item.title}</option>)}</select></Field>
      <Field label="Reason" required><textarea value={reason} onChange={event => setReason(event.target.value)}/></Field>
    </div>
  </Modal>
}
