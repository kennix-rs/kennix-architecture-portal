import { BadgeIndianRupee, BellRing, CheckCircle2, CircleAlert, MessageSquarePlus, MessageSquareWarning, Send, ShieldCheck, Undo2, XCircle } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useData } from '../../contexts/DataContext'
import {
  canSignOff, CHECKPOINT_RULES, checkpointMissing, customerApprovalCompletes, needsCustomerApproval, openRejection, paymentSummary, quotationVariance, QUOTATION_TOLERANCE, readinessChecks, REJECTION_REMINDER_HOURS, signOffBy,
} from '../../lib/rules'
import { formatDate, formatINR, fromLocalInput, now, parseAmount, toLocalInput } from '../../lib/utils'
import { architectureService } from '../../services/architectureService'
import type { ApprovalMode, CheckpointId, CustomerRejection, Discussion, Project } from '../../types'
import { ChoiceGroup, Fact, Missing } from '../arch'
import { FileList, FileUpload } from '../files'
import { Badge, Button, Field } from '../ui'

const MODES: ApprovalMode[] = ['In person', 'Video call', 'WhatsApp', 'Email']

/** Rough (Sales) quotation against the final one; outside ±20% it needs the Head of Architecture at checkpoint 3. */
export function VarianceNote({ project }: { project: Project }) {
  const variance = quotationVariance(project)
  if (!variance) return null
  return <p className={`rounded-lg p-3 text-xs leading-5 ${variance.outside ? 'border border-red-200 bg-red-50 text-red-800' : 'bg-slate-50 text-slate-600'}`}>
    {variance.outside ? <CircleAlert size={14} className="mr-1 inline"/> : null}
    Final {formatINR(variance.final)} against the rough quotation {project.handover.quotation.number} of {formatINR(variance.rough)}: <strong>{variance.percent > 0 ? '+' : ''}{variance.percent}%</strong>
    {variance.outside ? `, more than the ±${QUOTATION_TOLERANCE}% the customer was told. Checkpoint 3 needs the Head of Architecture.` : `, within the ±${QUOTATION_TOLERANCE}% the customer was told.`}
  </p>
}

/** Stage 6: the discussions with the customer about the two designs. */
export function DiscussionPanel({ project, readOnly }: { project: Project; readOnly: boolean }) {
  const { user } = useAuth()
  const { run } = useData()
  const [preferred, setPreferred] = useState<Discussion['preferred']>('Undecided')
  const [changes, setChanges] = useState('')
  const designs = project.steps.s5?.data
  if (!user) return null
  return <div className="space-y-3">
    {designs && <p className="text-xs text-slate-600">Design A: <strong>{designs.aTitle}</strong> ({designs.aArea}) · Design B: <strong>{designs.bTitle}</strong> ({designs.bArea})</p>}
    {project.discussions.length === 0 ? <p className="text-xs text-slate-500">No discussions recorded yet.</p> : <div className="timeline">{project.discussions.map(item => <div key={item.id} className="timeline-item">
      <div className="flex flex-wrap items-center gap-2 text-[11px]"><Badge tone={item.preferred === 'Undecided' ? 'slate' : 'teal'}>{item.preferred}</Badge><span className="text-slate-400">{formatDate(item.at)} · {item.recordedBy}</span></div>
      <p className="mt-1 text-sm text-slate-700">{item.changes}</p>
    </div>)}</div>}
    {!readOnly && <div className="space-y-3 rounded-lg border border-slate-200 p-3">
      <span className="block text-xs font-semibold text-slate-700">Record a discussion</span>
      <ChoiceGroup label="Customer prefers" name={`pref-${project.journeyId}`} options={['Design A', 'Design B', 'Undecided'] as const} value={preferred} onChange={setPreferred}/>
      <Field label="What the customer said and the changes asked for" required><textarea value={changes} onChange={event => setChanges(event.target.value)}/></Field>
      <Button size="sm" variant="secondary" onClick={async () => { if (await run(() => architectureService.addDiscussion(project.journeyId, { preferred, changes }, user), 'Discussion recorded')) setChanges('') }}><MessageSquarePlus size={14}/> Add discussion</Button>
    </div>}
  </div>
}

