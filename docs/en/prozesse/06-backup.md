# Backup and restore

Type: `backup_test`

## Why

A green backup icon does not restore a payroll database.

## Rules

- Subject-matter requirement that the knowledge article records: daily, second copy separate from the network, third copy off-site (3-2-1). The app does not back up the firm’s data itself. It holds the evidence of tests for the systems the helpdesk supports.
- At least every 90 days a ticket for each critical system (payroll, accounting, mail, file store). The system creates the follow-up ticket on successful close.
- Mandatory fields: which system, which state (date of the backup), whether it was actually restored, where to, result, duration, who.

## Own backup of KMBHelp

PostgreSQL of the helpdesk app is backed up daily. Instructions in `docs/installation-linux.md`. That is infrastructure, not a client backup.
