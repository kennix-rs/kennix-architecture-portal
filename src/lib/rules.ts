/**
 * Architecture rules shared by the service (which enforces them) and the screens (which explain them).
 * The flow is the "KENNIX – Master Process Flow" from the Architecture CRM page: 14 stages, two of
 * them with parallel parts (3A/3B, 7A/7B), and 4 approval checkpoints. A project moves forward only:
 * a stage opens once everything before it is done, and a done stage is frozen.
 */
import { CHECKLIST_ITEMS, requirementsMissing } from './checklist'
import { formatINR, now, parseAmount } from './utils'
import type {
  ArchitectureState, CheckpointId, CheckpointRecord, CustomerRejection, Estimate, PackageType, PhaseId, Project, StepId, User,
} from '../types'

// --- Phases --------------------------------------------------------------------------------------

export interface Phase {
  id: PhaseId
  /** "Stage 3" or "Checkpoint 1". */
  label: string
  title: string
  /** Who does the work, as the master flow says. */
  team: string
  steps: StepId[]
  checkpoint?: CheckpointId
  /** Pipeline column it belongs to. */
  group: PipelineGroup
}

export type PipelineGroup = 'Handover & requirements' | 'Site checks & feasibility' | 'Design' | 'Engineering' | 'Costing & agreement' | 'Payment & approvals' | 'Project Management handover'

export const PHASES: Phase[] = [
  { id: 'p1', label: 'Stage 1', title: 'Sales to Architecture & CRM handover', team: 'Sales → Architecture & CRM', steps: ['s1'], group: 'Handover & requirements' },
  { id: 'p2', label: 'Stage 2', title: 'Detailed customer requirement gathering', team: 'Architecture & CRM Team', steps: ['s2'], group: 'Handover & requirements' },
  { id: 'p3', label: 'Stage 3', title: 'Land document verification · Soil testing & land survey', team: 'Legal Team · Contractor / Technical Consultants', steps: ['s3a', 's3b'], group: 'Site checks & feasibility' },
  { id: 'p4', label: 'Stage 4', title: 'Technical feasibility assessment', team: 'Architecture & Engineering Team', steps: ['s4'], group: 'Site checks & feasibility' },
  { id: 'p5', label: 'Stage 5', title: 'Preparation of two architectural designs', team: 'Architecture Team', steps: ['s5'], group: 'Design' },
  { id: 'p6', label: 'Stage 6', title: 'Customer discussion & design modifications', team: 'Architecture & CRM Team', steps: ['s6'], group: 'Design' },
  { id: 'cp1', label: 'Checkpoint 1', title: 'Architectural plan approval & freeze', team: 'Customer · Architecture Team Lead', steps: [], checkpoint: 'cp1', group: 'Design' },
  { id: 'p7', label: 'Stage 7', title: 'Structural design · MEP design', team: 'Structural Engineer · MEP Team', steps: ['s7a', 's7b'], group: 'Engineering' },
  { id: 'p8', label: 'Stage 8', title: 'Integrated design coordination', team: 'Architecture, Structural & MEP Teams', steps: ['s8'], group: 'Engineering' },
  { id: 'cp2', label: 'Checkpoint 2', title: 'Structural & integrated design freeze', team: 'Architecture Team Lead', steps: [], checkpoint: 'cp2', group: 'Engineering' },
  { id: 'p9', label: 'Stage 9', title: 'BOQ & final construction cost estimation', team: 'Contractor / Estimation Team', steps: ['s9'], group: 'Costing & agreement' },
  { id: 'p10', label: 'Stage 10', title: 'Final quotation discussion', team: 'Architecture & CRM Team', steps: ['s10'], group: 'Costing & agreement' },
  { id: 'cp3', label: 'Checkpoint 3', title: 'Final quotation, specifications & plan freeze', team: 'Customer · Architecture Team Lead', steps: [], checkpoint: 'cp3', group: 'Costing & agreement' },
  { id: 'p11', label: 'Stage 11', title: 'Tri-party agreement', team: 'Customer / Contractor / KENNIX', steps: ['s11'], group: 'Costing & agreement' },
  { id: 'p12', label: 'Stage 12', title: 'Initial payment collection (20%)', team: 'Finance & Accounts Team', steps: ['s12'], group: 'Payment & approvals' },
  { id: 'p13', label: 'Stage 13', title: 'Statutory approvals & GFC drawings', team: 'Architecture, Engineering & Liaison Teams', steps: ['s13'], group: 'Payment & approvals' },
  { id: 'cp4', label: 'Checkpoint 4', title: 'Construction readiness verification', team: 'Architecture Team Lead', steps: [], checkpoint: 'cp4', group: 'Payment & approvals' },
  { id: 'p14', label: 'Stage 14', title: 'Handover to Project Management team', team: 'Architect, Contractor & Project Manager', steps: ['s14'], group: 'Project Management handover' },
]

