# Incident management

Type: `incident`

## Why

Payroll run, UVA, FinanzOnline, ELDA, and scanners must not sit idle just because nobody wrote down the call.

## Triggers

Mail, web, app, phone call, or walk-in. A mail to the helpdesk is checked by the local Ollama server. Every sender is asked. SUPPORT becomes a ticket, ANTWORT attaches to an existing ticket, SPAM is only marked as read. Importance is P1 very important, P2 important, P3 when convenient, or P4 not classified. If the server is unreachable, the mail stays unread. If the query takes longer than 5 minutes, a ticket is created with low importance and the default category. `helpdesk@ppc.at` receives the error mail first via Graph and otherwise via the local Postfix. The same address receives the open warnings once a day from 7 a.m., if any are open. The staff member who takes the call records a phone call or walk-in under source `phone` or `walkin`.

## Steps

1. Create a ticket with category, `impact`, and due date. If the due date is missing, ask or set it to the next known filing date of the category.
2. Set priority according to `docs/ticketkatalog.md`.
3. Assignee from skill and calendar. For a mail the worker does this: the first active person with the skill who is free.
4. P1: calendar block after `CALENDAR_DELAY_P1` minutes, delivery immediately. P2 waits `CALENDAR_DELAY_P2` minutes (60), P3 waits `CALENDAR_DELAY_P3` minutes (240). Duration is `CALENDAR_DEFAULT_MINUTES` (30) until Phase 6 supplies its own estimate. An info to on-call goes to `ONCALL_EMAIL` for P1. Empty means: no mail.
5. Fix or escalate to the software vendor. Escalation is a comment with target and time, not a new unowned ticket.
6. Close only with a solution description, effort in minutes, and whether a knowledge article is needed.

## Evidence

Each of the six events is a row in `ticket_event`.

## Not

No separate problem-management board. Recurring incidents become visible through the knowledge page and the FAQ, because solved tickets are searchable.
