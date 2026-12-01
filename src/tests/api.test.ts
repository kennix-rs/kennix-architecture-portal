import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiArchitectureService, TOKEN_KEY } from '../services/apiArchitectureService'
import { ArchitectureError } from '../services/errors'
import type { User } from '../types'

const actor: User = { id: 'u-1', name: 'Nikhil Bose', email: 'nikhil.bose@kennix.in', role: 'architect', title: 'Architect', initials: 'NB' }

type Call = { url: string; method: string; body: Record<string, unknown> | null; auth: string | null }
let calls: Call[] = []
let replies: Record<string, { status: number; body?: unknown }> = {}

const signIn = () => localStorage.setItem(TOKEN_KEY, JSON.stringify({ access: 'access-1', refresh: 'refresh-1' }))

beforeEach(() => {
  calls = []
  localStorage.clear()
  replies = {
    'GET /architecture/state/': { status: 200, body: { estimates: [{ journeyId: 'KX-2026-000212' }], projects: [{ journeyId: 'KX-2026-000196' }], users: [actor] } },
    'GET /architecture/members/': { status: 200, body: [actor] },
  }
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    const path = url.split('/api/v1')[1]
    const method = init.method ?? 'GET'
    const headers = (init.headers ?? {}) as Record<string, string>
    calls.push({ url: path, method, body: init.body ? JSON.parse(String(init.body)) as Record<string, unknown> : null, auth: headers.Authorization ?? null })
    const answer = replies[`${method} ${path}`] ?? { status: 200, body: {} }
    return new Response(answer.status === 204 ? null : JSON.stringify(answer.body ?? {}), { status: answer.status, headers: { 'Content-Type': 'application/json' } })
  }))
})
afterEach(() => vi.unstubAllGlobals())

describe('Architecture on the backend', () => {
  it('signs in Architecture members only and maps their role', async () => {
    const service = new ApiArchitectureService()
    replies['POST /auth/token/'] = { status: 200, body: {
      access: 'a', refresh: 'r', user: { id: 'u-9', email: 'leena.desai@kennix.in', name: 'Leena Desai', initials: 'LD' },
      memberships: [{ department: { code: 'architecture' }, role: { code: 'manager' }, title: 'Head of Architecture', manager: null }],
    } }
    expect(await service.login('leena.desai@kennix.in', 'pw')).toMatchObject({ id: 'u-9', role: 'head', title: 'Head of Architecture' })
    replies['POST /auth/token/'] = { status: 200, body: {
      access: 'a', refresh: 'r', user: { id: 'u-3', email: 'nikhil.bose@kennix.in', name: 'Nikhil Bose', initials: 'NB' },
      memberships: [{ department: { code: 'architecture' }, role: { code: 'executive' }, title: 'Architect', manager: { userId: 'u-2' } }],
    } }
    expect(await service.login('nikhil.bose@kennix.in', 'pw')).toMatchObject({ role: 'architect', managerId: 'u-2' })
    replies['POST /auth/token/'] = { status: 200, body: { access: 'a', refresh: 'r', user: { id: 'u-1', email: 'i', name: 'Ishaan', initials: 'IB' }, memberships: [{ department: { code: 'sales' }, role: { code: 'executive' }, title: '', manager: null }] } }
    expect(await service.login('ishaan.bhatia@kennix.in', 'pw')).toBeNull()
  })

  it('loads the state with the access token', async () => {
    signIn()
    const state = await new ApiArchitectureService().getState()
    expect(state.estimates[0].journeyId).toBe('KX-2026-000212')
    expect(state.projects[0].journeyId).toBe('KX-2026-000196')
    expect(calls[0]).toMatchObject({ method: 'GET', url: '/architecture/state/', auth: 'Bearer access-1' })
  })

  it('sends each action to its endpoint with the portal’s values', async () => {
    signIn()
    const service = new ApiArchitectureService()
    await service.saveClientRequirement('KX-2026-000212', { A4: 'Self-occupation' }, actor)
    await service.submitClientRequirement('KX-2026-000212', { A4: 'Self-occupation' }, actor)
    await service.uploadQuotation('KX-2026-000212', { number: 'QT-1', amount: 0, fileName: 'q.pdf', notes: '' }, actor)
    await service.completeStep('KX-2026-000178', 's3b', { consultant: 'Geo-Tech' }, actor)
    await service.recordPayment('KX-2026-000152', { amount: 2420000, reference: 'NEFT-1', paidAt: '2026-11-15T06:00:00.000Z' }, actor)
    await service.signOff('KX-2026-000161', 'cp2', 'Right', actor)
    await service.reassign('estimate', 'KX-2026-000212', 'u-2', 'On leave', actor)
    expect(calls.map(call => `${call.method} ${call.url}`)).toEqual([
      'PUT /architecture/estimates/KX-2026-000212/requirement/',
      'POST /architecture/estimates/KX-2026-000212/requirement/submit/',
      'POST /architecture/estimates/KX-2026-000212/quotation/',
      'POST /architecture/projects/KX-2026-000178/steps/s3b/complete/',
      'POST /architecture/projects/KX-2026-000152/payments/',
      'POST /architecture/projects/KX-2026-000161/checkpoints/cp2/sign-off/',
      'POST /architecture/estimates/KX-2026-000212/reassign/',
    ])
    expect(calls[0].body).toEqual({ answers: { A4: 'Self-occupation' } })
    expect(calls[2].body).toMatchObject({ amount: null, fileName: 'q.pdf' })
    expect(calls[3].body).toEqual({ answers: { consultant: 'Geo-Tech' } })
    expect(calls[6].body).toEqual({ architectId: 'u-2', reason: 'On leave' })
  })

  it('shows the backend’s reason and what is missing when an action is refused', async () => {
    signIn()
    replies['POST /architecture/estimates/KX-2026-000212/quotation/'] = { status: 400, body: { code: 'quotation_incomplete', message: 'The quotation needs a few more details', missing: ['Amount'] } }
    const failure = await new ApiArchitectureService().uploadQuotation('KX-2026-000212', { number: 'QT-1', amount: 0, fileName: 'q.pdf', notes: '' }, actor).catch(error => error)
    expect(failure).toBeInstanceOf(ArchitectureError)
    expect(failure).toMatchObject({ message: 'The quotation needs a few more details', missing: ['Amount'] })
  })

  it('refreshes an expired access token once, then signs out', async () => {
    signIn()
    let first = true
    replies['POST /auth/token/refresh/'] = { status: 200, body: { access: 'access-2', refresh: 'refresh-2' } }
    vi.mocked(fetch).mockImplementationOnce(async () => { first = false; return new Response('{}', { status: 401 }) })
    await new ApiArchitectureService().getState()
    expect(first).toBe(false)
    expect(JSON.parse(localStorage.getItem(TOKEN_KEY)!)).toEqual({ access: 'access-2', refresh: 'refresh-2' })
  })
})
