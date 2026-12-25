# Ticket catalog and priority

## Types

Every case is a ticket with `type`:

| type | Process document |
|---|---|
| `incident` | prozesse/01-stoerung.md |
| `request` | prozesse/02-service-request.md |
| `access` | prozesse/03-identitaet.md |
| `remote_support` | prozesse/04-fernwartung.md |
| `change` | prozesse/05-aenderung.md |
| `backup_test` | prozesse/06-backup.md |
| `security_incident` | prozesse/07-sicherheitsvorfall.md |
| `asset` | prozesse/08-geraete-lizenzen.md |
| `data_exchange` | prozesse/09-mandantendaten.md |
| `retention` | prozesse/10-aufbewahrung.md |
| `supplier` | prozesse/11-lieferanten.md |
| `knowledge` | prozesse/12-wissen.md |
| `procurement` | prozesse/13-beschaffung.md |

## Domain categories (selection list, not only free text)

Payroll

- Payroll run
- ELDA / social-security filing
- SEPA / bank file
- Annual payslip
- Employer account
- Certificate expired

Tax

- FinanzOnline
- LogistH
- BMD
- BMDGhost
- VAT return
- Recapitulative statement
- E-invoice
- Voucher image / DMS
- Tax-audit export

Workstation

- Scanner
- Printer
- Antivirus on the workstation PC
- Home office / VPN
- MFA

Access

- new employee
- role change payroll / tax
- departure
- intern
- external supervisor

Security

- phishing with client reference
- lost notebook
- open mailbox

Procurement

- Hardware
- Software

Free text remains for the description. The category is mandatory.

## Priority

Priority follows the deadline and the impact, not the tone.

| Level | Rule | Examples |
|---|---|---|
| P1 | Filing, payroll or a firm-wide security situation is blocked or the deadline is today | Payroll run is stopped, FinanzOnline on the filing day, ransomware |
| P2 | one workstation or one device, the voucher flow is impaired, but the firm can work around it | one scan station on the 3rd of the month |
| P3 | no deadline reference | Outlook signature |

The AI proposes the level. A human can change it. The change is an audit event with a mandatory reason.

Additionally the field `impact`: `filing` (filing), `payroll` (payroll run), `workplace` (one place), `cosmetic`.

`impact` in `filing` or `payroll` and due today or overdue forces P1, even if the reporter or the AI sends P3. If the same due date is after today, or it is missing, the level remains P2. `workplace` is P2, `cosmetic` is P3. The level sent along does not change this rule. A later change by a human is a separate event with a reason.

## Standard catalog for requests

Instead of an empty form the reporter chooses an entry. Every entry has category, type, skill (`skill`), target minutes, checklist:

- Create user
- Extend rights
- Laptop
- Scan station
- Check antivirus
- Portal user
- Renew certificate
- Offboarding last working day
- Plan change with rollback
- Restore backup (test)
- Approve supplier
- Order hardware
- Order software

Further entries are admin data, not a deployment.
