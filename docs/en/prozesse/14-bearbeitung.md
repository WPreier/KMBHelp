# Handling by the helpdesk

This process belongs to Phase 9. It is not built earlier. The work list exists only after sign-in and stays without description, sender, and comments.

## Ticket page

A signed-in staff member of the group `HelpdeskAdmins` opens `/mitarbeit/ticket/{nummer}`. The calendar from Phase 4 already records this path. They may change all fields. They may not change satisfaction.

They can save an explanation on the ticket.

They can mark the ticket as done. That closes it and stores a mail as a draft in the Drafts folder of `GRAPH_MAILBOX`. The subject names the ticket and its number. The text says that it is solved and asks for a short reply if it was solved to satisfaction. Below that is the direct link `/mitarbeit/ticket/{nummer}` and the text of the original report. The mail is not sent. Every action writes a line to the log, without the report text.

## Satisfaction

The user’s reply is read and attached to the ticket as soon as an AI provider with endpoint, region, and AVV is configured. The AI records one of three states:

| State | Color | Form |
|---|---|---|
| satisfied | yellow | smiling mark |
| neutral | green | neutral mark |
| dissatisfied | orange | dissatisfied mark |

The marks are SVG, not emoji. Only the user’s reply sets the state, and only when the AI provider is configured with endpoint, EU region, key, and AVV. Otherwise the reply stays unread. The staff member sees the state and cannot switch it.

## Mails from the staff member

A button stores a draft to the requester with the sentence that the staff member is now working on this ticket. Below that is the direct link to the ticket and the text of the original report.

A follow-up question is saved on the ticket and also stored as a draft to the user. This mail also names the direct link and below it the text of the original report.

Without Microsoft 365 approval no mail is invented. The action replies that the draft cannot be created. Replies to reporters stay drafts. The error mail after an Ollama query over 5 minutes goes first via Graph to `MAIL_ERROR_TO`. If that fails, the local Postfix sends it to `MAIL_SMTP_TO`.

## Mailbox

The page shows the mails in the mailbox `helpdesk@kmbcloud.at` that are not yet a ticket. The worker creates one when Ollama classifies the mail as support, or when a query takes longer than 5 minutes. If the server is unreachable, the mail stays unread. Every still-unread mail can be converted to a ticket by hand.

If a mail is accepted as a ticket, the application stores the reason. Later detection should learn this reason.

If a ticket is marked as a misinterpretation, exactly this ticket is deleted and the reason is stored. Detection should learn from that that such a mail must not become a ticket. Other tickets remain. `ticket_event` stays append-only for all other operations. This deletion is the only exception and only for misinterpretation.

## Ollama

Helpdesk mails go to the local Ollama server `MAILCHECK_AI_URL`, model `MAILCHECK_AI_MODEL`. Delivery is `http://192.168.191.131:11434` and `gemma4:12b`; `gemma4:26b` and `qwen3.8:27b` are also possible. How a new Debian machine is set up with Ollama and these models and entered in the configuration is in `docs/ollama-debian.md`. Per cycle the unread mails are checked one after another; only one request goes to the AI at a time. `SEARCH_AI_ENDPOINT` is not asked for this. Microsoft 365 Copilot is not switched on for this. The test stand of 28.10.2026 is in `docs/schnittstellen.md`. Every sender is checked. SUPPORT becomes a ticket, the category is created if needed, and a unique importance sets P1 (very important), P2 (important), or P3 (when convenient). If importance is not unique, the model writes P4 (not classified); if the line is missing, the worker asks once. ANTWORT attaches to an existing ticket. SPAM is marked as read. A query waits at most 5 minutes.

If the agent reports that a mail should become a ticket, category, priority, user, and staff member are created. The staff member must be active and available according to their Microsoft 365 calendar. For them a mail with the ticket number, all ticket details, and the original mail as attachment sits as a draft in the Drafts folder. Sender is `GRAPH_MAILBOX`.