export const PIPELINE_GROUPS: PipelineGroup[] = ['Handover & requirements', 'Site checks & feasibility', 'Design', 'Engineering', 'Costing & agreement', 'Payment & approvals', 'Project Management handover']

export const phaseById = (id: PhaseId) => PHASES.find(phase => phase.id === id)!

// --- Stage fields ------------------------------------------------------------------------------

/** 'project-manager' is a choice of the Project Management team's project managers. */
export type FieldKind = 'text' | 'textarea' | 'amount' | 'date' | 'datetime' | 'select' | 'file' | 'project-manager'

export interface StepField {
  key: string
  label: string
  kind: FieldKind
  required?: boolean
  options?: readonly string[]
  hint?: string
  placeholder?: string
  /** Values that can't move the project on (e.g. land documents with issues). */
  blocking?: readonly string[]
  blockingMessage?: string
}

export interface StepDef {
  id: StepId
  /** "3A", "12"… */
  code: string
  title: string
  team: string
  description: string
  fields: StepField[]
}

const RESULTS = ['Clear', 'Clear with remarks', 'Issues found'] as const
export const PACKAGES: PackageType[] = ['Basic', 'Standard', 'Luxury', 'Ultra Luxury']

export const STEPS: StepDef[] = [
  { id: 's1', code: '1', title: 'Sales to Architecture & CRM handover', team: 'Sales → Architecture & CRM', description: 'Customer profile, initial requirements and commitments, taken over on the handover call with the customer, the architect and Sales.', fields: [
    { key: 'callAt', label: 'Handover call held on', kind: 'datetime', required: true },
    { key: 'attendees', label: 'On the call', kind: 'select', options: ['Customer, architect and Sales', 'Architect and Sales only'], required: true },
    { key: 'commitments', label: 'Commitments Sales made to the customer', kind: 'textarea', required: true, placeholder: 'Package, inclusions, timelines or discounts promised' },
    { key: 'profile', label: 'Customer profile notes', kind: 'textarea', placeholder: 'Who the customer is, how they like to be contacted, who decides' },
  ] },
  { id: 's2', code: '2', title: 'Detailed customer requirement gathering', team: 'Architecture & CRM Team', description: 'Budget, land documents, lifestyle and design preferences: the requirement checklist, sections A–I.', fields: [] },
  { id: 's3a', code: '3A', title: 'Land document verification', team: 'Legal Team', description: 'Ownership documents, sale deed, layout approval and any disputes checked by the Legal team.', fields: [
    { key: 'verifiedBy', label: 'Verified by (Legal team)', kind: 'text', required: true, placeholder: 'Name of the advocate or Legal team member' },
    { key: 'documents', label: 'Documents verified', kind: 'file', required: true, hint: 'Sale deed, title search, layout approval' },
    { key: 'result', label: 'Result', kind: 'select', options: RESULTS, required: true, blocking: ['Issues found'], blockingMessage: 'Land documents have issues: resolve them with the Legal team before moving on' },
    { key: 'remarks', label: 'Remarks', kind: 'textarea' },
  ] },
  { id: 's3b', code: '3B', title: 'Soil testing & land survey', team: 'Contractor / Technical Consultants', description: 'Geotechnical soil report and the plot survey drawing.', fields: [
    { key: 'consultant', label: 'Done by', kind: 'text', required: true, placeholder: 'Contractor or consultant firm' },
    { key: 'soilReport', label: 'Soil test (geotechnical) report', kind: 'file', required: true },
    { key: 'survey', label: 'Land survey drawing', kind: 'file', required: true },
    { key: 'bearing', label: 'Safe bearing capacity', kind: 'text', placeholder: 'e.g. 18 t/m²' },
    { key: 'result', label: 'Result', kind: 'select', options: RESULTS, required: true, blocking: ['Issues found'], blockingMessage: 'The soil test or survey found issues: resolve them before moving on' },
    { key: 'remarks', label: 'Remarks', kind: 'textarea' },
  ] },
  { id: 's4', code: '4', title: 'Technical feasibility assessment', team: 'Architecture & Engineering Team', description: 'FSI, setbacks, building regulations and site limitations.', fields: [
    { key: 'fsi', label: 'Permissible FSI / FAR', kind: 'text', required: true, placeholder: 'e.g. 1.75' },
    { key: 'setbacks', label: 'Setbacks', kind: 'text', required: true, placeholder: 'Front 3 m · Rear 2 m · Sides 1.5 m' },
    { key: 'maxFloors', label: 'Floors allowed', kind: 'select', options: ['G', 'G+1', 'G+2', 'G+3', 'G+4'], required: true },
    { key: 'regulations', label: 'Building regulations that apply', kind: 'textarea', required: true, placeholder: 'Authority, height limit, ground coverage, parking norms' },
    { key: 'limitations', label: 'Site limitations', kind: 'textarea', placeholder: 'Levels, trees, overhead lines, neighbouring structures' },
    { key: 'feasible', label: 'Feasibility', kind: 'select', options: ['Feasible', 'Feasible with changes', 'Not feasible'], required: true, blocking: ['Not feasible'], blockingMessage: 'The project is not feasible as planned: discuss it with the customer and Sales first' },
  ] },
  { id: 's5', code: '5', title: 'Preparation of two architectural designs', team: 'Architecture Team', description: 'Two design options, each with floor plans and a preliminary elevation, for the customer to choose from.', fields: [
    { key: 'aTitle', label: 'Design A: name', kind: 'text', required: true, placeholder: 'e.g. Courtyard plan' },
    { key: 'aArea', label: 'Design A: built-up area', kind: 'text', required: true, placeholder: 'e.g. 2,850 sq ft' },
    { key: 'aPlan', label: 'Design A: floor plans', kind: 'file', required: true },
    { key: 'aElevation', label: 'Design A: preliminary elevation', kind: 'file', required: true },
    { key: 'bTitle', label: 'Design B: name', kind: 'text', required: true, placeholder: 'e.g. Linear plan' },
    { key: 'bArea', label: 'Design B: built-up area', kind: 'text', required: true },
    { key: 'bPlan', label: 'Design B: floor plans', kind: 'file', required: true },
    { key: 'bElevation', label: 'Design B: preliminary elevation', kind: 'file', required: true },
    { key: 'notes', label: 'Notes on the two options', kind: 'textarea' },
  ] },
  { id: 's6', code: '6', title: 'Customer discussion & design modifications', team: 'Architecture & CRM Team', description: 'Discuss both designs with the customer, record each discussion and the changes asked for, and agree on one design.', fields: [
    { key: 'chosen', label: 'Design the customer chose', kind: 'select', options: ['Design A', 'Design B'], required: true },
    { key: 'revision', label: 'Final revision', kind: 'file', required: true, hint: 'Floor plans and elevation with the agreed changes' },
    { key: 'agreed', label: 'Agreed changes', kind: 'textarea', required: true },
  ] },
  { id: 's7a', code: '7A', title: 'Structural design', team: 'Structural Engineer', description: 'Foundation, columns, beams and slabs.', fields: [
    { key: 'engineer', label: 'Structural engineer', kind: 'text', required: true },
    { key: 'foundation', label: 'Foundation type', kind: 'text', required: true, placeholder: 'e.g. Isolated footings at 1.8 m' },
    { key: 'drawings', label: 'Structural drawings', kind: 'file', required: true, hint: 'Foundation, column, beam and slab drawings' },
    { key: 'notes', label: 'Notes', kind: 'textarea' },
  ] },
  { id: 's7b', code: '7B', title: 'MEP design', team: 'MEP Team', description: 'Electrical, plumbing and mechanical services.', fields: [
    { key: 'consultant', label: 'MEP consultant', kind: 'text', required: true },
    { key: 'electrical', label: 'Electrical layout', kind: 'file', required: true },
    { key: 'plumbing', label: 'Plumbing and drainage layout', kind: 'file', required: true },
    { key: 'mechanical', label: 'Mechanical services (HVAC, lift)', kind: 'file' },
    { key: 'notes', label: 'Notes', kind: 'textarea' },
  ] },
  { id: 's8', code: '8', title: 'Integrated design coordination', team: 'Architecture, Structural & MEP Teams', description: 'Architecture, structural and MEP drawings checked against each other, with any clashes resolved.', fields: [
    { key: 'meetingAt', label: 'Coordination meeting', kind: 'datetime', required: true },
    { key: 'clashes', label: 'Clashes found and how they were resolved', kind: 'textarea', required: true },
    { key: 'drawingSet', label: 'Coordinated drawing set', kind: 'file', required: true },
  ] },
  { id: 's9', code: '9', title: 'BOQ & final construction cost estimation', team: 'Contractor / Estimation Team', description: 'From the architectural and structural designs, the contractor prepares the bill of quantities and the final cost estimate and hands it to the Architecture team.', fields: [
    { key: 'contractor', label: 'Contractor', kind: 'text', required: true },
    { key: 'boq', label: 'Bill of quantities (BOQ)', kind: 'file', required: true },
    { key: 'amount', label: 'Final construction cost estimate (₹)', kind: 'amount', required: true, placeholder: 'e.g. 25800000' },
    { key: 'notes', label: 'Notes', kind: 'textarea' },
  ] },
  { id: 's10', code: '10', title: 'Final quotation discussion', team: 'Architecture & CRM Team', description: 'The Architecture team discusses the final quotation with the customer, based on the contractor’s estimate.', fields: [
    { key: 'number', label: 'Final quotation number', kind: 'text', required: true },
    { key: 'amount', label: 'Final quotation amount (₹)', kind: 'amount', required: true },
    { key: 'specification', label: 'Specification (package)', kind: 'select', options: PACKAGES, required: true },
    { key: 'file', label: 'Final quotation with specifications', kind: 'file', required: true },
    { key: 'discussedAt', label: 'Discussed with the customer', kind: 'datetime', required: true },
    { key: 'response', label: 'Customer’s response', kind: 'textarea', required: true },
  ] },
  { id: 's11', code: '11', title: 'Tri-party agreement', team: 'Customer / Contractor / KENNIX', description: 'Prepared from the frozen plan and quotation, and signed by the customer, the contractor and KENNIX.', fields: [
    { key: 'number', label: 'Agreement number', kind: 'text', required: true },
    { key: 'contractor', label: 'Contractor', kind: 'text', required: true },
    { key: 'customerSigned', label: 'Signed by the customer', kind: 'date', required: true },
    { key: 'contractorSigned', label: 'Signed by the contractor', kind: 'date', required: true },
    { key: 'kennixSigned', label: 'Signed by KENNIX', kind: 'date', required: true },
    { key: 'file', label: 'Signed agreement', kind: 'file', required: true },
  ] },
  { id: 's12', code: '12', title: 'Initial payment collection (20%)', team: 'Finance & Accounts Team', description: '20% of the final quotation: 10% frozen amount and 10% for the construction process. The token paid to Sales counts towards it.', fields: [] },
  { id: 's13', code: '13', title: 'Statutory approvals & GFC drawings', team: 'Architecture, Engineering & Liaison Teams', description: 'Building plan approval from the authority, then good-for-construction (GFC) drawings.', fields: [
    { key: 'authority', label: 'Approving authority', kind: 'text', required: true, placeholder: 'e.g. GMADA, MC Panchkula' },
    { key: 'permit', label: 'Building permit / sanction number', kind: 'text', required: true },
    { key: 'approvedOn', label: 'Plan approved on', kind: 'date', required: true },
    { key: 'gfc', label: 'GFC drawings', kind: 'file', required: true },
    { key: 'gfcIssuedOn', label: 'GFC drawings issued on', kind: 'date', required: true },
    { key: 'other', label: 'Other approvals', kind: 'textarea', placeholder: 'Electricity, water and sewer connections, fire NOC' },
  ] },
  { id: 's14', code: '14', title: 'Handover to Project Management team', team: 'Architect, Contractor & Project Manager', description: 'A joint handover meeting with the architect, the contractor and the project manager. The project then moves to the Project Management team.', fields: [
    { key: 'meetingAt', label: 'Joint handover meeting', kind: 'datetime', required: true },
    { key: 'projectManager', label: 'Project manager', kind: 'project-manager', required: true, hint: 'From the Project Management team; they take the project forward.' },
    { key: 'contractor', label: 'Contractor', kind: 'text', required: true },
    { key: 'notes', label: 'Handover notes', kind: 'textarea' },
  ] },
]

