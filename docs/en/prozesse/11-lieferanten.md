# Supplier and cloud approval

Type: `supplier`

## Why

FinanzOnline, M365, backup cloud, and the scan service are not private experiments.

## Fields before status “approved”

- Name, purpose
- Processing location (country)
- AVV present (date)
- Confidentiality agreement present (date), in addition to the AVV
- Subprocessors known yes/no, list as text
- Subject-matter approved by, on

Without an AVV date and without a confidentiality date the status stays `draft`. Remote support (`04-fernwartung.md`) rejects providers in status `draft`.

## Not

No automatic credit check, no contract storage beyond the date and the file note. The PDF stays in the firm’s existing filing system. The app stores the reference.
