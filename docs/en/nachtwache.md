# Night watch

Status 08.11.2026, release V 0.2.13, branch `phase/12-haerten`.

This night watch is the security picture of the running app. It says which door already has a lock, where someone could still apply leverage, and what holds against that. It is not legal advice and not an attack handbook. The binding rules are in `docs/sicherheit.md`. Crypto inventory, RSA/ECDSA migration path and the dependency report at any time are in `docs/sicherheitsreport.md` (`pnpm security:report`). CRA evidence and sealing: `docs/cra/` (`pnpm cra:evidence`). What stands here as open is not built in in this state. Phase 12 remains open until field test, seal tenant and API TLS are done. The emergency sheet is in `docs/notfallblatt.md`.

The code that lay on `phase/12-haerten` on 08.11.2026 was checked: sign-in, session, public tickets, mail, model, files, administration and the new admin pages. No intrusion against the running server was attempted.

## What is already locked

| Door | Lock |
|---|---|
| Ticket list | Only after sign-in. Without a session the lists answer with 401. No description text, no sender, no comments, no secret link. |
| Ticket content | Only after a session. A session with an open one-time code does not see it. A user sees only tickets they themselves reported and cannot close them. |
| Helpdesk and local admin | See handling. The group is named helpdesk or HelpdeskAdmins. |
| Domain password | Goes to the directory service and is not stored, not logged and not given to the model. |
| Local admin | One account, password only as Argon2id hash. Create only via `pnpm install:helpdesk`. The website does not change this password. |
| Session | Cookie `HttpOnly`, `SameSite=Lax`, additionally `Secure` on HTTPS. Valid for 30 days and renewed after one day. Sign-out deletes cookie and session. |
| Writing calls | Need the CSRF token of the session. |
| Sign-in | At most 10 attempts per address in one minute. Create ticket likewise 10, public search 30, a status change 30, a procurement decision 20. |
| Test sign-in | `ALLOW_TEST_AUTH` ends the API in production before it accepts requests. |
| localhost | In development the socket from `127.0.0.0/8` or `::1` is administrator without sign-in. In production that does not apply. `X-Forwarded-For` does not make a local admin out of that. |
| Production | Only `192.168.36.0/24` and `192.168.191.0/24`. Other visitors receive 403. |
| Administration from outside | Additionally the network list. Empty means: nobody from outside. |
| MCP service account | Bearer comparison in constant time; shorter than 16 characters counts as not set. |
| Files on the ticket | Type and size before storing, afterwards the content must match the extension. HTML and programs stay out of the default. |
| Wiki text | Is first neutralized as text and then shown as heading, bold, italic and link. A link may be `https`, a file in the ticket or a plain file name. |
| Model | Sees social-security number, IBAN, card patterns and an obvious date of birth only masked. The decision stores hash and output, not the ticket text. |
| Helpdesk mailbox | Administrators only. The list shows the masked text. The unmasked source goes only to the individual check for KI-Mailtest. |
| Graph pages | A follow-up page is read only if it starts with `https://graph.microsoft.com/`. |
| Log | `ticket_event` and `login_audit` are append-only. The logger redacts cookie, password, code, token, the mail test and the query. |
| Secrets | Do not live in Git. On the server in `/etc/kmbhelp/kmbhelp.env`. The templates in the repository have empty secrets. |

## Where someone could still apply leverage

The order is the one in which a failure hurts. For each point it is stated what holds against it today and what is still missing.

### 1. The proxy must set the client address itself

The MFA waiver for an office network reads `X-Real-IP` and otherwise the first address from `X-Forwarded-For`, but only if the socket is the API itself or localhost. The delivered nginx and Apache file sets both headers to the address that arrives at the proxy and does not append an address brought along.

If that is missing on the running nginx, a browser can claim an office address. Then the one-time code would be waived. The domain password would remain necessary. A localhost admin does not arise from that, because the socket counts for that.

Countermeasure that already stands in the example file and must look the same on the server:

```nginx
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $remote_addr;
```

`proxy_pass` remains `http://192.168.36.55:3000`. Switching to `127.0.0.1` would in production show every visitor as loopback, and the API then answers with 403.

### 2. A mail may persuade the model

