# Beacon: Incident & On-Call Manager

Beacon routes production alerts to the right on-call engineer, suppresses
duplicate alerts, escalates automatically when nobody responds, and reports
how quickly a team resolves incidents. It's a small, focused take on the
incident-response problem that tools like Frigga's Shankh address.

## Features

- JWT authentication with admin / engineer roles
- Services with ordered escalation policies (L1 → L2 → L3) and ack timeouts
- Alert webhook (API-key protected) with deduplication
- Incident lifecycle: triggered → acknowledged → resolved, with a full timeline
- Background escalation job
- Simulated notifications (in-app)
- Dashboard: open incidents, MTTA, MTTR, severity counts, suppressed alerts
- Editable post-mortem, pre-filled on resolution

## Tech stack

MongoDB (Atlas) · Express · React (Vite) · Node.js · Jest + Supertest ·
JWT, bcrypt, express-validator, helmet

## Architecture

[Simple diagram or short description: React → /api (Express) → Mongoose → MongoDB;
alert webhook → dedup → incident; escalation job polling every 10s]

Backend layout: routes → controllers → models, with middleware (auth, validation, errors)
and utils/jobs. [Include your folder tree.]

### Key design decisions

- Partial unique index on `fingerprint` (open incidents only) prevents duplicate
  incidents even under concurrent alerts
- State changes use atomic `findOneAndUpdate` with the expected state, so double
  acknowledge or double escalation can't happen
- Central error handler returns a consistent JSON error shape

## Setup

**Prerequisites:** Node 20+ (or 22), a MongoDB Atlas cluster or local MongoDB

```bash
git clone https://github.com/amolmankar18/beacon && cd beacon
cd server && npm install && cp .env.example .env   # fill in values
cd ../client && npm install
```

`.env` values: [list each variable with a one-line description; never real secrets]
Note: include the database name in `MONGO_URI` (`.../beacon?retryWrites=...`).

## Run

```bash
cd server && npm run dev      # API on http://localhost:5001
cd client && npm run dev      # UI on http://localhost:5173
```

First registered user becomes admin.

## Testing

```bash
cd server && npm test
```

[What is covered, number of tests passing, plus manual workflow checklist]

## Known limitations

- Notifications are simulated (no real phone/WhatsApp/Slack delivery)
- Escalation job runs inside the API process; multiple instances would need a queue
- JWT stored in localStorage (XSS trade-off); no refresh tokens or rate limiting
- Alerts are matched by exact service + title, so renamed alerts won't group
- [anything you found while testing]

## Troubleshooting

- macOS: port 5000 is used by AirPlay Receiver, so the API uses 5001
- Missing database name in `MONGO_URI` silently writes to the `test` database