export const stepById = (id: StepId) => STEPS.find(step => step.id === id)!

export const CHECKPOINT_RULES: Record<CheckpointId, { customerApproval: boolean; freezes: string }> = {
  cp1: { customerApproval: true, freezes: 'The architectural plan is approved by the customer and frozen.' },
  cp2: { customerApproval: false, freezes: 'Structural, MEP and architectural drawings are frozen as one set.' },
  cp3: { customerApproval: true, freezes: 'The final quotation, specifications and plan are frozen.' },
  cp4: { customerApproval: false, freezes: 'Approvals, GFC drawings, agreement and payment are in place: ready to build.' },
}

// --- Progress ------------------------------------------------------------------------------------

export function isStepDone(project: Project, step: StepId) {
  return !!project.steps[step]?.completedAt
}

export function isCheckpointDone(project: Project, checkpoint: CheckpointId) {
  return !!project.checkpoints[checkpoint]?.signedOff
}

export function isPhaseDone(project: Project, phase: Phase) {
  return phase.checkpoint ? isCheckpointDone(project, phase.checkpoint) : phase.steps.every(step => isStepDone(project, step))
}

/** The first phase not done yet, or null once the project is handed over to Project Management. */
export function currentPhase(project: Project): Phase | null {
  return PHASES.find(phase => !isPhaseDone(project, phase)) ?? null
}

