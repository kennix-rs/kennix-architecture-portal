/**
 * ApiArchitectureService: the same methods as LocalArchitectureService, backed by the KENNIX backend
 * (kennix-rs/kennix-backend, `/api/v1/architecture/`). The backend answers in the portal's own
 * `ArchitectureState` shape and enforces the same rules with the same messages, so the screens
 * don't change. The estimate's Sales side (stage, quotation, sharing, closing) is the Sales lead
 * itself, and the token payment in Sales opens the project.
 */
import { previewUsers } from '../data/fixtures'
import type { ApprovalMode, ArchitectureState, CheckpointId, Discount, Discussion, StepId, User } from '../types'
import { ArchitectureError } from './errors'

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:8000/api/v1'
export const TOKEN_KEY = 'kennix.architecture.tokens.v1'
const AUTH_KEY = 'kennix.architecture.auth.v1'

interface Tokens { access: string; refresh: string }
interface ApiMembership { department: { code: string }; role: { code: string }; title: string; manager: { userId: string } | null }
interface ApiSession { user: { id: string; email: string; name: string; initials: string }; memberships: ApiMembership[] }
export interface QuotationInput { number: string; amount: number; fileName: string; notes: string }
export interface PaymentInput { amount: number; reference: string; paidAt: string }

/** Executive → Architect, Team Lead → Team Lead, Manager → Head of Architecture. */
const PORTAL_ROLE: Record<string, User['role']> = { executive: 'architect', senior_executive: 'architect', team_lead: 'team_lead', manager: 'head', admin: 'head' }

function readTokens(): Tokens | null {
  try { return JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null') as Tokens | null } catch { return null }
}
function writeTokens(tokens: Tokens | null) {
  if (tokens) localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens))
  else localStorage.removeItem(TOKEN_KEY)
}

function endSession() {
  writeTokens(null)
  localStorage.removeItem(AUTH_KEY)
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) window.location.assign('/login')
}

async function refreshTokens(): Promise<boolean> {
  const tokens = readTokens()
  if (!tokens) return false
  const response = await fetch(`${API_URL}/auth/token/refresh/`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh: tokens.refresh }),
  })
  if (!response.ok) return false
  const body = await response.json() as { access: string; refresh?: string }
  writeTokens({ access: body.access, refresh: body.refresh ?? tokens.refresh })
  return true
}

async function request<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
  const tokens = readTokens()
  let response: Response
  try {
    const form = body instanceof FormData
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: { ...(form ? {} : { 'Content-Type': 'application/json' }), ...(tokens ? { Authorization: `Bearer ${tokens.access}` } : {}) },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    })
  } catch {
    throw new ArchitectureError('Could not reach KENNIX. Check your connection and try again.')
  }
  if (response.status === 401) {
    if (retry && tokens && await refreshTokens()) return request<T>(method, path, body, false)
    endSession()
    throw new ArchitectureError('Your session has ended. Sign in again.')
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => ({})) as Record<string, unknown>
  if (!response.ok) throw new ArchitectureError(String(data.message ?? 'Something went wrong. Try again.'), data.missing as string[] | undefined)
  return data as T
}

const estimate = (journeyId: string, action = '') => `/architecture/estimates/${encodeURIComponent(journeyId)}/${action}`
const project = (journeyId: string, action = '') => `/architecture/projects/${encodeURIComponent(journeyId)}/${action}`

export class ApiArchitectureService {
  async getState(): Promise<ArchitectureState> {
    const body = await request<ArchitectureState & { users: User[] }>('GET', '/architecture/state/')
    return { estimates: body.estimates, projects: body.projects }
  }

  async listUsers(): Promise<User[]> {
    // The sign-in page lists the demo accounts before anyone is signed in.
    if (!readTokens()) return structuredClone(previewUsers)
    return request<User[]>('GET', '/architecture/members/')
  }

  /** Uploads a file for the journey (kept privately on the server) and returns its reference. */
  async uploadFile(journeyId: string, file: File): Promise<string> {
    const form = new FormData()
    form.append('journeyId', journeyId)
    form.append('file', file)
    return (await request<{ ref: string }>('POST', '/files/', form)).ref
  }

  /** A link that opens an uploaded file for the next five minutes. */
  async fileLink(fileId: string): Promise<string> {
    return (await request<{ url: string }>('GET', `/files/${encodeURIComponent(fileId)}/link/`)).url
  }

  /** Who can take a project at stage 14 (the Project Management team's project managers). */
  async listProjectManagers(): Promise<string[]> {
    if (!readTokens()) return []
    const rows = await request<{ id: string; name: string }[]>('GET', '/architecture/project-managers/')
    return rows.map(row => row.name)
  }

