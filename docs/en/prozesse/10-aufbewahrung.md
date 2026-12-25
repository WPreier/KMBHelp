# Retention and deletion

Type: `retention`

## Why

Tax and payroll records have long retention periods. The DSGVO still requires a deletion concept for what is not subject to those periods.

## What the app must be able to do

Master data per data location: name (BMD, file server, backup, M365, scan, helpdesk DB), which data type, period in years or “until end of mandate plus n”, whether backups follow the same period or have a shorter technical overlap, last review.

A review ticket every 365 days.

IP logs and public search terms follow the shorter periods from `docs/sicherheit.md` and are deleted technically, not only marked.

## Not

The app does not delete BMD databases. It reminds and documents the decision.
