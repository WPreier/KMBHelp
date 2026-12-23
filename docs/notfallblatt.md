# Notfallblatt

Eine Seite für den Fall, dass `kmbhelp` ausfällt, Graph fehlt oder Ollama nicht antwortet. Die ausführlichen Wege stehen in `docs/betrieb.md` und `docs/installation-linux.md`.

## Wen anrufen

| Rolle | Wer | Weg |
|---|---|---|
| Hersteller und Technik | Ing. Wolfgang Preier, Penguin Power Communication | `preier@ppc.at`, +43 664 8585826 |
| Helpdesk der Kanzlei | Postfach der Anwendung | `helpdesk@kmbcloud.at` |
| Fehler der Mailprüfung | dieselbe Strecke wie die Tagesmail | `helpdesk@ppc.at` |

Mit Mandanten spricht die Kanzlei, nicht der Helpdesk-Server und nicht der Hersteller allein.

## Wie isolieren

1. `sudo systemctl stop kmbhelp-worker` — keine neue Mail wird gelesen oder verschoben.
2. `sudo systemctl stop kmbhelp-api` — die API nimmt keine Anmeldung und kein Ticket mehr an.
3. Wenn die Website selbst falsch ausliefert: `sudo systemctl stop kmbhelp-web`. SeDat und Seda nur anhalten, wenn der Host kompromittiert ist; andere Sites auf demselben Listener fallen dann mit aus.
4. Netz: die API hört auf `192.168.36.55:3000`. Produktion nimmt nur `192.168.36.0/24` und `192.168.191.0/24` an. Von außen bleibt Port 3000 zu.

Nicht `sedat --resetconfig` und nicht `seda --resetconfig`. Die Live-Dateien `/etc/sedat/sedat.toml` und `/etc/seda/seda.toml` gehören nicht ins Git.

## Wo das Backup liegt

Stündlich: `/var/backups/kmbhelp/kmbhelp-yyyyMMdd-HH.backup`. Dateien älter als sieben Tage werden gelöscht. Zurückspielen nur auf eine leere Testdatenbank oder nach der Anleitung in `docs/betrieb.md`:

```bash
sudo -u postgres pg_restore --dbname=kmbhelp --clean --if-exists /var/backups/kmbhelp/kmbhelp-yyyyMMdd-HH.backup
```

Das Datenbankpasswort steht nicht in der Sicherung und nicht in diesem Blatt.

## Was stehen bleibt

Tickets, die schon in der Datenbank stehen, bleiben dort. Neue Mails warten ungelesen im Postfach, solange der Worker steht. Die gebaute Seite liegt unter `/opt/kmbhelp/apps/web/dist`. Ohne Graph legt der Worker keine Entwürfe an. Ohne Ollama bleibt die Mail ungelesen.