/** Stage 12: 20% of the final quotation, split 10% frozen and 10% construction; the token counts towards it. */
export function PaymentPanel({ project, readOnly }: { project: Project; readOnly: boolean }) {
  const { user } = useAuth()
  const { run } = useData()
  const summary = paymentSummary(project)
  const [amount, setAmount] = useState(summary.balance ? String(summary.balance) : '')
  const [reference, setReference] = useState('')
  const [paidAt, setPaidAt] = useState('')
  if (!user) return null
  return <div className="space-y-4">
    <dl className="grid gap-4 sm:grid-cols-3">
      <Fact label="Final quotation" value={formatINR(summary.quotation)}/>
      <Fact label="Initial payment (20%)" value={formatINR(summary.due)}/>
      <Fact label="Still to collect" value={<span className={summary.balance ? 'text-red-700' : 'text-green-700'}>{formatINR(summary.balance)}</span>}/>
    </dl>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-lg border border-slate-200 p-3 text-xs"><strong className="block text-slate-800">10% frozen amount · {formatINR(summary.frozen)}</strong><span className="mt-1 block text-slate-500">Received {formatINR(summary.frozenPaid)}</span></div>
      <div className="rounded-lg border border-slate-200 p-3 text-xs"><strong className="block text-slate-800">10% construction process · {formatINR(summary.construction)}</strong><span className="mt-1 block text-slate-500">Received {formatINR(summary.constructionPaid)}</span></div>
    </div>
    <div className="overflow-hidden rounded-lg border border-slate-200 text-xs">
      <div className="flex justify-between gap-3 border-b border-slate-100 bg-slate-50 px-3 py-2"><span>Token paid to Sales ({project.handover.token.reference}, {formatDate(project.handover.token.paidAt, false)})</span><strong className="whitespace-nowrap">{formatINR(summary.token)}</strong></div>
      {project.payments.map(payment => <div key={payment.id} className="flex justify-between gap-3 border-b border-slate-100 px-3 py-2 last:border-0"><span>{payment.reference} · {formatDate(payment.paidAt, false)} · {payment.recordedBy}</span><strong className="whitespace-nowrap">{formatINR(payment.amount)}</strong></div>)}
    </div>
    <p className="text-[11px] text-slate-500">The token counts towards the 20% and is applied to the frozen amount first. Stage 12 is done when the full 20% is received.</p>
    {!readOnly && summary.balance > 0 && <div className="space-y-3 rounded-lg border border-slate-200 p-3">
      <span className="block text-xs font-semibold text-slate-700">Record a payment received by Finance & Accounts</span>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Amount (₹)" required hint={parseAmount(amount) ? formatINR(parseAmount(amount)) : undefined}><input inputMode="numeric" value={amount} onChange={event => setAmount(event.target.value)}/></Field>
        <Field label="Payment reference" required><input value={reference} onChange={event => setReference(event.target.value)} placeholder="UTR or receipt number"/></Field>
        <Field label="Received on" required><input type="date" value={paidAt ? paidAt.slice(0, 10) : ''} onChange={event => setPaidAt(event.target.value ? new Date(`${event.target.value}T12:00:00+05:30`).toISOString() : '')}/></Field>
      </div>
      <Button variant="gold" onClick={async () => { if (await run(() => architectureService.recordPayment(project.journeyId, { amount: parseAmount(amount), reference, paidAt }, user), 'Payment recorded')) { setReference(''); setPaidAt('') } }}><BadgeIndianRupee size={15}/> Record payment</Button>
    </div>}
  </div>
}

