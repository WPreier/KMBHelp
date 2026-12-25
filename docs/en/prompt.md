# Request — IT helpdesk KMBHelp

Build an IT helpdesk for internal users of KMB Steuerberatung und Partner GmbH. This is an SME tax firm with payroll.

## Summary

- Comprehensive IT helpdesk app for KMB Steuerberatung & Partner GmbH. Brand name: KMBHelp
- Tickets are created by mail or in the browser
- Tickets can be viewed and edited with a web app, a smartphone app or by email

The firm processes third-party tax and payroll data under professional secrecy (in Austria primarily WTBG) plus GDPR. An outage during payroll or on a filing day is not a comfort issue, but a mandate and liability risk. The helpdesk must therefore treat deadlines, permissions and auditability the same way as “the printer is down”.

Languages: German, English, further languages as needed for switching.

## Processes that must be covered

| Process | Why here in particular | What the helpdesk does in concrete terms |
| --- | --- | --- |
| **Incident management** | Payroll, VAT return, FinanzOnline, ELDA and scanners must not stay down | Ticket with impact: does the incident block a filing or only one workstation? |
| **Requests (service requests)** | Access, devices, licenses, portal users, antivirus | Standard catalog instead of free text: new user, extend rights, laptop, scan station |
| **Identity and permissions (joiner–mover–leaver)** | Need-to-know is a professional duty, not a nice-to-have | Create account, role by task and client, lock everything on the last day |
| **Remote support and external IT** | A DPA alone is not enough under professional law | Own admin account, MFA, confidentiality agreement, access only on request and logged |
| **Changes and patches** | Updates of BMD, RZL, DATEV, Agenda, Windows, M365 | No update in payroll week; test, window, rollback |
| **Backup and restore** | Data loss of payroll and accounting data is existential | Daily, separated from the network (3-2-1), restore tested at least quarterly |
| **Security and data-protection incident** | Ransomware, phishing, payslips sent to the wrong recipient | Isolate, inform management and data protection, keep the 72-hour deadline in view |
| **Devices, licenses, specialist systems** | Expensive firm software, many portals, few people | Who has which device, which license, which certificate, which portal login |
| **Client data exchange** | USB stick and private mail are the usual leak | Approved channel: portal or encrypted transfer, not WhatsApp |
| **Retention and deletion** | Tax and payroll records have long retention periods; GDPR requires a deletion concept | IT knows where data lives, how backup and archive are excluded from or included in deletion |
| **Supplier and cloud approval** | FinanzOnline, M365, backup cloud, scan service | Check beforehand: location, DPA, subprocessors, confidentiality |
| **Knowledge** | The same incidents return every month | Short guides: ELDA error, smart card, VPN, scan jam, “FinanzOnline hangs”. See ticket system, FAQ and IT documentation with all resolved tickets |
| **Orders, procurement** | Procurement or ordering of hardware and software | All users can order new hardware and software. Under 100 euro without confirmation by the supervisor, 100 to 500 euro with workflow and confirmation by the supervisor, everything above must be handled manually |

## What must exist as a ticket catalog

The helpdesk must recognize these domain cases and prioritize them correctly, even when the solution sits with the software vendor:

- **Payroll:** payroll run, ELDA/social-security filing, SEPA/bank file, annual payslip, employer account, certificate expired
- **Tax:** FinanzOnline, LogistH, BMD, BMDGhost, VAT return, recapitulative statement, e-invoice, voucher image/DMS, export for the tax audit
- **Workstation:** scanners and printers (the voucher flow is business-critical), antivirus on the own workstation PC, home office/VPN, MFA
- **Access:** new employee, role change between payroll and tax, departure, intern, external supervisor
- **Security:** phishing mail with client reference, lost notebook, open mailbox

Priority depends on the deadline, not on volume. Blocked payroll or filing day is P1. A single scan station on the 3rd of the month is P2. “Outlook signature” is P3.

## Minimum rules, otherwise it stays theory

1. **One ticket path.** Calls and “quickly in passing” are recorded as well. Otherwise there is no evidence toward the client, the chamber or the data-protection authority.
2. **Separate admin accounts.** Nobody works with the domain admin in the payroll software.
3. **MFA everywhere** where client or payroll data lives: M365, VPN, FinanzOnline, firm software, backup.
4. **Offboarding on the last working day**, not “sometime”: AD/M365, VPN, specialist software, portals, email forwarding, notebook, token.
5. **Permission review** at least twice a year: orphaned accounts are the normal finding in firms.
6. **Change freeze** in payroll week and before known filing dates.
7. **Restore test** with a real restore of a payroll database, not only “backup was green”.
8. **No client data** in private messengers, private clouds or on unencrypted sticks. Notebooks with disk encryption.

## What an SME deliberately does not have to build

