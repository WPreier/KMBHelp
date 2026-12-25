# Handrail

Status 08.11.2026, release V 0.2.13, branch `phase/12-haerten`.

The visible design language is Leitstand and is in `docs/design/leitstand.md`.

The handrail is what one holds on to when the corridor gets long. For KMBHelp that means: a continuous helpdesk application in which reporters and staff feel safe. The motto is “Wir kümmern uns”. This sheet records where the corridor already has a rail, where one still searches, and which connections fit later. None of this is built in as a new function in V 0.2.13. The stack decision in `docs/stack-entscheidung.md` remains binding. The night watch in `docs/nachtwache.md` says what must not go outside in the process.

## What already feels continuous

The public page and the app speak the same API. Ticket erfassen, the list, search, FAQ, language and light/dark sit in fixed places. Date is `dd.MM.yyyy`. Priority in everyday use is named “Sehr wichtig”, “wichtig”, “bei Gelegenheit” and “nicht eingeordnet” (P4). The visible number, for example `26-0091`, remains.

After sign-in, role and email are at the top, below that Abmelden. The menu starts with Ticket erfassen, then own open tickets, all open tickets, closed tickets and Dashboard. A user sees only their own and closes nothing. A helpdesk account sees the firm.

The ticket page remembers the formatted text, the time and the last editor. Fertig asks. PDF erstellen does not close. The checkbox sets active and inactive immediately. The mail to a new handler goes out with the assignment. The M button asks the same follow-up question as the list.

The services, KI-Mailtest and the entire inbox live under Verwaltung and only for administrators. A test names the duration in seconds and shows a wait cursor meanwhile. Unread rows in the inbox are bold. T opens the check with this mail. G on a dark background means unread, U on a light background means read. The worker still works only on unread messages.

Knowledge has two levels, described in `docs/prozesse/12-wissen.md`: a short public FAQ and the raw text for the team only. Search says in one sentence why a hit came.

## Where one still holds on because the next grip is missing

These are observations from the build and from operations so far, not measurements from a user study. The order is the one in which a normal day stalls.

### The reporter afterwards does not know who is taking care

Ticket erfassen ends with a number in the list. A sentence on the next page is missing: “Wir haben das unter 26-0091. Die Liste zeigt den Stand.” The mail that today sits as a draft in Outlook needs the same calm. The staff member must know that the draft is there and that they send it themselves. A short notice after Fertig, after the follow-up question and after handover would make the motto visible without taking sending out of the app. Sending remains in Outlook, because the app stores drafts and does not send itself.

### The ticket page has many equally loud buttons

M, PDF, Fertig, the checkbox and Save sit side by side. The most frequent grip of the day should be one: save and continue. Fertig remains the second, with the question. PDF and the follow-up question may be quieter. At 390 pixel width the main grip must be reachable without sideways scrolling.

### The inbox is a wide table

Sender, To, Cc, date, subject, Message-ID, In-Reply-To, References and text sit in one row, because those are exactly the fields of the AI check. On a narrow window one scrolls sideways. For everyday use sender, date, subject and whether the row is unread are enough at first. The other fields can sit collapsed under the row. The bold unread row remains.

More than 500 messages show the newest 500 and say so. An older mailbox later needs paging, not an even wider table.

### The subject is the public sentence

What is in the subject is in the list after sign-in. At the field the sentence is missing: “Keine Mandantennamen. Den Zusammenhang in die Beschreibung.” That is at the same time the notice from the night watch.

### The dashboard names figures, not yet the next grip

Own figures and firm figures are there. Missing is the one open item that is next today: the oldest P1, the unanswered follow-up question, the mail that did not become a ticket. One line with a link is enough. A second board is not needed. The stack decision does not allow a problem-management board.

### Knowledge sits next to the work, not in the work

The header has Wiki. The FAQ is public as soon as someone releases it. On the ticket page “dazu gibt es eine Anleitung” is missing when category or subject hits a released article. The raw text of a closed ticket becomes that only after the checklist “redigiert”. Publishing automatically would be the opposite of “wir kümmern uns”: then a client name would sit in the FAQ.

### Sign-in is right and still long

Domain password, then passkey or one-time code, is the lock from `docs/sicherheit.md`. The QR code appears when the code is missing. What is missing is a sentence that explains the second step as care and not as a hurdle: “Der zweite Schritt gehört zu diesem Konto. Danach bleibt die Anmeldung auf diesem Gerät leichter.” Teste Passkey jetzt is the right check grip. It may remain under the everyday button.

### Service faults are under Tests

A red cross says which service does not answer. On the dashboard one no longer sees that. For everyday use one line on the dashboard “ein Dienst meldet sich nicht” with a link to Tests is enough. The seven individual checks remain there.

## Connections that someone named

Every idea is measured by whether it makes the day shorter and whether client content leaves the house. None of this is built.

### Microsoft Teams

A channel into which only the sentence goes: number, priority, category, link to the ticket page. No subject if a client name can stand in it, and no description text. The recipient is a helpdesk group that must sign in to see the text.

That fits later as a small addition next to Graph, not as a second ticket system. For that a new decision next to `docs/stack-entscheidung.md` is needed, a secret only in the environment file and the same admin barrier as for the mailbox. Slack would be the same grip. One of the two, not both on the first day. Teams is closer because mail and calendar already sit at Microsoft.

### Slack

The same boundary as Teams. Slack is worthwhile only when the team really stands there. A second channel with the same text only doubles the place one has to look. As long as the firm works in Teams or in mail, Slack stays out.

### Wiki

A wiki is already connected: the link in the header and the FAQ in the app. A second wiki would split the guides. The next grip is to point from the ticket to the existing article and to create an FAQ draft only empty of names and numbers. That is stated so in `docs/prozesse/12-wissen.md`.

### Obsidian

A vault on the laptops that mirrors the database copies confidential material onto devices that we do not guard like the server. That contradicts the night watch.

What would fit: a human exports an already redacted article as Markdown and places it in the vault themselves. The app pushes no ticket data there. A live sync is not a goal.

### A search on the web

An open question may be looked up by a human. The ticket text, the subject and the mail must not go of their own accord to a public search. Google, another search engine and a public model are the same door for that.

What would fit: a field “Suchbegriff” next to the ticket description. The page opens the search in a new window with the sentence that the human just typed. Next to it is first the own search over FAQ and resolved, redacted articles. The own answer comes before the foreign one.

Microsoft 365 Copilot is not selected by that. Mail review remains on the Ollama server in the own network.

## Order if we follow up the handrail

1. After capture and after Fertig a sentence that says what now applies and who sends the draft.
2. On the ticket page one main grip, the other buttons quieter, also at 390 pixels.
3. In the inbox first sender, date, subject and unread. Expand the rest.
4. At the subject the notice without client names.
5. On the dashboard the one next thing and the one line when a service is silent.
6. From the ticket to the existing guide, never the raw text automatically into the FAQ.
7. Only after that Teams with a sentence without ticket text, and the search field that opens only the self-typed term.

Obsidian and Slack stay out until a concrete workstation needs them and the boundary from this sheet goes with them.
