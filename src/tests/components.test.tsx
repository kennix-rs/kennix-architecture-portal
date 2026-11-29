import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../App'
import { AUTH_KEY, AuthProvider } from '../contexts/AuthContext'
import { DataProvider } from '../contexts/DataContext'
import { ToastProvider } from '../contexts/ToastContext'
import { previewUsers } from '../data/fixtures'

function renderAt(path: string, userId?: string) {
  localStorage.clear()
  if (userId) localStorage.setItem(AUTH_KEY, JSON.stringify(previewUsers.find(user => user.id === userId)))
  return render(<MemoryRouter initialEntries={[path]}><AuthProvider><ToastProvider><DataProvider><App/></DataProvider></ToastProvider></AuthProvider></MemoryRouter>)
}

beforeEach(() => localStorage.clear())

describe('Architecture portal', () => {
  it('shows the sign-in page with the Architecture preview accounts', () => {
    renderAt('/login')
    expect(screen.getByText('Sign in to your Kennix architecture workspace.')).toBeInTheDocument()
    for (const user of previewUsers) expect(screen.getByText(user.name)).toBeInTheDocument()
  })

  it('shows an architect’s tiles on the home page', async () => {
    renderAt('/home', 'a-nikhil')
    const tile = async (label: string) => (await screen.findByText(label)).closest('a')!
    // Nikhil: Shalini Verma and Harsh Vardhan still need a quotation; five active projects; Arvind Saini waits for sign-off.
    expect(within(await tile('Quotations to upload')).getByText('2')).toBeInTheDocument()
    expect(within(await tile('Active projects')).getByText('5')).toBeInTheDocument()
    expect(within(await tile('Waiting for sign-off')).getByText('1')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your design desk' })).toBeInTheDocument()
  })

  it('lists the estimates Sales sent, with the quotation upload after the requirement call', async () => {
    renderAt('/estimates?view=to-quote', 'a-nikhil')
    expect(await screen.findByText('Shalini Verma')).toBeInTheDocument()
    expect(screen.getByText('Harsh Vardhan')).toBeInTheDocument()
    expect(screen.queryByText('Ritu Bansal')).not.toBeInTheDocument()
    cleanup()
    renderAt('/estimates/KX-2026-000212', 'a-nikhil')
    expect(await screen.findByRole('heading', { name: 'Shalini Verma' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Mark the call done/ })).toBeInTheDocument()
    expect(screen.getByText(/Requirement call with the customer/)).toBeInTheDocument()
    expect(screen.getByText(/Standard · ₹2,000\/sq ft/)).toBeInTheDocument()
  })

  it('opens a project on its current stage with the stages before it done', async () => {
    renderAt('/projects/KX-2026-000196', 'a-nikhil')
    expect(await screen.findByRole('heading', { name: 'Gurleen Kaur' })).toBeInTheDocument()
    const stage5 = screen.getByRole('region', { name: 'Stage 5: Preparation of two architectural designs' })
    expect(within(stage5).getByText('In progress')).toBeInTheDocument()
    expect(within(stage5).getByLabelText(/Design A: name/)).toHaveValue('Courtyard plan')
    expect(within(stage5).getByRole('button', { name: /Mark stage 5 done/ })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: /^Stage 3:/ })).getByText(/Done/)).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: /^Checkpoint 1:/ })).getByText('Locked')).toBeInTheDocument()
  })

  it('shows the requirement checklist with what Sales already recorded', async () => {
    renderAt('/projects/KX-2026-000184?tab=requirements', 'a-shreya')
    expect(await screen.findByText('Customer requirement checklist')).toBeInTheDocument()
    expect(screen.getByText('I. Budget & material preferences')).toBeInTheDocument()
    expect(screen.getAllByText('From Sales').length).toBeGreaterThan(5)
    expect(screen.getByRole('button', { name: /Mark stage 2 done/ })).toBeInTheDocument()
  })

  it('lets a Team Lead sign off an architect’s checkpoint but not their own', async () => {
    renderAt('/approvals', 'a-farhan')
    const row = (await screen.findByText('Arvind Saini')).closest('tr')!
    expect(within(row).getByText('You')).toBeInTheDocument()
    const own = screen.getByText('Ankit Mittal').closest('tr')!
    expect(within(own).getByText('Head of Architecture')).toBeInTheDocument()
    cleanup()
    renderAt('/projects/KX-2026-000161?tab=stages', 'a-farhan')
    expect(await screen.findByRole('button', { name: /Sign off/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Sign off/ }))
    // The next stage opens; the checkpoint shows as done.
    await waitFor(() => expect(within(screen.getByRole('region', { name: /^Stage 9:/ })).getByText('In progress')).toBeInTheDocument())
    expect(within(screen.getByRole('region', { name: /^Checkpoint 2:/ })).getByText(/Done/)).toBeInTheDocument()
  })

  it('keeps the Team page for Team Leads and the Head', async () => {
    renderAt('/team', 'a-shreya')
    expect(await screen.findByText('This area is restricted')).toBeInTheDocument()
  })

  it('shows a handed-over project as read-only', async () => {
    renderAt('/projects/KX-2026-000139', 'a-shreya')
    expect(await screen.findByText(/Handed over to the Project Management team/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Reassign/ })).not.toBeInTheDocument()
  })
})
