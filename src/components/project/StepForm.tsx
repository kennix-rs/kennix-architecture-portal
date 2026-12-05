import { CheckCircle2, Save } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useData } from '../../contexts/DataContext'
import { stepBlocker, stepById, stepMissing, type StepField } from '../../lib/rules'
import { cn, formatDate, formatINR, fromLocalInput, parseAmount, toLocalInput } from '../../lib/utils'
import { architectureService } from '../../services/architectureService'
import type { Project, StepId } from '../../types'
import { Fact, FileName, Missing } from '../arch'
import { FileUpload } from '../files'
import { Button, Field } from '../ui'

/** Values to start an empty stage with: what earlier stages or Sales already know. */
export function stepDefaults(project: Project, step: StepId): Record<string, string> {
  const suffix = project.journeyId.slice(-6)
  switch (step) {
    case 's1': return { callAt: project.handover.handoverCallAt, attendees: 'Customer, architect and Sales' }
    case 's10': return { number: `FQ-${suffix}`, amount: project.steps.s9?.data.amount ?? '', specification: project.sales.packageType }
    case 's11': return { number: `TPA-${suffix}`, contractor: project.steps.s9?.data.contractor ?? '' }
    case 's14': return { contractor: project.steps.s11?.data.contractor ?? '' }
    default: return {}
  }
}

export function formatValue(field: StepField, value: string) {
  if (!value) return '—'
  if (field.kind === 'datetime') return formatDate(value)
  if (field.kind === 'date') return formatDate(value, false)
  if (field.kind === 'amount') return formatINR(parseAmount(value))
  if (field.kind === 'file') return <FileName name={value}/>
  return value
}

/** A done stage: its answers, read-only. */
export function StepSummary({ project, step }: { project: Project; step: StepId }) {
  const record = project.steps[step]
  const def = stepById(step)
  if (!record) return null
  return <div>
    <dl className="grid gap-4 sm:grid-cols-2">
      {def.fields.filter(field => record.data[field.key]).map(field => <div key={field.key} className={field.kind === 'textarea' ? 'sm:col-span-2' : ''}><Fact label={field.label} value={formatValue(field, record.data[field.key])}/></div>)}
    </dl>
    {record.completedAt && <p className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-green-700"><CheckCircle2 size={13}/> Done {formatDate(record.completedAt)} · {record.completedBy}</p>}
  </div>
}

/** The form for one open stage: save the answers as a draft, or mark the stage done (frozen after). */
export function StepForm({ project, step, readOnly }: { project: Project; step: StepId; readOnly: boolean }) {
  const { user } = useAuth()
  const { run, projectManagers } = useData()
  const def = stepById(step)
  const [values, setValues] = useState<Record<string, string>>(() => ({ ...stepDefaults(project, step), ...project.steps[step]?.data }))
  if (!user) return null
  const set = (key: string, value: string) => setValues(current => ({ ...current, [key]: value }))
  const missing = stepMissing(project, step, values)
  const blocker = stepBlocker(step, values)
  const id = (field: StepField) => `${step}-${field.key}`

  return <div className="space-y-4">
    <fieldset disabled={readOnly} className="grid gap-3 sm:grid-cols-2">
      {def.fields.map(field => <div key={field.key} className={cn(field.kind === 'textarea' && 'sm:col-span-2')}>
        {field.kind === 'file' ? <div className="field" role="group" aria-labelledby={`${id(field)}-label`}>
          <span id={`${id(field)}-label`}>{field.label}{field.required && <b aria-hidden="true"> *</b>}</span>
          <FileUpload id={id(field)} label={field.label} journeyId={project.journeyId} value={values[field.key] ?? ''} onChange={value => set(field.key, value)} accept="application/pdf,image/*,.dwg,.dxf,.xlsx,.xls,.docx,.doc" disabled={readOnly}/>
          <small>{field.hint ? `${field.hint}. ` : ''}PDF, images, drawings, sheets or Word; up to 25 MB each.</small>
        </div> : <Field label={field.label} required={field.required} hint={field.hint}>
          {field.kind === 'textarea' ? <textarea id={id(field)} value={values[field.key] ?? ''} placeholder={field.placeholder} onChange={event => set(field.key, event.target.value)}/>
            : field.kind === 'project-manager' ? <select id={id(field)} value={values[field.key] ?? ''} onChange={event => set(field.key, event.target.value)}><option value="">Choose…</option>{[...new Set([...projectManagers, ...(values[field.key] ? [values[field.key]] : [])])].map(name => <option key={name}>{name}</option>)}</select>
            : field.kind === 'select' ? <select id={id(field)} value={values[field.key] ?? ''} onChange={event => set(field.key, event.target.value)}><option value="">Choose…</option>{field.options!.map(option => <option key={option}>{option}</option>)}</select>
            : field.kind === 'datetime' ? <input id={id(field)} type="datetime-local" value={toLocalInput(values[field.key])} onChange={event => set(field.key, fromLocalInput(event.target.value))}/>
            : field.kind === 'date' ? <input id={id(field)} type="date" value={values[field.key] ?? ''} onChange={event => set(field.key, event.target.value)}/>
            : <input id={id(field)} inputMode={field.kind === 'amount' ? 'numeric' : undefined} value={values[field.key] ?? ''} placeholder={field.placeholder} onChange={event => set(field.key, event.target.value)}/>}
        </Field>}
        {field.kind === 'amount' && parseAmount(values[field.key]) > 0 && <p className="mt-1 text-[11px] text-slate-500">{formatINR(parseAmount(values[field.key]))}</p>}
      </div>)}
    </fieldset>
    {!readOnly && <>
      {blocker && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{blocker}</div>}
      <Missing items={missing}/>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => run(() => architectureService.saveStep(project.journeyId, step, values, user), `Stage ${def.code} saved`)}><Save size={15}/> Save draft</Button>
        <Button onClick={() => run(() => architectureService.completeStep(project.journeyId, step, values, user), `Stage ${def.code} done`)}><CheckCircle2 size={15}/> Mark stage {def.code} done</Button>
      </div>
      {project.steps[step]?.savedAt && <p className="text-[11px] text-slate-400">Draft saved {formatDate(project.steps[step]!.savedAt)}</p>}
    </>}
  </div>
}