export function phaseIndex(project: Project) {
  const phase = currentPhase(project)
  return phase ? PHASES.indexOf(phase) : PHASES.length
}

export function isHandedOver(project: Project) {
  return !!project.handedOver
}

/**
 * Short stage name for badges: "Stage 3 · 3A done", "Checkpoint 1 · customer approval" (the customer's
 * approval completes it), "Checkpoint 2 · awaiting sign-off", "Handed over".
 */
export function stageLabel(project: Project) {
  const phase = currentPhase(project)
  if (!phase) return 'Handed over to PM'
  if (phase.checkpoint && customerApprovalCompletes(project, phase.checkpoint)) return `${phase.label} · customer approval`
  if (phase.checkpoint) return `${phase.label} · ${project.checkpoints[phase.checkpoint]?.requested ? 'awaiting sign-off' : 'to request'}`
  if (phase.steps.length > 1) {
    const done = phase.steps.filter(step => isStepDone(project, step)).map(step => stepById(step).code)
    return done.length ? `${phase.label} · ${done.join(', ')} done` : phase.label
  }
  return phase.label
}

/** When the current phase opened: the latest completion so far, or when the project was received. */
export function phaseOpenedAt(project: Project) {
  const times = [
    project.receivedAt,
    ...Object.values(project.steps).map(step => step?.completedAt ?? ''),
    ...Object.values(project.checkpoints).map(checkpoint => checkpoint?.signedOff?.at ?? ''),
  ].filter(Boolean)
  return times.sort().at(-1)!
}

