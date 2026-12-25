# Security and data-protection incident

Type: `security_incident`

## Why

Ransomware, phishing with a client connection, and a payslip sent to the wrong recipient have a clock.

## Fields

`detected_at`, deadline `detected_at + 72 Stunden`, affected (system, groups of people in categories, not the whole payroll list in plain text), isolated yes/no, management informed (who, when), data protection informed (who, when), client notification needed yes/no/open.

## Steps in the interface, in this order

1. Isolate — checklist: affected device off the network, lock the account, do not write the password in the ticket.
2. Management.
3. Data protection.
4. Only after that, technical repair as comments.

P1 is the default. Downgrade only with a reason.

## Not

The app does not itself report to the data protection authority.
