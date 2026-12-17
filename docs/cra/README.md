# CRA — Cyber Resilience Act für KMBHelp

KMBHelp ist ein **Produkt mit digitalen Elementen** im Sinne der Verordnung (EU) 2024/2847. Hersteller ist Penguin Power Communication (Ing. Wolfgang Preier), siehe `docs/hersteller.md` und `SECURITY.md`.

Diese Ablage ist die **technische Dokumentation und der Nachweisrahmen** in Git. Laufende Versiegelungsartefakte und Siegel-Nachweise liegen **nicht** im Git, sondern unter:

| Umgebung | Verzeichnis |
|---|---|
| Produktion (`kmbhelp`) | `/var/lib/kmbhelp/cra/` |
| Entwicklung (Windows) | `%LOCALAPPDATA%\kmbhelp\cra\` |
| Überschreiben | `CRA_DIR` |

Öffentliche Transparenzseiten gibt es derzeit **nicht**.

## Versiegelte Nachweise (Minimum nach CRA)

Nur das, was Anhang I / Art. 13 und die technische Dokumentation typischerweise verlangen — nicht mehr:

| Artefakt | CRA-Bezug | Datei im Laufverzeichnis |
|---|---|---|
| SBOM (CycloneDX) | Anhang I Teil II Nr. 1 | `sbom.cdx.json` |
| Sicherheitsbericht | Teil II Nr. 2–3, Art. 13 Abs. 7 | `sicherheitsreport.md` (+ optional JSON) |
| Schwachstellenbewertungen (VEX-Vorstufe) | Teil II Nr. 2, 4 | `bewertungen.toml` |
| Produktidentität (Version, Commit, Lizenz) | Anhang VII, Produktbeschreibung | `produkt.json` |
| Technisches Dokumentationspaket | Art. 31 / Anhang VII | `technik-dok.hashlist.json` (Hashes der Dateien unter `docs/cra/` + `SECURITY.md`) |
| CVD-/Meldepolitik | Teil II Nr. 5–6 | Hash von `SECURITY.md` (bereits in der Hashliste) |

Nicht versiegelt: Ticketdaten, Mandantendaten, Geheimnisse, Roh-Logs, Expo-Dev-Toolchain-Lärm.

Erzeugen und optional versiegeln:

```bash
pnpm cra:evidence          # Artefakte schreiben, ohne Seal
pnpm cra:evidence -- --seal  # Hashes an ppc-sealservice senden und Nachweise ablegen
```

Seal-Client: `@kmbhelp/ppcseal` gegen `PPCSEAL_URL` (Produktion `https://seals.ppc.at`, lokal `http://127.0.0.1:8092`). Mandant: `PPCSEAL_CLIENT` + `PPCSEAL_SECRET` (Platzhalter leer = kein Versand).

## Dokumente in diesem Ordner

| Datei | Inhalt |
|---|---|
| [risikobewertung.md](risikobewertung.md) | Cybersecurity-Risikobewertung (Art. 13 Abs. 3) |
| [checkliste-anhang-i.md](checkliste-anhang-i.md) | Anhang I Teil I und II mit Nachweisstatus |
| [vulnerability-handling.md](vulnerability-handling.md) | Schwachstellenbehandlung |
| [supportzeitraum.md](supportzeitraum.md) | Supportzeitraum |
| [technische-dokumentation.md](technische-dokumentation.md) | Index Anhang VII |
| [versiegelung.md](versiegelung.md) | Was versiegelt wird und warum |
| [eu-konformitaetserklaerung.md](eu-konformitaetserklaerung.md) | Entwurf EU-Konformitätserklärung |

## Bezug

- `docs/sicherheitsreport.md` — laufender Krypto-/Abhängigkeitsreport
- `docs/nachtwache.md` — Sicherheitsbild der App
- `docs/sicherheit.md` — Verschwiegenheit und Betriebsregeln
- ppc-sealservice API: `POST /v1/hashes`, `GET /v1/nachweis/{hash}`