The worker believes the class that Ollama reads from the mail. SUPPORT creates a ticket, ANTWORT attaches to an existing ticket, SPAM is only marked as read. The sender is what Graph delivers as From. A mail can ask in the text for a particular class. Masking does not change this request.

Against that today: an unreadable or unreachable answer creates no ticket from a whim, SPAM becomes no ticket, and a misinterpretation can be remembered as `mail_lesson`. Missing is an upper bound on how many mails a sender may trigger per day.

### 3. KI-Mailtest can occupy the model for a long time

An administrator sends a text to the same Ollama interface as the worker. A query waits up to five minutes; a retry and the importance question come in addition. The route has no rate limit of its own. nginx without `proxy_read_timeout 360s` and `proxy_send_timeout 360s` often aborts after 60 seconds; the browser then shows “Die Daten konnten nicht geladen werden.” The text stays out of `activity.log`. The line names only the result sentence. The installation template and `docs/installation-linux.md` require these timeouts.

Against that: administrators only, and the logger redacts the body. Missing is a small upper bound per hour so that an open test does not slow down the firm’s mail review.

### 4. The inbox is a large, confidential list

The page shows up to 500 messages, newest first, with subject and masked text. Whoever may see the page thereby sees much of the mailbox `helpdesk@kmbcloud.at`. The unmasked text is no longer in this list. It is in the individual fetch response, because KI-Mailtest masks it itself once.

Against that the admin barrier holds. Missing is to allow the individual fetch only for an identifier that appeared in the same list, and not to leave the list lying in the browser after a few minutes. Sign-out deletes the session, not the already loaded tab.

### 5. Subject of the work list

The ticket list exists only after sign-in. The row shows the subject. If a client name stands in it, every signed-in helpdesk account sees it. The description remains hidden in the list. A subject that a reporter types freely is thus the visible part.

Against that training holds: no client names in the subject. Technically a notice directly at the Ticket erfassen field is missing.

### 6. Session on a shared machine

Thirty days are convenient and long. `SameSite=Lax` and the CSRF header make a call from a foreign website harder. They do not make it harder that someone continues working at an unlocked screen. Sign-out is there. A shorter life in the office, or an end when the browser is closed for administration, would be the next lock. The everyday session of staff can remain longer.

### 7. Graph right is the right of the app registration

The app reads and writes the mailbox and can create drafts and calendar entries. What the registration in Entra may do beyond that is not decided by this code. Too much right in Entra remains too much right, even if KMBHelp does not call it today. The application secret belongs only in the two environment files. A secret that stood in a chat is to be replaced.

### 8. Ollama stands in the own network

`MAILCHECK_AI_URL` points to `http://192.168.191.131:11434`. Whoever reaches this network reaches the model and can ask the same questions. KMBHelp does not check the caller of Ollama, because Ollama does not require that in this setup. Against that the network holds, not the app. A later hardening would be to accept Ollama only from kmbhelp.

### 9. Syslog is UDP

A message to the Syslog recipient can be lost on the way or imitated by someone else in the same network. The activity log in the database and the files under `/var/lib/kmbhelp/` remain the place of evidence. Syslog is the second bell, not the lock.

### 10. Emergency sheet

If kmbhelp fails, `docs/notfallblatt.md` applies: whom to call, how to isolate, where the backup is, who talks to clients. Tickets that are already in the database stay there. New mails wait unread in the mailbox as long as the worker is stopped. The built page comes from `/opt/kmbhelp/apps/web/dist`.

## What this night watch does not open

No additional service that accepts ticket texts is released here. A webhook without a check of origin, a search that sends the ticket text to a public website, and a second admin password would be new doors. `docs/handlauf.md` says which connections nevertheless fit the motto and which stay outside.

## Next locks, not yet built

1. On the server check that nginx replaces the two proxy headers and does not append them. Restarting the API afterwards is not needed for that.
2. `proxy_read_timeout 360s` and `proxy_send_timeout 360s` in the existing `location /api/` (Apache: `ProxyTimeout 360`), if a mail test breaks off.
3. An upper bound on how many SUPPORT mails a sender may trigger per day.
4. An upper bound for KI-Mailtest.
5. At the Subject field the sentence: no client names.
6. The emergency sheet lives under `docs/notfallblatt.md`.
