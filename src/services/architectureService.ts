/**
 * LocalArchitectureService keeps the Architecture preview's data in localStorage and enforces the
 * Architecture rules. Screens only talk to this class, so an API-backed version can replace it later
 * (as ApiCrmService did for Telesales).
 */
import { CHECKLIST_ITEMS, requirementsMissing } from '../lib/checklist'
import {
  canSignOff, checkpointMissing, currentPhase, isStepDone, isStepOpen, needsCustomerApproval, paymentSummary, PHASES, quotationMissing,
  openRejection, signOffBy, stepBlocker, stepById, stepMissing, visibleOwnerIds, customerApprovalCompletes } from '../lib/rules'
import { canDecideDiscount, describeDiscount, discountError } from '../lib/pricing'
import { createInitialState, PASSWORD, previewUsers, PROJECT_MANAGERS } from '../data/fixtures'
import { formatINR, makeId, now } from '../lib/utils'
import type { ApprovalMode, ArchitectureState, CheckpointId, Discount, Discussion, Estimate, Project, StepId, User } from '../types'
import { ApiArchitectureService, type PaymentInput, type QuotationInput } from './apiArchitectureService'
import { ArchitectureError } from './errors'

export const STORAGE_KEY = 'kennix.architecture.state.v2'

export { ArchitectureError }
export type { PaymentInput, QuotationInput }