/** True when `step` belongs to the phase the project is at, so it can be worked on now. */
export function isStepOpen(project: Project, step: StepId) {
  const phase = currentPhase(project)
  return !!phase && phase.steps.includes(step) && !isStepDone(project, step)
}

/** Percentage of the 18 phases done, for the progress bar. */
export function percentDone(project: Project) {
  return Math.round((PHASES.filter(phase => isPhaseDone(project, phase)).length / PHASES.length) * 100)
}

// --- Gates ---------------------------------------------------------------------------------------

/** What a stage still needs before it can be marked done. Empty means it can. */
export function stepMissing(project: Project, step: StepId, data: Record<string, string> = project.steps[step]?.data ?? {}): string[] {
  if (step === 's2') return requirementsMissing(project.requirements)
  if (step === 's6') {
    const missing = project.discussions.length ? [] : ['At least one discussion with the customer']
    return [...missing, ...fieldsMissing(stepById(step).fields, data)]
  }
  if (step === 's12') {
    const balance = paymentSummary(project).balance
    return balance > 0 ? [`${formatINR(balance)} still to collect`] : []
  }
  return fieldsMissing(stepById(step).fields, data)
}

function fieldsMissing(fields: StepField[], data: Record<string, string>) {
  const missing: string[] = []
  for (const field of fields) {
    const value = (data[field.key] ?? '').trim()
    if (field.required && !value) { missing.push(field.label); continue }
    if (field.kind === 'amount' && value && parseAmount(value) <= 0) missing.push(`${field.label} (a number above 0)`)
  }
  return missing
}

