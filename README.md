# Kennix Architecture & CRM

React/TypeScript preview of the KENNIX Architecture portal: the stage after Sales. Built from the "Architecture CRM page" document (2026-11-29): the KENNIX master process flow and the Architecture team's customer requirement checklist. It runs in one of two modes:

- **API mode** (`VITE_DATA_MODE=api`, with `VITE_API_URL` pointing at the backend's `/api/v1`): `ApiArchitectureService` uses the KENNIX backend (`kennix-rs/kennix-backend`, `/architecture/`), which enforces the same rules with the same messages and answers in this portal's own shapes. Sign-in uses real accounts (JWT; Architecture members only); the clock is the real time. An estimate's Sales side (stage, quotation, sharing, closing) is the Sales lead itself, so the quotation uploaded here is the one Sales shares; Sales' Interested and Payment Received open the estimate and the project.
- **Preview** (the default): `LocalArchitectureService` keeps its own sample data in `localStorage`, on a demo clock that starts Mon 16 Nov 2026, 10:00 IST.

## Preview logins

Password `Preview@123` for all. The sign-in page offers these accounts only in `npm run dev` and in the browser preview mode; a build on the live API (`VITE_DATA_MODE=api`) neither shows them nor contains the password, unless `VITE_PREVIEW_LOGINS=true`. The accounts:

- `nikhil.bose@kennix.in`: Architect (reports to Farhan)
- `shreya.kulkarni@kennix.in`: Architect (reports to Farhan)
- `farhan.siddiqui@kennix.in`: Architecture Team Lead (reports to Leena)
- `leena.desai@kennix.in`: Head of Architecture

Architects see their own estimates and projects, the Team Lead their team's, the Head everything. Only the Team Lead and the Head can reassign work and sign off checkpoints.

## Workflow

- **Estimates (before the token):** when Sales marks a customer *Interested*, the journey shows here with the Sales summary (package on top). On the requirement call with the customer and Sales, the architect opens **Client Requirement** from the client page and fills in the full checklist (sections A–I, Sales' answers prefilled; a draft can be saved). Submitting it marks the call done and keeps the answers on the client page. Then the architect uploads the rough quotation as an attachment: the actual price may vary ±20%. Sales shares it on WhatsApp (*Under Negotiation*), closes the deal and collects the token.
- **Projects (after the token):** Sales' *Payment Received* hands the journey over as project `KX-PR-<year>-<number>` (the reference the customer sees in the Client Portal). It follows the master process flow:
  1. Sales to Architecture & CRM handover (handover call, commitments)
  2. Detailed customer requirement gathering: the checklist, sections A–I (basic details, land, family and lifestyle, building and floors, elevation style, Vastu, parking and external, electrical/plumbing/smart home, budget and materials). What Sales recorded is filled in; the items marked * are needed to finish the stage.
  3. 3A land document verification (Legal) and 3B soil testing & land survey (contractor or consultants), in parallel; *Issues found* stops the project until resolved
  4. Technical feasibility (FSI, setbacks, floors allowed, regulations, site limitations); *Not feasible* stops it
  5. Two architectural designs (floor plans and elevation each)
  6. Customer discussion & design modifications (each discussion recorded; one design chosen)
  - **Checkpoint 1:** architectural plan approval & freeze (customer approval + sign-off)
  7. 7A structural design and 7B MEP design, in parallel
  8. Integrated design coordination
  - **Checkpoint 2:** structural & integrated design freeze (sign-off)
  9. BOQ & final construction cost estimate from the contractor
  10. Final quotation discussion with the customer
  - **Checkpoint 3:** final quotation, specifications & plan freeze (customer approval + sign-off; the Head signs off when the final quotation is more than ±20% from the rough one)
  11. Tri-party agreement (customer, contractor, KENNIX)
  12. Initial payment: 20% of the final quotation, 10% frozen amount and 10% construction process. The token paid to Sales counts towards it (applied to the frozen amount first). Done when the full 20% is received.
  13. Statutory approvals & GFC drawings
  - **Checkpoint 4:** construction readiness (agreement, payment, approval and GFC in place; sign-off)
  14. Handover to the Project Management team (joint meeting with the architect, contractor and project manager). The project is then read-only here.
- **Rules:** a stage opens once everything before it is done, and a done stage is frozen. Every stage lists what it still needs. Checkpoints are signed off by a Team Lead or the Head, never by the project's own architect; a Team Lead's own projects go to the Head. A reviewer can send a checkpoint back with a reason.
- **Screens:** Home (quotations to upload, active projects, sign-offs, payments due, handed over; longest in stage; projects by stage; estimates), Estimates, Projects, Pipeline by stage, Approvals, Team (Team Lead / Head), Profile.

## Sample data

The estimates continue the Sales demo: Shalini Verma (212) and Harsh Vardhan (215) are Interested with the requirement call fixed, Ritu Bansal (205) and Kunal Ahuja (209) are Under Negotiation, Manav Sethi (201) is Closed awaiting the token. Gurleen Kaur (196), the Sales demo's Payment Received journey, is at stage 5 (designs), as the website's Client Portal shows. Ten earlier journeys (139–190) exist only in this demo, one at each part of the flow; Ankit Mittal (171, the Team Lead's own) and Rohit Bhalla (158, final quotation +23.9%) wait for the Head's sign-off. The preview clock starts at Monday 16 Nov 2026, 10:00 IST. Saved data uses `kennix.architecture.state.v2`. Uploads keep the file name only.

## Run and check

API mode against a local backend: `VITE_DATA_MODE=api npm run dev -- --port 5179` (the backend's development CORS allows port 5179).

```bash
npm install
npm run dev -- --port 5179
npm run lint && npm run typecheck && npm test && npm run build
```
