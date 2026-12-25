# Remote support and external IT

Type: `remote_support`

## Why

A data processing agreement does not replace professional secrecy.

## Steps

1. The supplier must be on file and the fields AVV date and confidentiality-agreement date must be filled. Otherwise no start.
2. Access only on request: ticket to “released”, time window mandatory.
3. The provider’s admin access is its own account, never an employee’s password. The app does not store the password, only the account name and where it is kept.
4. The provider’s MFA is a checklist item.
5. After the window: ticket to “access ended” with the time. If `window_end` has passed and `ended_at` is empty, the dashboard shows the case with a link to `/mitarbeit/ticket/{nummer}`.

## Evidence

Release, window, account name, end. No session recordings in this version.