/** A value that stops the project (e.g. "Issues found"); the message explains why. */
export function stepBlocker(step: StepId, data: Record<string, string>) {
  const field = stepById(step).fields.find(item => item.blocking?.includes(data[item.key] ?? ''))
  return field?.blockingMessage
}

// --- Checkpoints ---------------------------------------------------------------------------------

export function needsCustomerApproval(checkpoint: CheckpointId) {
  return CHECKPOINT_RULES[checkpoint].customerApproval
}

/**
 * CRM corrections, item 9: the customer's approval completes checkpoints 1 and 3 by itself, so the next
 * stage opens without a Team Lead's sign-off. Only a final quotation more than ±20% away from the rough
 * one still goes to the Head of Architecture. The backend has the same rule.
 */
export function customerApprovalCompletes(project: Project, checkpoint: CheckpointId) {
  return needsCustomerApproval(checkpoint) && !(checkpoint === 'cp3' && quotationVariance(project)?.outside)
}

/** What the architect must have before asking for sign-off. */
export function checkpointMissing(project: Project, checkpoint: CheckpointId) {
  const record = project.checkpoints[checkpoint]
  const missing: string[] = []
  if (needsCustomerApproval(checkpoint) && !record?.customerApproval) missing.push('The customer’s approval')
  if (checkpoint === 'cp4') missing.push(...readinessChecks(project).filter(check => !check.ok).map(check => check.label))
  return missing
}

/** Checkpoint 4: construction readiness. Everything before it must be in place. */
export function readinessChecks(project: Project) {
  return [
    { label: 'Tri-party agreement signed', ok: isStepDone(project, 's11') },
    { label: '20% initial payment received', ok: paymentSummary(project).balance === 0 },
    { label: 'Building plan approved', ok: !!project.steps.s13?.data.permit && isStepDone(project, 's13') },
    { label: 'GFC drawings issued', ok: !!project.steps.s13?.data.gfc && isStepDone(project, 's13') },
  ]
}

