# Devices, licenses, specialist systems

Type: `asset` for changes to this inventory. The inventory itself is master data.

## Why

Expensive firm software, many portals, few people. Who holds the certificate must not live only in one person’s head.

## Tables

- Device: name, serial number, owner (name, no private address required), location, encryption yes/no/unknown, issued on, returned on.
- License: product, quantity, expiry, where the evidence is kept (path or vault entry name, never the license key in plain text).
- Certificate: system, expiry, reminder at 30 and 7 days as a ticket.
- Portal: name (FinanzOnline, ELDA, M365, backup, scan, other), no password. Only: which account, MFA yes/no, subject-matter owner.

## Not

No CMDB, no automatic network scan, no agent on the PCs in this version.
