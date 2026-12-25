# Emergency sheet

One page for the case that `kmbhelp` fails, Graph is missing or Ollama does not answer. The detailed paths are in `docs/betrieb.md` and `docs/installation-linux.md`.

## Whom to call

| Role | Who | Path |
|---|---|---|
| Manufacturer and technology | Ing. Wolfgang Preier, Penguin Power Communication | `preier@ppc.at`, +43 664 8585826 |
| Helpdesk of the firm | Mailbox of the application | `helpdesk@kmbcloud.at` |
| Errors of mail review | the same path as the daily mail | `helpdesk@ppc.at` |

The firm talks to clients, not the helpdesk server and not the manufacturer alone.

## How to isolate

1. `sudo systemctl stop kmbhelp-worker` — no new mail is read or moved.
2. `sudo systemctl stop kmbhelp-api` — the API no longer accepts sign-in or a ticket.
3. If the website itself delivers wrongly: `sudo systemctl stop kmbhelp-web`. Stop SeDat and Seda only if the host is compromised; other sites on the same listener then fail as well.
4. Network: the API listens on `192.168.36.55:3000`. Production accepts only `192.168.36.0/24` and `192.168.191.0/24`. Port 3000 stays closed from outside.

Do not use `sedat --resetconfig` and not `seda --resetconfig`. The live files `/etc/sedat/sedat.toml` and `/etc/seda/seda.toml` do not belong in Git.

## Where the backup is

Hourly: `/var/backups/kmbhelp/kmbhelp-yyyyMMdd-HH.backup`. Files older than seven days are deleted. Restore only onto an empty test database or according to the guide in `docs/betrieb.md`:

```bash
sudo -u postgres pg_restore --dbname=kmbhelp --clean --if-exists /var/backups/kmbhelp/kmbhelp-yyyyMMdd-HH.backup
```

The database password is not in the backup and not on this sheet.

## What remains

Tickets that are already in the database stay there. New mails wait unread in the mailbox as long as the worker is stopped. The built page lives under `/opt/kmbhelp/apps/web/dist`. Without Graph the worker creates no drafts. Without Ollama the mail stays unread.