/**
 * Who signs off a checkpoint: a Team Lead or the Head of Architecture who can see the project, never
 * the project's own architect. The Head signs off a Team Lead's own projects, and checkpoint 3 when the
 * final quotation is more than 20% away from the rough quotation.
 */
export function signOffBy(project: Project, checkpoint: CheckpointId, users: User[]): 'team_lead' | 'head' {
  const architect = users.find(user => user.id === project.architectId)
  if (architect && architect.role !== 'architect') return 'head'
  if (checkpoint === 'cp3' && quotationVariance(project)?.outside) return 'head'
  return 'team_lead'
}

export function canSignOff(user: User, project: Project, checkpoint: CheckpointId, users: User[]) {
  if (user.role === 'architect' || user.id === project.architectId) return false
  if (!visibleOwnerIds(user, users).has(project.architectId)) return false
  return signOffBy(project, checkpoint, users) === 'head' ? user.role === 'head' : true
}

/** Reminders for a rejected case go out every this many working hours (the backend sends them). */
export const REJECTION_REMINDER_HOURS = 3

/** The customer's request for changes the architect hasn't re-submitted yet. */
export function openRejection(record: CheckpointRecord | undefined): CustomerRejection | null {
  const last = record?.rejections?.at(-1)
  return last && !last.resubmitted ? last : null
}

export interface RejectedCase { project: Project; checkpoint: CheckpointId; rejection: CustomerRejection; hours: number; overdue: boolean }

/**
 * Rejected cases (CRM corrections 2, item 15): checkpoints where the customer asked for changes and the
 * revised version isn't re-submitted yet, oldest first. An architect sees their own; a Team Lead or the
 * Head sees every one they can see. Overdue once open longer than the reminder interval.
 */
export function rejectedCases(projects: Project[], user: User, at = now()): RejectedCase[] {
  return projects.flatMap(project => {
    if (project.handedOver) return []
    if (user.role === 'architect' && project.architectId !== user.id) return []
    const checkpoint = currentPhase(project)?.checkpoint
    const rejection = checkpoint ? openRejection(project.checkpoints[checkpoint]) : null
    if (!checkpoint || !rejection) return []
    const hours = Math.max(0, Math.floor((at.getTime() - new Date(rejection.at).getTime()) / 3_600_000))
    return [{ project, checkpoint, rejection, hours, overdue: hours >= REJECTION_REMINDER_HOURS }]
  }).sort((a, b) => a.rejection.at.localeCompare(b.rejection.at))
}

export function awaitingSignOff(project: Project) {
  const phase = currentPhase(project)
  const record: CheckpointRecord | undefined = phase?.checkpoint ? project.checkpoints[phase.checkpoint] : undefined
  return phase?.checkpoint && record?.requested && !record.signedOff ? phase.checkpoint : null
}

// --- Money ---------------------------------------------------------------------------------------

/** The allowed gap between the rough quotation and the final one (Sales voice notes: ±20%). */
export const QUOTATION_TOLERANCE = 20

/** Final quotation (stage 10, or the contractor's stage 9 estimate before it) against the rough one. */
export function quotationVariance(project: Project) {
  const final = parseAmount(project.steps.s10?.data.amount) || parseAmount(project.steps.s9?.data.amount)
  const rough = project.handover.quotation.amount
  if (!final || !rough) return null
  const percent = Math.round(((final - rough) / rough) * 1000) / 10
  return { final, rough, percent, outside: Math.abs(percent) > QUOTATION_TOLERANCE }
}

/** The final quotation the 20% is worked out on (stage 10). */
export function finalQuotation(project: Project) {
  return parseAmount(project.steps.s10?.data.amount)
}

/**
 * Stage 12: 20% of the final quotation, split 10% frozen amount and 10% construction process. The
 * token paid to Sales counts towards the 20% (decided 2026-11-29) and is applied to the frozen amount
 * first (preview default).
 */