/** An approval checkpoint: customer approval (1 and 3), the architect's request, then sign-off or send back. */
export function CheckpointPanel({ project, checkpoint, readOnly }: { project: Project; checkpoint: CheckpointId; readOnly: boolean }) {
  const { user } = useAuth()
  const { users, run } = useData()
  const record = project.checkpoints[checkpoint]
  const [approvalAt, setApprovalAt] = useState('')
  const [mode, setMode] = useState<ApprovalMode>('In person')
  const [approvalNotes, setApprovalNotes] = useState('')
  const [note, setNote] = useState('')
  const [asking, setAsking] = useState(false)
  const [rejectedAt, setRejectedAt] = useState('')
  const [rejectMode, setRejectMode] = useState<ApprovalMode>('In person')
  const [reason, setReason] = useState('')
  const [files, setFiles] = useState('')
  const [resubmitNote, setResubmitNote] = useState('')
  if (!user) return null
  const rejection = openRejection(record)
  const hoursOpen = rejection ? Math.max(0, Math.floor((now().getTime() - new Date(rejection.at).getTime()) / 3_600_000)) : 0
  const signer = signOffBy(project, checkpoint, users) === 'head' ? 'the Head of Architecture' : 'a Team Lead'
  const mayDecide = canSignOff(user, project, checkpoint, users)
  const done = !!record?.signedOff
  const missing = checkpointMissing(project, checkpoint)
  // Checkpoints 1 and 3: the customer's approval completes it (CRM corrections, item 9).
  const customerCompletes = customerApprovalCompletes(project, checkpoint)

  return <div className="space-y-4">
    <p className="text-xs leading-5 text-slate-600">{CHECKPOINT_RULES[checkpoint].freezes} {customerCompletes
      ? 'The customer’s approval completes it: once it is recorded, the next stage opens. No internal sign-off is needed.'
      : needsCustomerApproval(checkpoint)
        ? `The final quotation is more than ±${QUOTATION_TOLERANCE}% away from the rough one, so after the customer’s approval ${signer} signs it off.`
        : `Signed off by ${signer}, not the project’s own architect.`}</p>
    {checkpoint === 'cp3' && <VarianceNote project={project}/>}
    {checkpoint === 'cp4' && <ul className="grid gap-2 sm:grid-cols-2">{readinessChecks(project).map(check => <li key={check.label} className="flex items-center gap-2 text-xs">{check.ok ? <CheckCircle2 size={14} className="text-green-600"/> : <XCircle size={14} className="text-red-500"/>}{check.label}</li>)}</ul>}

    {record?.rejections?.filter(item => item.resubmitted).map(item => <RejectionNote key={item.at} rejection={item}/>)}

    {rejection && <div className="space-y-3 rounded-lg border-2 border-red-300 bg-red-50 p-3" id="rejected-case">
      <RejectionNote rejection={rejection}/>
      <p className="flex items-start gap-1.5 text-[11px] leading-4 text-red-800"><BellRing size={13} className="mt-0.5 shrink-0"/>Open for {hoursOpen} hour{hoursOpen === 1 ? '' : 's'}. The architect and their Team Lead are reminded every {REJECTION_REMINDER_HOURS} working hours until the revised version is re-submitted; the reminders can’t be turned off.</p>
      {!readOnly && <div className="space-y-3 rounded-lg border border-red-200 bg-white p-3">
        <span className="block text-xs font-semibold text-slate-700">Re-submit the revised version for the customer’s approval</span>
        <div className="field" role="group" aria-labelledby={`resubmit-${checkpoint}-label`}>
          <span id={`resubmit-${checkpoint}-label`}>Revised drawings or documents<b aria-hidden="true"> *</b></span>
          <FileUpload id={`resubmit-${checkpoint}`} label="Revised drawings or documents" journeyId={project.journeyId} value={files} onChange={setFiles} accept="application/pdf,image/*,.dwg,.dxf,.xlsx,.xls,.docx,.doc"/>
          <small>The customer sees these files with your note. PDF, images, drawings, sheets or Word; up to 25 MB each.</small>
        </div>
        <Field label="What changed, for the customer" required><textarea value={resubmitNote} onChange={event => setResubmitNote(event.target.value)} placeholder="e.g. Kitchen enlarged to 14 × 12 ft; study moved to the first floor"/></Field>
        <Button variant="gold" onClick={async () => { if (await run(() => architectureService.resubmitToCustomer(project.journeyId, checkpoint, { note: resubmitNote, files }, user), 'Re-submitted to the customer')) { setFiles(''); setResubmitNote('') } }}><Send size={15}/> Re-submit for approval</Button>
      </div>}
    </div>}

    {needsCustomerApproval(checkpoint) && !rejection && !record?.customerApproval && !readOnly && !done && <div className="flex flex-wrap gap-2">
      <Button size="sm" variant={asking ? 'secondary' : 'ghost'} onClick={() => setAsking(false)} aria-pressed={!asking}><CheckCircle2 size={14}/> Customer approved</Button>
      <Button size="sm" variant={asking ? 'ghost' : 'secondary'} onClick={() => setAsking(true)} aria-pressed={asking}><MessageSquareWarning size={14}/> Customer asked for changes</Button>
    </div>}

    {needsCustomerApproval(checkpoint) && !rejection && asking && !record?.customerApproval && !readOnly && !done && <div className="space-y-3 rounded-lg border border-red-200 p-3">
      <span className="block text-xs font-semibold text-slate-700">Record the customer’s request for changes</span>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Asked on" required><input type="datetime-local" value={toLocalInput(rejectedAt)} onChange={event => setRejectedAt(fromLocalInput(event.target.value))}/></Field>
        <Field label="How" required><select value={rejectMode} onChange={event => setRejectMode(event.target.value as ApprovalMode)}>{MODES.map(item => <option key={item}>{item}</option>)}</select></Field>
      </div>
      <Field label="What the customer wants changed" required><textarea value={reason} onChange={event => setReason(event.target.value)}/></Field>
      <Button size="sm" variant="danger" onClick={async () => { if (await run(() => architectureService.recordCustomerRejection(project.journeyId, checkpoint, { at: rejectedAt, mode: rejectMode, reason }, user), 'Request for changes recorded')) { setReason(''); setAsking(false) } }}><MessageSquareWarning size={14}/> Record request for changes</Button>
    </div>}

    {needsCustomerApproval(checkpoint) && !rejection && !asking && (record?.customerApproval
      ? <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-xs text-green-900"><strong className="flex items-center gap-1.5"><CheckCircle2 size={14}/> Customer approved · {record.customerApproval.mode} · {formatDate(record.customerApproval.at)}</strong>{record.customerApproval.notes && <p className="mt-1">{record.customerApproval.notes}</p>}<span className="mt-1 block text-[10px] text-green-800">Recorded by {record.customerApproval.recordedBy}</span></div>
      : !readOnly && !done && <div className="space-y-3 rounded-lg border border-slate-200 p-3">
        <span className="block text-xs font-semibold text-slate-700">Record the customer’s approval</span>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Approved on" required><input type="datetime-local" value={toLocalInput(approvalAt)} onChange={event => setApprovalAt(fromLocalInput(event.target.value))}/></Field>
          <Field label="How" required><select value={mode} onChange={event => setMode(event.target.value as ApprovalMode)}>{MODES.map(item => <option key={item}>{item}</option>)}</select></Field>
        </div>
        <Field label="Notes"><textarea value={approvalNotes} onChange={event => setApprovalNotes(event.target.value)} placeholder={checkpoint === 'cp1' ? 'Which design and revision the customer approved' : 'The quotation and specifications the customer accepted'}/></Field>
        <Button size="sm" variant="secondary" onClick={() => run(() => architectureService.recordCustomerApproval(project.journeyId, checkpoint, { at: approvalAt, mode, notes: approvalNotes }, user), 'Customer approval recorded')}><CheckCircle2 size={14}/> Save approval</Button>
      </div>)}

    {record?.returns.map(item => <p key={item.at} className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900"><Undo2 size={13} className="mr-1 inline"/>Sent back by {item.by}, {formatDate(item.at)}: {item.reason}</p>)}

    {done ? (record!.signedOff!.byCustomer
        ? <p className="flex items-center gap-1.5 text-xs font-semibold text-green-700"><ShieldCheck size={15}/> Complete since {formatDate(record!.signedOff!.at)}: the customer’s approval is enough, so the next stage is open.</p>
        : <p className="flex items-center gap-1.5 text-xs font-semibold text-green-700"><ShieldCheck size={15}/> Signed off by {record!.signedOff!.by}, {formatDate(record!.signedOff!.at)}{record!.signedOff!.note ? `: ${record!.signedOff!.note}` : ''}</p>)
      : record?.requested ? <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
        <p className="text-xs text-amber-900"><strong>Waiting for {signer}</strong> since {formatDate(record.requested.at)} ({record.requested.by}){record.requested.note ? `: “${record.requested.note}”` : ''}</p>
        {mayDecide && !readOnly && <>
          <Field label="Note (needed to send back)"><textarea value={note} onChange={event => setNote(event.target.value)}/></Field>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => run(() => architectureService.signOff(project.journeyId, checkpoint, note, user), 'Checkpoint signed off')}><ShieldCheck size={15}/> Sign off</Button>
            <Button variant="secondary" onClick={async () => { if (await run(() => architectureService.sendBack(project.journeyId, checkpoint, note, user), 'Sent back to the architect')) setNote('') }}><Undo2 size={15}/> Send back</Button>
          </div>
        </>}
        {!mayDecide && user.role !== 'architect' && <p className="text-[11px] text-amber-800">{user.id === project.architectId ? 'This is your own project, so someone else signs it off.' : `Only ${signer} can sign this off.`}</p>}
      </div>
      : !readOnly && !customerCompletes && <div className="space-y-3">
        <Missing items={missing} title="Before asking for sign-off"/>
        <Field label="Note for the reviewer"><input value={note} onChange={event => setNote(event.target.value)} placeholder="What to look at"/></Field>
        <Button onClick={async () => { if (await run(() => architectureService.requestSignOff(project.journeyId, checkpoint, note, user), 'Sign-off requested')) setNote('') }}><Send size={15}/> Ask for sign-off</Button>
      </div>}
  </div>
}

/** One request for changes from the customer, and the architect's re-submission once made. */
function RejectionNote({ rejection }: { rejection: CustomerRejection }) {
  return <div className={`text-xs ${rejection.resubmitted ? 'rounded-lg bg-slate-50 p-3 text-slate-700' : 'text-red-900'}`}>
    <strong className="flex flex-wrap items-center gap-1.5"><MessageSquareWarning size={14}/> {rejection.by} asked for changes · {rejection.mode} · {formatDate(rejection.at)}{rejection.ticket ? ` · ${rejection.ticket}` : ''}</strong>
    <p className="mt-1">“{rejection.reason}”</p>
    <span className="mt-1 block text-[10px] opacity-80">Recorded by {rejection.recordedBy}</span>
    {rejection.resubmitted && <div className="mt-2 border-t border-slate-200 pt-2">
      <strong className="flex items-center gap-1.5 text-teal-800"><Send size={13}/> Re-submitted by {rejection.resubmitted.by}, {formatDate(rejection.resubmitted.at)}</strong>
      <p className="mt-1">{rejection.resubmitted.note}</p>
      <div className="mt-1"><FileList value={rejection.resubmitted.files}/></div>
    </div>}
  </div>
}