export class LocalArchitectureService {
  private read(): ArchitectureState {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) return JSON.parse(saved) as ArchitectureState
    } catch {
      // Unreadable saved data: start again from the demo data.
    }
    const state = createInitialState()
    this.write(state)
    return state
  }

  private write(state: ArchitectureState) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }

  /** Loads, applies one change and saves, so every action is all-or-nothing. */
  private change<T>(work: (state: ArchitectureState) => T): T {
    const state = this.read()
    const result = work(state)
    this.write(state)
    return result
  }

  private project(state: ArchitectureState, journeyId: string, actor: User, { editable = true } = {}) {
    const project = state.projects.find(item => item.journeyId === journeyId)
    if (!project || !visibleOwnerIds(actor, previewUsers).has(project.architectId)) throw new ArchitectureError('Project not found')
    if (editable && project.handedOver) throw new ArchitectureError('This project is handed over to the Project Management team and is read-only here')
    return project
  }

  private estimate(state: ArchitectureState, journeyId: string, actor: User) {
    const estimate = state.estimates.find(item => item.journeyId === journeyId)
    if (!estimate || !visibleOwnerIds(actor, previewUsers).has(estimate.architectId)) throw new ArchitectureError('Estimate not found')
    return estimate
  }

  private log(item: Project | Estimate, actor: User, type: string, description: string) {
    item.activities.unshift({ id: makeId('ACT'), type, description, actor: actor.name, createdAt: now().toISOString() })
  }

  private openStep(project: Project, step: StepId) {
    if (isStepDone(project, step)) throw new ArchitectureError(`Stage ${stepById(step).code} is done and frozen`)
    if (!isStepOpen(project, step)) {
      const phase = currentPhase(project)
      throw new ArchitectureError(`Stage ${stepById(step).code} opens after ${phase?.label ?? 'the earlier stages'}`)
    }
  }

  private checkpointAt(project: Project, checkpoint: CheckpointId) {
    const phase = currentPhase(project)
    if (phase?.checkpoint !== checkpoint) throw new ArchitectureError(`${PHASES.find(item => item.checkpoint === checkpoint)!.label} isn't open: finish the stages before it first`)
    project.checkpoints[checkpoint] ??= { returns: [] }
    return project.checkpoints[checkpoint]!
  }

  // --- Session ------------------------------------------------------------------------------

  async getState(): Promise<ArchitectureState> { return structuredClone(this.read()) }
  async listUsers(): Promise<User[]> { return structuredClone(previewUsers) }
  /** Who can take a project at stage 14 (the Project Management team's project managers). */
  async listProjectManagers(): Promise<string[]> { return [...PROJECT_MANAGERS] }

  async login(email: string, password: string): Promise<User | null> {
    const user = previewUsers.find(item => item.email === email.trim().toLowerCase())
    return user && password === PASSWORD ? structuredClone(user) : null
  }

  async logout() {}

  reset() { localStorage.removeItem(STORAGE_KEY) }

  // --- Estimates (before the token) ---------------------------------------------------------

  /**
   * The Client Requirement form, filled in on the requirement call (checklist sections A–I). A draft
   * can be saved any time until it is submitted; after that, changes are submitted again.
   */
  async saveClientRequirement(journeyId: string, answers: Record<string, string>, actor: User) {
    this.change(state => {
      const estimate = this.estimate(state, journeyId, actor)
      if (estimate.requirementCall.done) throw new ArchitectureError('The client requirement is already submitted: submit your changes instead')
      estimate.requirements = knownAnswers(answers)
      estimate.requirementsSavedAt = now().toISOString()
    })
  }

  /** Submits the client requirement once every required item is answered; this marks the requirement call done. */
  async submitClientRequirement(journeyId: string, answers: Record<string, string>, actor: User) {
    this.change(state => {
      const estimate = this.estimate(state, journeyId, actor)
      const cleaned = knownAnswers(answers)
      const missing = requirementsMissing(cleaned)
      if (missing.length) throw new ArchitectureError('The client requirement needs a few more details', missing)
      const update = !!estimate.requirementCall.done
      const at = now().toISOString()
      estimate.requirements = cleaned
      estimate.requirementsSavedAt = at
      if (!update) estimate.requirementCall.done = { at, by: actor.name }
      const count = Object.keys(cleaned).length
      this.log(estimate, actor, update ? 'Client requirement updated' : 'Client requirement submitted', `${count} of ${CHECKLIST_ITEMS.length} checklist items answered (sections A–I).${update ? '' : ' Requirement call done.'}`)
    })
  }

  /** Ask for a package or commission discount on the price (CRM corrections 2, item 16). */
  async requestDiscount(journeyId: string, input: { kind: Discount['kind']; type: Discount['type']; value: number; reason: string }, actor: User) {
    this.change(state => {
      const estimate = this.estimate(state, journeyId, actor)
      const error = discountError(estimate, input)
      if (error) throw new ArchitectureError(error)
      const discount: Discount = {
        id: makeId('DSC'), kind: input.kind, type: input.type, value: input.value, reason: input.reason.trim(), team: 'Architecture',
        requestedById: actor.id, requestedBy: actor.name, requestedAt: now().toISOString(), status: 'Pending',
      }
      estimate.pricing = { discounts: [...(estimate.pricing?.discounts ?? []), discount] }
      this.log(estimate, actor, 'Discount requested', `${discount.kind === 'package' ? 'Package' : 'Commission'} discount: ${describeDiscount(discount)}. ${discount.reason}`)
    })
  }

  /** The architect's Team Lead or the Head approves or rejects it. */
  async decideDiscount(journeyId: string, discountId: string, approve: boolean, note: string, actor: User) {
    this.change(state => {
      const estimate = this.estimate(state, journeyId, actor)
      const discount = estimate.pricing?.discounts.find(item => item.id === discountId)
      if (!discount) throw new ArchitectureError('Discount request not found')
      if (discount.status !== 'Pending') throw new ArchitectureError('This discount has already been decided')
      if (discount.requestedById === actor.id) throw new ArchitectureError('You can’t approve your own discount')
      if (!canDecideDiscount(actor, discount, previewUsers)) throw new ArchitectureError('Only the requester’s Team Lead or Manager, or the Super Admin, can decide')
      if (!approve && note.trim().length < 5) throw new ArchitectureError('Say why the discount is rejected')
      Object.assign(discount, { status: approve ? 'Approved' : 'Rejected', decidedBy: actor.name, decidedAt: now().toISOString(), note: note.trim() })
      this.log(estimate, actor, approve ? 'Discount approved' : 'Discount rejected', `${discount.kind === 'package' ? 'Package' : 'Commission'} discount: ${describeDiscount(discount)}${note.trim() ? `. ${note.trim()}` : ''}`)
    })
  }

  /** The rough quotation (actual price may vary ±20%). Sales then shares it with the customer. */
  async uploadQuotation(journeyId: string, input: QuotationInput, actor: User) {
    this.change(state => {
      const estimate = this.estimate(state, journeyId, actor)
      if (estimate.quotation) throw new ArchitectureError('The quotation is already uploaded and with Sales')
      const missing = quotationMissing(input, estimate)
      if (missing.length) throw new ArchitectureError('The quotation needs a few more details', missing)
      estimate.quotation = { number: input.number.trim(), amount: input.amount, fileName: input.fileName.trim(), notes: input.notes.trim(), uploadedBy: actor.name, uploadedAt: now().toISOString() }
      this.log(estimate, actor, 'Quotation uploaded', `${estimate.quotation.number} for ${formatINR(input.amount)} (actual price may vary ±20%); Sales shares it with the customer.`)
    })
  }

  // --- Project stages ----------------------------------------------------------------------

  /** Saves a stage's answers without marking it done. */
  async saveStep(journeyId: string, step: StepId, data: Record<string, string>, actor: User) {
    this.change(state => {
      const project = this.project(state, journeyId, actor)
      this.openStep(project, step)
      project.steps[step] = { ...project.steps[step], data: clean(data), savedAt: now().toISOString() }
    })
  }

  /** Marks a stage done once everything it needs is there; it's frozen from then on. */
  async completeStep(journeyId: string, step: StepId, data: Record<string, string>, actor: User) {
    this.change(state => {
      const project = this.project(state, journeyId, actor)
      this.openStep(project, step)
      const answers = clean(data)
      const missing = stepMissing(project, step, answers)
      if (missing.length) throw new ArchitectureError(`Stage ${stepById(step).code} needs a few more details`, missing)
      const blocker = stepBlocker(step, answers)
      if (blocker) throw new ArchitectureError(blocker)
      if (step === 's14' && !PROJECT_MANAGERS.includes(answers.projectManager)) {
        throw new ArchitectureError('Name a project manager from the Project Management team', ['Project manager (a Project Management team member)'])
      }
      const at = now().toISOString()
      project.steps[step] = { data: answers, savedAt: at, completedAt: at, completedBy: actor.name }
      const def = stepById(step)
      this.log(project, actor, 'Stage done', `Stage ${def.code}: ${def.title}.`)
      if (step === 's14') {
        project.handedOver = { at, projectManager: answers.projectManager, by: actor.name }
        this.log(project, actor, 'Handed over to Project Management', `Joint handover meeting held; ${answers.projectManager} (Project Manager) takes the project forward.`)
      }
    })
  }

  /** Stage 2: the requirement checklist. Answers can be saved any time until stage 2 is done. */
  async saveRequirements(journeyId: string, answers: Record<string, string>, actor: User) {
    this.change(state => {
      const project = this.project(state, journeyId, actor)
      this.openStep(project, 's2')
      project.requirements = knownAnswers(answers)
      project.steps.s2 = { ...project.steps.s2, data: {}, savedAt: now().toISOString() }
    })
  }

  async completeRequirements(journeyId: string, answers: Record<string, string>, actor: User) {
    await this.saveRequirements(journeyId, answers, actor)
    await this.completeStep(journeyId, 's2', {}, actor)
  }

  /** Stage 6: one discussion with the customer about the designs. */
  async addDiscussion(journeyId: string, input: { preferred: Discussion['preferred']; changes: string }, actor: User) {
    this.change(state => {
      const project = this.project(state, journeyId, actor)
      this.openStep(project, 's6')
      if (input.changes.trim().length < 5) throw new ArchitectureError('Write down what the customer said and the changes they asked for')
      project.discussions.push({ id: makeId('DIS'), at: now().toISOString(), preferred: input.preferred, changes: input.changes.trim(), recordedBy: actor.name })
      this.log(project, actor, 'Customer discussion', `${input.preferred === 'Undecided' ? 'No design chosen yet' : `Prefers ${input.preferred}`}: ${input.changes.trim()}`)
    })
  }

  /**
   * Stage 12: money received towards the 20% (the token already counts). When the balance reaches
   * zero, stage 12 is done.
   */
  async recordPayment(journeyId: string, input: PaymentInput, actor: User) {
    this.change(state => {
      const project = this.project(state, journeyId, actor)
      this.openStep(project, 's12')
      const { balance } = paymentSummary(project)
      if (!(input.amount > 0)) throw new ArchitectureError('Enter the amount received')
      if (input.amount > balance) throw new ArchitectureError(`That's more than the ${formatINR(balance)} still due on the 20%`)
      if (!input.reference.trim()) throw new ArchitectureError('Enter the payment reference (UTR or receipt number)')
      if (!input.paidAt || Number.isNaN(new Date(input.paidAt).getTime())) throw new ArchitectureError('Choose the date the payment was received')
      if (new Date(input.paidAt) > now()) throw new ArchitectureError('The payment date can’t be in the future')
      project.payments.push({ id: makeId('PAY'), amount: input.amount, reference: input.reference.trim(), paidAt: input.paidAt, recordedBy: actor.name })
      this.log(project, actor, 'Payment received', `${formatINR(input.amount)} (${input.reference.trim()}) towards the 20% initial payment.`)
      if (paymentSummary(project).balance === 0) {
        const at = now().toISOString()
        project.steps.s12 = { data: {}, savedAt: at, completedAt: at, completedBy: actor.name }
        this.log(project, actor, 'Stage done', 'Stage 12: the 20% initial payment is received in full.')
      }
    })
  }

  // --- Checkpoints ---------------------------------------------------------------------------

  async recordCustomerApproval(journeyId: string, checkpoint: CheckpointId, input: { at: string; mode: ApprovalMode; notes: string }, actor: User) {
    this.change(state => {
      const project = this.project(state, journeyId, actor)
      const record = this.checkpointAt(project, checkpoint)
      if (!needsCustomerApproval(checkpoint)) throw new ArchitectureError('This checkpoint is signed off inside KENNIX only')
      if (record.requested) throw new ArchitectureError('Sign-off is already requested')
      if (openRejection(record)) throw new ArchitectureError('The customer asked for changes: re-submit the revised version first')
      if (!input.at || Number.isNaN(new Date(input.at).getTime())) throw new ArchitectureError('Choose when the customer approved')
      if (new Date(input.at) > now()) throw new ArchitectureError('The approval date can’t be in the future')
      record.customerApproval = { at: input.at, mode: input.mode, notes: input.notes.trim(), recordedBy: actor.name }
      const phase = PHASES.find(item => item.checkpoint === checkpoint)!
      this.log(project, actor, 'Customer approval', `${phase.label}: customer approved (${input.mode}).`)
      // The customer's approval is enough for checkpoints 1 and 3 (CRM corrections, item 9).
      if (customerApprovalCompletes(project, checkpoint)) {
        record.signedOff = { at: now().toISOString(), by: actor.name, note: '', byCustomer: true }
        this.log(project, actor, 'Checkpoint complete', `${phase.label}: ${phase.title}. The customer approved it, so the next stage is open.`)
      }
    })
  }

  /** The customer asked for changes instead of approving (CRM corrections 2, item 14). */
  async recordCustomerRejection(journeyId: string, checkpoint: CheckpointId, input: { at: string; mode: ApprovalMode; reason: string }, actor: User) {
    this.change(state => {
      const project = this.project(state, journeyId, actor)
      const record = this.checkpointAt(project, checkpoint)
      if (!needsCustomerApproval(checkpoint)) throw new ArchitectureError('This checkpoint is signed off inside KENNIX only')
      if (record.customerApproval) throw new ArchitectureError('The customer has already approved this')
      if (openRejection(record)) throw new ArchitectureError('The customer’s request for changes is already recorded: re-submit the revised version')
      if (!input.at || Number.isNaN(new Date(input.at).getTime())) throw new ArchitectureError('Choose when the customer asked for changes')
      if (new Date(input.at) > now()) throw new ArchitectureError('The date can’t be in the future')
      if (input.reason.trim().length < 5) throw new ArchitectureError('Say what the customer wants changed')
      record.rejections = [...(record.rejections ?? []), { at: input.at, mode: input.mode, reason: input.reason.trim(), by: project.customer.name, recordedBy: actor.name, reminders: [now().toISOString()] }]
      delete record.requested
      this.log(project, actor, 'Customer asked for changes', `${PHASES.find(item => item.checkpoint === checkpoint)!.label}: ${input.reason.trim()}`)
    })
  }

  /** The architect sends the revised version back to the customer for approval. */
  async resubmitToCustomer(journeyId: string, checkpoint: CheckpointId, input: { note: string; files: string }, actor: User) {
    this.change(state => {
      const project = this.project(state, journeyId, actor)
      const record = this.checkpointAt(project, checkpoint)
      const rejection = openRejection(record)
      if (!rejection) throw new ArchitectureError('The customer hasn’t asked for changes on this')
      const missing = [
        ...(input.files.trim() ? [] : ['The revised drawings or documents']),
        ...(input.note.trim().length >= 10 ? [] : ['What changed, for the customer (at least 10 characters)']),
      ]
      if (missing.length) throw new ArchitectureError('Not ready to re-submit yet', missing)
      rejection.resubmitted = { at: now().toISOString(), by: actor.name, note: input.note.trim(), files: input.files.trim() }
      this.log(project, actor, 'Re-submitted to the customer', `${PHASES.find(item => item.checkpoint === checkpoint)!.label}: ${input.note.trim()}`)
    })
  }

  async requestSignOff(journeyId: string, checkpoint: CheckpointId, note: string, actor: User) {
    this.change(state => {
      const project = this.project(state, journeyId, actor)
      const record = this.checkpointAt(project, checkpoint)
      if (record.requested) throw new ArchitectureError('Sign-off is already requested')
      const missing = checkpointMissing(project, checkpoint)
      if (missing.length) throw new ArchitectureError('Not ready for sign-off yet', missing)
      record.requested = { at: now().toISOString(), by: actor.name, note: note.trim() }
      const who = signOffBy(project, checkpoint, previewUsers) === 'head' ? 'the Head of Architecture' : 'a Team Lead'
      this.log(project, actor, 'Sign-off requested', `${PHASES.find(item => item.checkpoint === checkpoint)!.label}: waiting for ${who}.`)
    })
  }

  async signOff(journeyId: string, checkpoint: CheckpointId, note: string, actor: User) {
    this.change(state => {
      const project = this.project(state, journeyId, actor)
      const record = this.checkpointAt(project, checkpoint)
      if (!record.requested) throw new ArchitectureError('The architect hasn’t asked for sign-off yet')
      if (!canSignOff(actor, project, checkpoint, previewUsers)) {
        throw new ArchitectureError(actor.id === project.architectId
          ? 'You can’t sign off your own project'
          : signOffBy(project, checkpoint, previewUsers) === 'head' ? 'Only the Head of Architecture can sign this off' : 'Only a Team Lead or the Head of Architecture can sign off')
      }
      record.signedOff = { at: now().toISOString(), by: actor.name, note: note.trim() }
      this.log(project, actor, 'Checkpoint signed off', `${PHASES.find(item => item.checkpoint === checkpoint)!.label}: ${PHASES.find(item => item.checkpoint === checkpoint)!.title}.`)
    })
  }

  async sendBack(journeyId: string, checkpoint: CheckpointId, reason: string, actor: User) {
    this.change(state => {
      const project = this.project(state, journeyId, actor)
      const record = this.checkpointAt(project, checkpoint)
      if (!record.requested) throw new ArchitectureError('There is no sign-off request to send back')
      if (!canSignOff(actor, project, checkpoint, previewUsers)) throw new ArchitectureError('Only the person who can sign off can send it back')
      if (reason.trim().length < 5) throw new ArchitectureError('Say what needs to change')
      record.returns.push({ at: now().toISOString(), by: actor.name, reason: reason.trim() })
      delete record.requested
      this.log(project, actor, 'Sent back', `${PHASES.find(item => item.checkpoint === checkpoint)!.label}: ${reason.trim()}`)
    })
  }

  // --- Notes and ownership -------------------------------------------------------------------

  async addComment(journeyId: string, text: string, actor: User) {
    this.change(state => {
      const project = this.project(state, journeyId, actor)
      if (text.trim().length < 3) throw new ArchitectureError('Write a comment first')
      project.comments.push({ id: makeId('CMT'), text: text.trim(), author: actor.name, createdAt: now().toISOString() })
    })
  }

  /** Team Leads and the Head move a project or an estimate to another architect in their team. */
  async reassign(kind: 'project' | 'estimate', journeyId: string, architectId: string, reason: string, actor: User) {
    this.change(state => {
      if (actor.role === 'architect') throw new ArchitectureError('Only a Team Lead or the Head of Architecture can reassign')
      const item = kind === 'project' ? this.project(state, journeyId, actor) : this.estimate(state, journeyId, actor)
      const target = previewUsers.find(user => user.id === architectId)
      if (!target || !visibleOwnerIds(actor, previewUsers).has(target.id)) throw new ArchitectureError('Choose an architect in your team')
      if (target.id === item.architectId) throw new ArchitectureError('Already with that architect')
      if (reason.trim().length < 3) throw new ArchitectureError('Give a reason for the change')
      const from = previewUsers.find(user => user.id === item.architectId)?.name ?? item.architectId
      item.architectId = target.id
      this.log(item, actor, 'Reassigned', `${from} → ${target.name}: ${reason.trim()}`)
    })
  }

  /** The preview keeps the file name only (the live site uploads it; CRM corrections, item 10). */
  async uploadFile(_journeyId: string, file: File): Promise<string> {
    return file.name
  }

  /** The live site opens a file through a five-minute link; the preview has no files to open. */
  async fileLink(_fileId: string): Promise<string> {
    throw new ArchitectureError('The preview keeps file names only; files open on the live site')
  }
}

/** Checklist answers only: trimmed, blanks and unknown keys dropped. */
function knownAnswers(answers: Record<string, string>) {
  const known = new Set(CHECKLIST_ITEMS.map(item => item.key))
  return Object.fromEntries(Object.entries(clean(answers)).filter(([key, value]) => known.has(key) && value))
}

/** Trims every answer. */
function clean(data: Record<string, string>) {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, (value ?? '').trim()]))
}

/** `VITE_DATA_MODE=api` uses the KENNIX backend; anything else keeps the browser preview. */
export const DATA_MODE: 'local' | 'api' = import.meta.env.VITE_DATA_MODE === 'api' ? 'api' : 'local'

export type ArchitectureService = Pick<LocalArchitectureService, keyof LocalArchitectureService>

export const architectureService: ArchitectureService = DATA_MODE === 'api' ? new ApiArchitectureService() : new LocalArchitectureService()