export function paymentSummary(project: Project) {
  const quotation = finalQuotation(project)
  const due = Math.round(quotation * 0.2)
  const frozen = Math.round(quotation * 0.1)
  const construction = due - frozen
  const token = project.handover.token.amount
  const paid = project.payments.reduce((total, payment) => total + payment.amount, 0)
  const received = token + paid
  const frozenPaid = Math.min(frozen, received)
  const constructionPaid = Math.min(construction, Math.max(0, received - frozen))
  return { quotation, due, frozen, construction, token, paid, received, frozenPaid, constructionPaid, balance: Math.max(0, due - received) }
}

// --- Estimates -----------------------------------------------------------------------------------

export type EstimateStatus = 'Client requirement' | 'Quotation to upload' | 'With Sales to share' | 'Under negotiation' | 'Token awaited'

export function estimateStatus(estimate: Estimate): EstimateStatus {
  if (estimate.salesStage === 'Closed') return 'Token awaited'
  if (estimate.shared) return 'Under negotiation'
  if (estimate.quotation) return 'With Sales to share'
  if (estimate.requirementCall.done) return 'Quotation to upload'
  return 'Client requirement'
}

/** The architect still owes Sales a quotation. */
export function needsQuotation(estimate: Estimate) {
  return !estimate.quotation
}

export function quotationMissing(input: { number: string; amount: number; fileName: string }, estimate: Estimate) {
  const missing: string[] = []
  if (!estimate.requirementCall.done) missing.push('Client requirement (sections A–I) submitted')
  if (!input.number.trim()) missing.push('Quotation number')
  if (!(input.amount > 0)) missing.push('Amount')
  if (!input.fileName.trim()) missing.push('Quotation attachment')
  return missing
}

// --- Visibility ----------------------------------------------------------------------------------

/** Architects see their own work, Team Leads their team's, the Head of Architecture everything. */
export function visibleOwnerIds(user: User, users: User[]) {
  if (user.role === 'head') return new Set(users.map(item => item.id))
  if (user.role === 'team_lead') return new Set([user.id, ...users.filter(item => item.managerId === user.id).map(item => item.id)])
  return new Set([user.id])
}

export function visibleWork(state: ArchitectureState, user: User, users: User[]) {
  const owners = visibleOwnerIds(user, users)
  return {
    estimates: state.estimates.filter(estimate => owners.has(estimate.architectId)),
    projects: state.projects.filter(project => owners.has(project.architectId)),
  }
}

/** Checklist answers Sales already gave, filled in when the requirements are first opened. */
export function requirementsFromSales(project: Pick<Project, 'customer' | 'sales'>): Record<string, string> {
  const { customer, sales } = project
  const type = ({ 'Independent House': 'Independent house', 'Duplex Villa': 'Duplex', 'Standalone Apartment': 'Apartment', Commercial: '' } as const)[sales.propertyType]
  const answers: Record<string, string> = {
    A1: `${customer.name}, ${customer.mobile}, ${customer.email}`,
    A2: `${customer.location}, ${customer.city}, ${customer.state} ${customer.pincode}`,
    A3: type,
    A4: sales.propertyType === 'Commercial' ? 'Commercial use' : '',
    A5: sales.budget,
    A8: sales.decisionMaker === 'Self' ? 'Customer' : '',
    B4: sales.plotSize,
    B5: sales.dimensions,
    B9: sales.roadWidth ? `${sales.roadWidth} road, ${sales.roadFacingWidth} road-facing width` : '',
    D2: sales.approxBuiltArea,
    H9: sales.borewell,
    I1: sales.budget,
    I4: sales.packageType === 'Basic' || sales.packageType === 'Standard' ? 'Standard' : sales.packageType === 'Luxury' ? 'Premium' : 'Luxury',
  }
  return Object.fromEntries(Object.entries(answers).filter(([key, value]) => value && CHECKLIST_ITEMS.some(item => item.key === key)))
}

export function isOverdue(date: string | undefined, at = now()) {
  return !!date && new Date(date) < at
}