No separate problem-management board, no CAB with five roles, no CMDB project. A ticket system, a one-page role matrix, a change note (“what, when, by whom, rollback”) and an emergency sheet (whom to call, how to isolate, where the backup is, who talks to clients) are enough. Incident, request, permissions, change, backup and security incident are the six processes without which the rest does not hold.

This is organizational orientation, not legal advice. Confidentiality and retention details should be aligned by the firm with professional law and data protection, especially when German clients and thus GoBD come into play.

## Interfaces

1. Email interface to `helpdesk@kmbcloud.at`. Incoming mails are read by the service according to `WORKER_SCHEDULE` and checked by the local Ollama server. Every sender is asked. SUPPORT becomes a ticket, ANTWORT attaches to an existing ticket, SPAM is marked as read. Importance: P1 very important, P2 important, P3 when convenient, P4 unclassified. If the server is unreachable, the mail stays unread and nothing is created. If a query lasts longer than 5 minutes, a ticket with low importance and the default category is created, and `helpdesk@ppc.at` receives an error mail, first via Graph and otherwise via the local Postfix. The same address receives the open warnings once a day. `GET /api/health` reports `smtp`. If the model confirms support, a staff member with the required skill is entered, and the sender receives a ticket number with an assigned handler. An incoming mail does not close itself automatically via an FAQ. The ticket is created in the database and the assigned staff member receives an entry in their calendar. The subject is `Neues Ticket` plus the mail subject. The body contains the complete mail and a direct link to the ticket page. Duration starts at `CALENDAR_DEFAULT_MINUTES` (30) and can later be replaced by the AI. P1 starts at creation, P2 one hour later, P3 four hours later.
2. Website for users to capture tickets and to view open tickets by department.
3. Website for IT staff with open tickets and at most 10 tickets already in progress or closed, with description and time to resolution.
4. Website with FAQ.
5. Website with all resolved tickets and descriptions.
6. On all websites an AI-supported search across all information, prepared with a link to the respective page and a summary of why this page was found for this search.
7. Dashboard as a management page: a website showing tickets and completions, times and effort by period, switchable by day, week, month, quarter and year.
8. An admin page that is reachable only internally. There one can change the password of the admin user, reset MFA and assign skills, tasks and categories to helpdesk staff, so that the AI helper can assign a matching staff member together with that staff member’s calendar for every submitted ticket. For this, KMBHelp must access the Microsoft 365 calendar of every helpdesk staff member and be able to read there and create new appointments.
9. The user pages and tickets are freely available and may be used by anyone without authentication, including anonymously. On every access the IP addresses are recorded in the central database so that misconduct can be documented and followed up.
10. The administration pages and the dashboard may be opened only by authenticated users. Sign-in is by email and a query to the Windows Active Directory domain `kmbcloud.at` on the server `MADC1.kmbcloud.at` for the user group HelpdeskAdmins. The password must be checked against the Windows password. On first sign-in an MFA challenge or a passkey must be created and stored for the user. Subsequent sign-ins use email and MFA challenge or passkey. Administration is reachable only from `192.168.36.0/24` and `192.168.191.0/24`. In production, loopback is not free without sign-in. A forwarded address counts only if the socket is the API or loopback. The ticket list exists only after sign-in.
11. There is an admin account with a local username and password that is set once when the software is installed.
12. A central database used by the server with the websites and by the service for the mail retrieval in point 1. The AI agent should decide which one. Parameters: up to 100 accesses per second, relational, commonly used on the market, for Linux or Windows.
13. An API for remote control of all services named above.
14. An MCP for remote control of the API and all services named above.
15. One iOS and one Android app with a shared codebase that can access points 2, 3, 4, 6 and 7. The app must be secured with local MFA.
16. An installation procedure to install the app on all required systems. Separate documentation for integrating the iOS and Android apps via their developer accounts. This part is expected to be refined further.

## General notes on creating the app

The server is named `kmbhelp.kmbcloud.at`. The application is named `helpdesk.kmbcloud.at`. The email address is `helpdesk@kmbcloud.at`. The interfaces must be written in a programming language that Grok and Cursor will continue to understand well. The websites must be hostable on Linux with nginx and Apache. The programming language is left to the AI agent, but it must explain the choice. The website must be multilingual and react to the client’s language setting. It must look professional and be usable on PC, Mac, tablets and smartphones. It must include a light/dark switch. At the top is the KMB Steuerberatung logo with links to several internal websites (www, Home, Wiki), on the right the Malama logo with a link to `malama.at`. No cookie notices need to be shown. Website settings are stored in cookies that live on the user’s PC. If access to an external system is required, the AI agent must ask. All files in the `helpdesk` directory are freely available to the AI agent. Every single step and every single subprocess must be documented in a local Markdown file and thereby recorded. Names and designations follow usual GitHub practice.
