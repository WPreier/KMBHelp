# Orders and procurement

Type: `procurement`

## Amount rules

| Net amount | Path |
|---|---|
| under 100 Euro | Ticket is created without a supervisor and can be ordered by the helpdesk |
| 100 to 500 Euro | Workflow: supervisor must approve. Until then status `waiting_approval` |
| above | Status `manual`. No built-in approval button. Handling outside, note in the ticket |

Limits are admin settings, default 100 and 500. Currency EUR.

## Fields

Item, reason, net amount, supplier (does not have to be approved if there is no data processing — otherwise the supplier process first), requested date, supervisor email.

## Supervisor

The first version asks for the email and sends a link with a one-time token. The supervisor is not necessarily in the AD group HelpdeskAdmins. The link allows only this one decision, not ticket reading beyond that. Validity 7 days.

## Evidence

Amount, threshold, decision, who, when.
