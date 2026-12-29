# Vanguard LLP — Corporate Law Firm Back-Office Portal

Stage 2 Frontend Application built for a mid-size corporate law firm's back-office staff to manage legal records with **server-side pagination**, **bulk actions with confirmation**, **immutable audit history**, and **CSRF + double-submission protection** on every write action.

## Tech Stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript
- **Component Library:** Custom shadcn/ui-style primitives built on **Radix UI** (`dialog`, `alert-dialog`, `select`, `checkbox`, `dropdown-menu`, `tabs`, `tooltip`, `label`, `slot`) + `lucide-react` + `sonner`
- **Styling:** Tailwind CSS with a refined corporate legal design system (`Inter` + `Newsreader` serif headings, deep navy primary, brass accent, tabular numerals)
- **Validation:** `zod` schemas shared across API routes
- **API & Persistence:** Next.js Route Handlers with 64 seeded corporate legal matters and 42+ audit log entries (in-memory singleton store ready for Postgres/Prisma swap in production)

## Deliverables

1. **Executive Overview (`/`)**
   - Portfolio KPI cards (Active Matters, Under Review / Pending Signature, Privileged Records, 7-day Audit Events & Security Blocks)
   - Practice area distribution bars, status breakdown, upcoming deadlines, and live audit feed
2. **Server-Side Paginated Legal Records (`/records`)**
   - Full server-side pagination, sorting (`matterNumber`, `title`, `practiceArea`, `status`, `contractValue`, `dueDate`, `updatedAt`), debounced search, and multi-facet filtering (Status, Practice Area, Confidentiality, Assigned Partner)
   - Explicit **Loading (skeleton)**, **Error (with Retry + Test Error State toggle)**, and **Empty (with Clear Filters CTA)** states
   - Create / Edit record modal dialog with inline validation and reason-for-change audit note
   - Slide-over Record Detail Drawer with full metadata and per-record audit trail
   - Audited CSV export
3. **Bulk Actions with Confirmation**
   - Persistent contextual bulk action bar when 1+ records are selected (supports cross-page selection)
   - Bulk Status Update, Bulk Reassign Partner, Bulk Confidentiality Classification, Bulk Archive, Bulk Restore, and Bulk Export Selected
   - Accessible `AlertDialog` confirmation modal previewing affected records, optional compliance justification, and active CSRF/Idempotency token readout
4. **Audit History View (`/audit`)**
   - Server-side paginated chronological log filterable by category tabs (`All`, `Record Changes`, `Bulk Actions`, `Security & CSRF`), action type, severity, staff actor, and search
   - Expandable rows displaying **before/after field diffs**, audit ID, request ID, batch ID, source IP, CSRF verification status, and Idempotency-Key

## Special Constraint: CSRF & Double-Submission Protection

Every mutating endpoint (`POST /api/records`, `PATCH /api/records/[id]`, `POST /api/records/bulk`, `POST /api/records/export`) enforces both protections:

### 1. CSRF Protection (Signed Double-Submit Pattern)
- `GET /api/csrf` issues:
  - `vl_sid` (`HttpOnly; SameSite=Strict; Path=/`) session identifier
  - `vl_csrf` (`SameSite=Strict; Path=/`) containing `<nonce>.<HMAC-SHA256(secret, sid:nonce)>`
- Every write request must include `X-CSRF-Token` matching the `vl_csrf` cookie, pass `Origin`/`Host` verification, and pass constant-time `crypto.timingSafeEqual` HMAC verification.
- Invalid or missing tokens return `403 Forbidden` (`CSRF_INVALID`) and record a `security.csrf_blocked` critical event in the Audit History.

### 2. Double-Submission Protection (Client Lock + Server Idempotency)
- **Client-side:** `useGuardedMutation` maintains a synchronous `inFlightRef` lock that blocks rapid double-clicks before React re-renders disabled states, disables submit buttons with spinners, and attaches a unique `Idempotency-Key` UUID per attempt.
- **Server-side:** `beginIdempotentRequest` validates the `Idempotency-Key` header and payload SHA-256 hash:
  - Concurrent duplicate while in flight → `409 Conflict` (`REQUEST_IN_FLIGHT`) + `security.duplicate_prevented` audit event
  - Same key reused with different payload → `422 Unprocessable Entity`
  - Completed duplicate replay → replays the original response with `X-Idempotent-Replay: true` without mutating records twice or duplicating audit entries

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verification Commands

```bash
npm run typecheck
npm run build
npm run start
```

## Security Self-Check (cURL Example)

```bash
# 1. Verify missing CSRF token is blocked (expects 403 CSRF_INVALID)
curl -i -X POST http://localhost:3000/api/records \
  -H "Content-Type: application/json" \
  -d '{"title":"Unauthorized Test"}'

# 2. Fetch signed CSRF cookie & token
curl -c cookies.txt -s http://localhost:3000/api/csrf
```

## Deployment (Vercel)

1. Push this repository to GitHub.
2. Import the repo in [Vercel](https://vercel.com/new).
3. Add environment variable `CSRF_SECRET` (a random 32+ byte hex string).
4. Deploy — Vercel automatically detects Next.js and builds the preview URL.
