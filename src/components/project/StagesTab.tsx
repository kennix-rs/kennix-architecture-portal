import { ChevronDown, ChevronRight, Lock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { currentPhase, customerApprovalCompletes, isPhaseDone, isStepDone, PHASES, stepById, type Phase } from '../../lib/rules'
import { requirementsMissing } from '../../lib/checklist'
import { cn, formatDate } from '../../lib/utils'
import type { Project, StepId } from '../../types'
import { Missing } from '../arch'
import { Badge, Button } from '../ui'
import { CheckpointPanel, DiscussionPanel, PaymentPanel, VarianceNote } from './Panels'
import { StepForm, StepSummary } from './StepForm'

/**
 * The master process flow, one card per stage or checkpoint. The current one is open; done ones show
 * a frozen summary; later ones are locked until everything before them is done.
 */
export function StagesTab({ project, readOnly, onOpenRequirements, focusCurrent = false }: { project: Project; readOnly: boolean; onOpenRequirements: () => void; focusCurrent?: boolean }) {
  const current = currentPhase(project)
  const currentRef = useRef<HTMLElement>(null)
  // Opened from Approvals or a link to the stages: bring the current stage into view.
  useEffect(() => { if (focusCurrent) currentRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }) }, [focusCurrent])
  const [open, setOpen] = useState<Set<string>>(() => new Set(current ? [current.id] : []))
  const toggle = (id: string) => setOpen(value => { const next = new Set(value); if (next.has(id)) next.delete(id); else next.add(id); return next })
  return <div className="space-y-3">
    {PHASES.map(phase => {
      const done = isPhaseDone(project, phase)
      const isCurrent = current?.id === phase.id
      const locked = !done && !isCurrent
      const expanded = open.has(phase.id)
      return <section key={phase.id} ref={isCurrent ? currentRef : undefined} className={cn('phase-card scroll-mt-24', done && 'done', isCurrent && 'current', locked && 'locked', phase.checkpoint && 'checkpoint')} aria-label={`${phase.label}: ${phase.title}`}>
        <button type="button" className="phase-head" aria-expanded={expanded} onClick={() => toggle(phase.id)}>
          <span className="phase-num">{phase.checkpoint ? `CP${phase.label.slice(-1)}` : phase.label.replace('Stage ', '')}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">{phase.label} · {phase.team}</span>
            <strong className="mt-0.5 block text-sm text-slate-900">{phase.title}</strong>
          </span>
          <PhaseStatus project={project} phase={phase} done={done} isCurrent={isCurrent}/>
          {expanded ? <ChevronDown size={16} className="mt-1 shrink-0 text-slate-400"/> : <ChevronRight size={16} className="mt-1 shrink-0 text-slate-400"/>}
        </button>
        {expanded && <div className="border-t border-slate-100 px-4 pb-4 pt-3 sm:px-5">
          {locked ? <p className="flex items-center gap-2 text-xs text-slate-500"><Lock size={13}/> Opens once {current?.label ?? 'the earlier stages'} is done.</p>
            : phase.checkpoint ? <CheckpointPanel project={project} checkpoint={phase.checkpoint} readOnly={readOnly}/>
            : <div className="space-y-5">{phase.steps.map(step => <StepBody key={step} project={project} step={step} parallel={phase.steps.length > 1} readOnly={readOnly} onOpenRequirements={onOpenRequirements}/>)}</div>}
        </div>}
      </section>
    })}
  </div>
}

function PhaseStatus({ project, phase, done, isCurrent }: { project: Project; phase: Phase; done: boolean; isCurrent: boolean }) {
  if (done) {
    const at = phase.checkpoint ? project.checkpoints[phase.checkpoint]?.signedOff?.at : phase.steps.map(step => project.steps[step]?.completedAt ?? '').sort().at(-1)
    return <Badge tone="green" className="shrink-0">Done {formatDate(at, false)}</Badge>
  }
  if (!isCurrent) return <Badge tone="slate" className="shrink-0">Locked</Badge>
  if (phase.checkpoint && customerApprovalCompletes(project, phase.checkpoint)) return <Badge tone="amber" className="shrink-0">Customer approval</Badge>
  if (phase.checkpoint) return <Badge tone="amber" className="shrink-0">{project.checkpoints[phase.checkpoint]?.requested ? 'Awaiting sign-off' : 'Ask for sign-off'}</Badge>
  return <Badge tone="teal" className="shrink-0">In progress</Badge>
}

function StepBody({ project, step, parallel, readOnly, onOpenRequirements }: { project: Project; step: StepId; parallel: boolean; readOnly: boolean; onOpenRequirements: () => void }) {
  const def = stepById(step)
  const done = isStepDone(project, step)
  return <div className={cn(parallel && 'rounded-lg border border-slate-200 p-3 sm:p-4')}>
    {parallel && <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-slate-900">{def.code} · {def.title}</strong><span className="flex items-center gap-2 text-[11px] text-slate-500">{def.team}{done && <Badge tone="green">Done</Badge>}</span></div>}
    <p className="mb-3 text-xs leading-5 text-slate-600">{def.description}</p>
    {step === 's2' ? <div className="space-y-3">
      {done ? <p className="text-xs font-semibold text-green-700">Checklist complete. {Object.keys(project.requirements).length} answers recorded.</p> : <Missing items={requirementsMissing(project.requirements)}/>}
      <Button variant="secondary" size="sm" onClick={onOpenRequirements}>{done ? 'View the checklist' : 'Open the checklist'}</Button>
    </div>
      : step === 's12' ? <PaymentPanel project={project} readOnly={readOnly || done}/>
      : <>
        {step === 's6' && <div className="mb-4"><DiscussionPanel project={project} readOnly={readOnly || done}/></div>}
        {(step === 's9' || step === 's10') && <div className="mb-4"><VarianceNote project={project}/></div>}
        {done ? <StepSummary project={project} step={step}/> : <StepForm key={`${project.journeyId}-${step}`} project={project} step={step} readOnly={readOnly}/>}
      </>}
  </div>
}
