# SANMAIL — Send. Track. Know.

An AI-native email client whose differentiator is **WhatsApp-style delivery and read status**:
single grey tick = sent, double grey = delivered, **double blue = confirmed read**.

This repository is a working full-stack application, not a mock-up. It runs today with no
accounts or API keys (demo mode, all data local) and switches to real sending, receiving,
storage and AI the moment the environment variables exist.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production bundle in dist/
```

Sign in with any email + an 8-character password — in demo mode credentials never leave the browser.

---

## What actually works in demo mode

| Area | Behaviour |
| --- | --- |
| Auth | Sign in / sign up, session persisted, sign out, account menu |
| Inbox | Unified inbox, Primary/Promotions/Social/Updates, unread, star, important, pin, snooze, archive, spam, trash, priority inbox, threaded reading |
| Composer | To/Cc/Bcc with contact + history autocomplete, duplicate and typo detection, rich text, attachments (read into the message, 15 MB cap), templates, signature, schedule send, read-receipt and open-tracking switches, undo send |
| Sending | Real pipeline: `sending → sent → delivered → opened (estimated) → read (confirmed) → replied`, with failures and bounces. For SANMAIL recipients the read is confirmed and the ticks turn blue; for external recipients the open is labelled **estimated** |
| Tracking dashboard | 8 live metrics, per-message event timeline, per-recipient breakdown, delivery/read/reply rates, "simulate confirmed read" for demos |
| Follow-up center | Unanswered sent mail, overdue and upcoming, one-click AI follow-up draft (draft only — never auto-sent) |
| SAN AI | Local engine: generate, rewrite (professional / shorter / longer / grammar / friendly), 6 reply styles, summaries, action items, deadlines, questions, priority scoring, natural-language search, agent chat |
| Search | `"unread from recruiters"`, `"has:pdf"`, `"emails I haven't replied to"`, `"from last monday"` — with the interpreted filters shown |
| Contacts | CRUD, groups, favourites, notes, duplicate detection, CSV import/export |
| Settings | Tracking defaults, receipt policy, notifications, DND, working hours, OOO, templates, signatures, integration status, data export, reset |
| UX | Desktop three-pane, tablet, mobile with bottom nav and full-screen composer, dark mode, keyboard shortcuts (`c` compose, `/` search, `g i` inbox, `g t` tracking) |

## What needs configuration (and says so, instead of faking it)

- **Real sending / receiving** — requires an email provider key and a verified domain.
- **Multi-user data, auth, storage, realtime** — requires Supabase.
- **Hosted AI** — requires an AI provider key; without one the local engine runs.
- **Google / Microsoft sign-in** — requires OAuth clients; the buttons explain this rather than pretending.

Settings → Integrations shows each service, its exact environment variables, and a
"going live" checklist. Status is read from `/.netlify/functions/health`; nothing shows
a green chip it has not earned.

---

## Architecture

```
src/                      React 18 + TypeScript + Vite + Tailwind
  lib/ai.ts               SAN AI local engine (generation, replies, summaries, NL search)
  lib/analytics.ts        tracking metrics and per-recipient rollups
  lib/seed.ts             demo mailbox: 24 messages across every status
  state/store.tsx         reducer + persistence + the delivery pipeline simulator
  components/             StatusTicks, MailList, Reader, Composer, TrackingTimeline, …
  views/                  Auth, Tracking, FollowUp, Contacts, Settings, AI workspace

netlify/functions/
  send-email.ts           auth → provider adapter → tracking id → first event
  inbound-email.ts        webhook → owner lookup → store → realtime push
  track.ts                /t/open (pixel, estimated) · /t/click · /t/read (confirmed)
  ai.ts                   server-side OpenAI/Gemini proxy, 501 when unconfigured
  health.ts               integration status (booleans only, never keys)

supabase/schema.sql       24 tables, indexes, FKs, RLS policies, triggers, storage bucket
```

### The tick model

```
draft → sending → sent → delivered → opened(estimated) → read(confirmed) → replied
                                    ↘ failed / bounced
```

- `opened` is recorded from a tracking pixel and is **always** marked `confidence: estimated`.
- `read` is recorded only from a SANMAIL read confirmation (`/t/read/:id`, in-app read) or a
  provider read-receipt webhook — `confidence: confirmed`. That is what turns ticks blue.
- Each event stores `source`, `confidence`, `occurred_at` and optional detail, so the UI can
  always explain *why* a message shows the state it does.

---

## Going live

1. **Supabase** — create a project, run `supabase/schema.sql`, set `SUPABASE_URL`,
   `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
2. **Sending domain** — add it to Resend / Postmark / SendGrid / SES and publish SPF, DKIM and
   DMARC. Never send as a domain you do not own.
3. **Environment** — set `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM`, `TRACKING_BASE_URL`.
4. **Inbound** — route the provider's inbound webhook to `/.netlify/functions/inbound-email`
   and set `INBOUND_WEBHOOK_SECRET`.
5. **AI** — set `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` (calls are server-side only).
6. **Deploy** — `netlify deploy --prod` (or connect the repo). `netlify.toml` already declares
   the build, functions directory and `/t/*` redirects.
7. Re-open Settings → Integrations; the chips turn green only when `health` reports configured.

Secrets rule: `VITE_*` variables are compiled into the browser bundle. Only the Supabase URL
and anon key may live there. Every other key is read inside a Netlify Function.

## Known limits of this build

- Demo mode simulates provider events with timers; it does not contact a real mail server.
- Browser push notifications need a service worker and HTTPS — available after deploy.
- IMAP polling for arbitrary mailboxes is scaffolded in the schema (`email_accounts.provider`),
  not implemented as a poller.
- SES adapter expects `ACCESS_KEY:SECRET:REGION` in `EMAIL_API_KEY`; for production use the
  AWS SDK with SigV4 signing.
