# Sicherheit — KMBHelp

Hersteller (CRA Art. 13): **Ing. Wolfgang Preier**, Penguin Power Communication (PPC), Sportplatzgasse 3, 7441 Pilgersdorf, Österreich · https://ppc.at · preier@ppc.at · +43 664 8585826.

## Schwachstellen melden

Bitte vertraulich an **preier@ppc.at** (später security@ppc.at), nicht als öffentliches Issue mit Exploit-Details.

- Eingangsbestätigung binnen 2 Werktagen  
- Koordinierte Offenlegung nach Korrektur  
- Aktiv ausgenutzt: Meldepflichten nach CRA Art. 14 (Hersteller PPC)

Verfahren: [`docs/cra/vulnerability-handling.md`](docs/cra/vulnerability-handling.md).

## Sicherheitsnachweise

- Abhängigkeiten und Krypto: `pnpm security:report` · [`docs/sicherheitsreport.md`](docs/sicherheitsreport.md)  
- CRA-Evidence und Versiegelung: `pnpm cra:evidence` · [`docs/cra/README.md`](docs/cra/README.md)  
- Laufende Artefakte: `/var/lib/kmbhelp/cra/` (Produktion) bzw. `%LOCALAPPDATA%\kmbhelp\cra\`
