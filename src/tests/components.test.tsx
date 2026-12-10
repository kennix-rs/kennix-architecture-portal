import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../App'
import { AUTH_KEY, AuthProvider } from '../contexts/AuthContext'
import { DataProvider } from '../contexts/DataContext'
import { ToastProvider } from '../contexts/ToastContext'
import { previewUsers } from '../data/fixtures'
import { CHECKLIST, CHECKLIST_ITEMS } from '../lib/checklist'

function renderAt(path: string, userId?: string) {
  localStorage.clear()
  if (userId) localStorage.setItem(AUTH_KEY, JSON.stringify(previewUsers.find(user => user.id === userId)))
  return render(<MemoryRouter initialEntries={[path]}><AuthProvider><ToastProvider><DataProvider><App/></DataProvider></ToastProvider></AuthProvider></MemoryRouter>)
}

beforeEach(() => localStorage.clear())

describe('Architecture portal', () => {
  it('shows an empty sign-in form with no preview accounts', () => {
    renderAt('/login')
    expect(screen.getByText('Sign in to your Kennix architecture workspace.')).toBeInTheDocument()
    for (const user of previewUsers) expect(screen.queryByText(user.name)).not.toBeInTheDocument()
    expect(screen.queryByText(/Preview accounts|Preview@123/)).not.toBeInTheDocument()
    expect(screen.getByLabelText(/Work email/)).toHaveValue('')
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
    // No comment box: a Client Requirement button opens the full checklist on its own page.
    expect(screen.queryByPlaceholderText(/Floors, rooms, style/)).not.toBeInTheDocument()
    expect(screen.getByText(/Client requirement \(sections A–I\) submitted/)).toBeInTheDocument()
    expect(screen.getByText(/Standard · ₹2,000\/sq ft · about/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Project price/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: /Client Requirement/ }))
    expect(await screen.findByRole('heading', { name: 'Client requirement' })).toBeInTheDocument()
    for (const section of CHECKLIST) expect(screen.getByRole('heading', { name: `${section.id}. ${section.title}` })).toBeInTheDocument()
    expect(screen.getAllByText('From Sales').length).toBeGreaterThan(5)
    expect(screen.getByRole('button', { name: /Save draft/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Submit client requirement/ }))
    expect(await screen.findByText('The client requirement needs a few more details')).toBeInTheDocument()
  })

  it('submits the client requirement and keeps it on the client page', async () => {
    renderAt('/estimates/KX-2026-000215/requirements', 'a-nikhil')
    expect(await screen.findByRole('heading', { name: 'Client requirement' })).toBeInTheDocument()
    for (const item of CHECKLIST_ITEMS.filter(entry => entry.required)) {
      const field = document.getElementById(`req-${item.key}`)!
      if (field.tagName === 'INPUT' && (field as HTMLInputElement).type === 'radio') { if (!(field as HTMLInputElement).checked && !screen.getAllByRole('radio', { checked: true }).some(radio => (radio as HTMLInputElement).name === field.getAttribute('name'))) fireEvent.click(field) }
      else if (!(field as HTMLInputElement).value) fireEvent.change(field, { target: { value: item.kind === 'choice' ? item.options![0] : item.example } })
    }
    expect(screen.getByText(/ready to submit/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Submit client requirement/ }))
    // Back on the client page: the call is done and the answers are kept there, by section.
    expect(await screen.findByRole('heading', { name: 'Harsh Vardhan' })).toBeInTheDocument()
    expect(screen.getByText(/Client requirement submitted .+ · Nikhil Bose/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Client requirement' })).toBeInTheDocument()
    expect(screen.getByText('I. Budget & material preferences')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Edit client requirement/ })).toBeInTheDocument()
    expect(screen.queryByText(/Client requirement \(sections A–I\) submitted/)).not.toBeInTheDocument()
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

  it('adds and removes files on a stage’s file fields', async () => {
    renderAt('/projects/KX-2026-000196', 'a-nikhil')
    const stage5 = await screen.findByRole('region', { name: 'Stage 5: Preparation of two architectural designs' })
    const plans = within(stage5).getByRole('group', { name: /Design A: floor plans/ })
    expect(within(plans).getByText('Design-A-floor-plans.pdf')).toBeInTheDocument()
    fireEvent.change(within(plans).getByLabelText('Design A: floor plans'), { target: { files: [new File(['x'], 'Design-A-rev2.pdf', { type: 'application/pdf' })] } })
    expect(await within(plans).findByText('Design-A-rev2.pdf')).toBeInTheDocument()
    expect(within(plans).getByText('Design-A-floor-plans.pdf')).toBeInTheDocument()
    fireEvent.click(within(plans).getByRole('button', { name: 'Remove Design-A-floor-plans.pdf' }))
    expect(within(plans).queryByText('Design-A-floor-plans.pdf')).not.toBeInTheDocument()
    expect(within(plans).getByText('Design-A-rev2.pdf')).toBeInTheDocument()
  })

  it('shows the requirement checklist with what Sales already recorded', async () => {
    renderAt('/projects/KX-2026-000184?tab=requirements', 'a-shreya')
    expect(await screen.findByText('Customer requirement checklist')).toBeInTheDocument()
    expect(screen.getByText('I. Budget & material preferences')).toBeInTheDocument()
    expect(screen.getAllByText('From Sales').length).toBeGreaterThan(5)
    expect(screen.getByRole('button', { name: /Mark stage 2 done/ })).toBeInTheDocument()
  })

  it('lets a Team Lead sign off an architect’s checkpoint; customer-approved ones need no sign-off', async () => {
    renderAt('/approvals', 'a-farhan')
    const row = (await screen.findByText('Arvind Saini')).closest('tr')!
    expect(within(row).getByText('You')).toBeInTheDocument()
    // Rohit Bhalla's final quotation is 24% off the rough one, so checkpoint 3 waits for the Head.
    const head = screen.getByText('Rohit Bhalla').closest('tr')!
    expect(within(head).getByText('Head of Architecture')).toBeInTheDocument()
    // Ankit Mittal's customer approved checkpoint 1, so nobody signs it off: it isn't in the queue.
    expect(screen.queryByText('Ankit Mittal')).not.toBeInTheDocument()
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
