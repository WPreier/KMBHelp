# Changes and patches

Type: `change`

## Why

Updates of BMD, RZL, DATEV, Agenda, Windows, and M365 must not fall into the payroll run.

## Fields

What, when, who, rollback, affected systems, whether a freeze window is touched.

## Freeze window

Table `change_freeze`. Default, changeable by admin: working days 1 to 5 of each month, plus manually maintained filing days.

In a freeze window the app stores the change only with `exception_reason`. Without a reason, no save.

## Flow

1. Create with rollback text. Without rollback, no status “approved”.
2. A helpdesk staff member approves. No committee.
3. After execution: result `done` or `rolled_back`.

## Not

No CAB with five roles.