  async login(email: string, password: string): Promise<User | null> {
    const response = await fetch(`${API_URL}/auth/token/`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim(), password }),
    }).catch(() => null)
    if (!response?.ok) return null
    const body = await response.json() as Tokens & ApiSession
    const membership = body.memberships.find(item => item.department.code === 'architecture')
    if (!membership) return null
    writeTokens({ access: body.access, refresh: body.refresh })
    return {
      id: body.user.id, name: body.user.name, email: body.user.email, initials: body.user.initials,
      role: PORTAL_ROLE[membership.role.code] ?? 'architect', title: membership.title,
      ...(membership.manager ? { managerId: membership.manager.userId } : {}),
    }
  }

  async logout() {
    const tokens = readTokens()
    if (tokens) await request('POST', '/auth/logout/', { refresh: tokens.refresh }, false).catch(() => undefined)
    writeTokens(null)
  }

  /** The demo data lives on the backend; nothing to reset in the browser. */
  reset() {}

  // --- Estimates ------------------------------------------------------------------------------

  async saveClientRequirement(journeyId: string, answers: Record<string, string>, actor: User) {
    void actor
    await request('PUT', estimate(journeyId, 'requirement/'), { answers })
  }

  async submitClientRequirement(journeyId: string, answers: Record<string, string>, actor: User) {
    void actor
    await request('POST', estimate(journeyId, 'requirement/submit/'), { answers })
  }

  async requestDiscount(journeyId: string, input: { kind: Discount['kind']; type: Discount['type']; value: number; reason: string }, actor: User) {
    void actor
    await request('POST', estimate(journeyId, 'discounts/'), input)
  }

  async decideDiscount(journeyId: string, discountId: string, approve: boolean, note: string, actor: User) {
    void actor
    await request('POST', estimate(journeyId, `discounts/${discountId}/decide/`), { approve, note })
  }

  async uploadQuotation(journeyId: string, input: QuotationInput, actor: User) {
    void actor
    await request('POST', estimate(journeyId, 'quotation/'), { ...input, amount: input.amount || null })
  }

  // --- Project stages -------------------------------------------------------------------------

  async saveStep(journeyId: string, step: StepId, data: Record<string, string>, actor: User) {
    void actor
    await request('PUT', project(journeyId, `steps/${step}/`), { answers: data })
  }

  async completeStep(journeyId: string, step: StepId, data: Record<string, string>, actor: User) {
    void actor
    await request('POST', project(journeyId, `steps/${step}/complete/`), { answers: data })
  }

  async saveRequirements(journeyId: string, answers: Record<string, string>, actor: User) {
    void actor
    await request('PUT', project(journeyId, 'requirements/'), { answers })
  }

  async completeRequirements(journeyId: string, answers: Record<string, string>, actor: User) {
    void actor
    await request('POST', project(journeyId, 'requirements/complete/'), { answers })
  }

  async addDiscussion(journeyId: string, input: { preferred: Discussion['preferred']; changes: string }, actor: User) {
    void actor
    await request('POST', project(journeyId, 'discussions/'), input)
  }

  async recordPayment(journeyId: string, input: PaymentInput, actor: User) {
    void actor
    await request('POST', project(journeyId, 'payments/'), { ...input, amount: input.amount || null })
  }

  // --- Checkpoints ----------------------------------------------------------------------------

  async recordCustomerApproval(journeyId: string, checkpoint: CheckpointId, input: { at: string; mode: ApprovalMode; notes: string }, actor: User) {
    void actor
    await request('POST', project(journeyId, `checkpoints/${checkpoint}/customer-approval/`), input)
  }

  async recordCustomerRejection(journeyId: string, checkpoint: CheckpointId, input: { at: string; mode: ApprovalMode; reason: string }, actor: User) {
    void actor
    await request('POST', project(journeyId, `checkpoints/${checkpoint}/customer-rejection/`), input)
  }

  async resubmitToCustomer(journeyId: string, checkpoint: CheckpointId, input: { note: string; files: string }, actor: User) {
    void actor
    await request('POST', project(journeyId, `checkpoints/${checkpoint}/resubmit/`), input)
  }

  async requestSignOff(journeyId: string, checkpoint: CheckpointId, note: string, actor: User) {
    void actor
    await request('POST', project(journeyId, `checkpoints/${checkpoint}/request/`), { note })
  }

  async signOff(journeyId: string, checkpoint: CheckpointId, note: string, actor: User) {
    void actor
    await request('POST', project(journeyId, `checkpoints/${checkpoint}/sign-off/`), { note })
  }

  async sendBack(journeyId: string, checkpoint: CheckpointId, reason: string, actor: User) {
    void actor
    await request('POST', project(journeyId, `checkpoints/${checkpoint}/send-back/`), { reason })
  }

  // --- Notes and ownership --------------------------------------------------------------------

  async addComment(journeyId: string, text: string, actor: User) {
    void actor
    await request('POST', project(journeyId, 'comments/'), { text })
  }

  async reassign(kind: 'project' | 'estimate', journeyId: string, architectId: string, reason: string, actor: User) {
    void actor
    await request('POST', (kind === 'project' ? project : estimate)(journeyId, 'reassign/'), { architectId, reason })
  }
}
