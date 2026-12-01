import { Check, FileText } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { awaitingSignOff, currentPhase, estimateStatus, isPhaseDone, PHASES, stageLabel, type EstimateStatus } from '../lib/rules'
import { cn } from '../lib/utils'
import type { Estimate, Project } from '../types'
import { Badge } from './ui'

export function StageBadge({ project }: { project: Project }) {
  const phase = currentPhase(project)
  const tone = !phase ? 'green' : awaitingSignOff(project) ? 'amber' : phase.checkpoint ? 'orange' : 'teal'
  return <Badge tone={tone}>{stageLabel(project)}</Badge>
}

const ESTIMATE_TONES: Record<EstimateStatus, string> = {
  'Client requirement': 'blue', 'Quotation to upload': 'amber', 'With Sales to share': 'violet', 'Under negotiation': 'orange', 'Token awaited': 'green',
}

export function EstimateBadge({ estimate }: { estimate: Estimate }) {
  const status = estimateStatus(estimate)
  return <Badge tone={ESTIMATE_TONES[status]}>{status}</Badge>
}

/** Radio buttons styled as chips. */
export function ChoiceGroup<T extends string>({ name, options, value, onChange, disabled, label }: {
  name: string; options: readonly T[]; value: T | ''; onChange: (value: T) => void; disabled?: boolean; label: string
}) {
  return <div role="radiogroup" aria-label={label} className="choice-group">
    {options.map(option => <label key={option} className="choice">
      <input type="radio" name={name} value={option} checked={value === option} disabled={disabled} onChange={() => onChange(option)}/>
      {option}
    </label>)}
  </div>
}

export function Missing({ items, title = 'Still needed' }: { items: string[]; title?: string }) {
  if (!items.length) return null
  return <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
    <strong className="block">{title} ({items.length})</strong>
    <span className="mt-1 block leading-5">{items.join(' · ')}</span>
  </div>
}

export function Fact({ label, value }: { label: string; value: ReactNode }) {
  return <div className="min-w-0"><dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-slate-800">{value || '—'}</dd></div>
}

export function FileName({ name }: { name: string }) {
  if (!name) return <>—</>
  return <span className="inline-flex flex-wrap items-center gap-1.5">{name.split(/,\s*/).map(file => <span key={file} className="inline-flex items-center gap-1"><FileText size={13} className="shrink-0 text-teal-600"/>{file}</span>)}</span>
}

/** The 18 phases (14 stages and 4 checkpoints) as a strip; the current one is highlighted. */
export function PhaseStrip({ project }: { project: Project }) {
  const current = currentPhase(project)
  const strip = useRef<HTMLOListElement>(null)
  // On a phone the strip scrolls sideways: show the current stage, not stage 1.
  useEffect(() => {
    const list = strip.current
    const step = list?.querySelector<HTMLElement>('[aria-current=step]')
    if (list && step) list.scrollLeft = step.offsetLeft - list.offsetLeft - list.clientWidth / 2 + step.clientWidth / 2
  }, [current?.id])
  return <ol ref={strip} className="stage-strip" aria-label="Architecture stages">
    {PHASES.map(phase => {
      const done = isPhaseDone(project, phase)
      const isCurrent = current?.id === phase.id
      return <li key={phase.id} title={`${phase.label}: ${phase.title}`} className={cn('stage-step', done && 'done', isCurrent && 'current', phase.checkpoint && 'checkpoint')} aria-current={isCurrent ? 'step' : undefined}>
        {done && <Check size={12}/>}{phase.checkpoint ? `CP${phase.label.slice(-1)}` : phase.label.replace('Stage ', 'S')}
      </li>
    })}
  </ol>
}
