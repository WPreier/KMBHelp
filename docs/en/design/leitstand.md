# Design language Leitstand

The only visible design language of KMBHelp. Light and dark remain independently switchable.

## Purpose

The agent console for the working day on the ticket. Models Zendesk Garden and Freshdesk: dense tables, clear primary-blue action, little decoration. Reporters and staff find the same content, but the look says “decisions are made here”.

## References

- Zendesk: SF Pro 14/20, text `#2F3941`, primary `#1F73B7`, error `#CC3340`, success `#038153`
- Freshdesk: primary blue around `#3973e6`, 4px grid, Inter/Roboto proximity
- Dew (Freshworks): quieter surfaces, WCAG 2.2 AA

## Color (light)

| Token | Hex | Role |
|---|---|---|
| `--bg` | `#eef2f6` | Work surface (sidebar and content) |
| `--surface` | `#ffffff` | Forms and inputs |
| `--ink` | `#2f3941` | Text |
| `--muted` | `#68737d` | Meta |
| `--line` | `#d8dee4` | Grid |
| `--green` | `#1f73b7` | Primary action (blue) |
| `--focus` | `#144a75` | active focus |
| `--danger` | `#cc3340` | Error |
| `--warn` | `#ad5918` | Warning |
| `--ok` | `#038153` | Success |
| `--table-head` | `#e3e9ef` | Table header |
| `--table-odd` / `--table-even` | `#f7f9fb` / `#e8eef4` | Rows |
| `--nav-active-*` | `#f7c6c6` / `#c62828` | active page |
| `--nav-hover-*` | `#cfe8fb` / `#0d47a1` | Hover |

Dark: slate `#121820` / `#1a222c`, primary `#4d9fd6`.

## Typography

- **IBM Plex Sans** 400 / 500 / 600, locally under `apps/web/public/fonts/`
- Tighter titles (about 1.35rem in the identity)
- Table headers uppercase, smaller tracking, denser scan
- Date input and display: `dd.MM.yyyy`

## Shape and spacing

- Radius 4px (tool, not soft UI)
- Control height 40px
- Tighter page padding: `1.25rem 1rem 3rem`
- Shadow only 1px, almost flat
- Gap from sidebar to content: about 0.85rem

## Layout

- Home page: File a ticket (`/`)
- From 960px: left rail 15rem with main menu and administration, same height and same background as the content
- Content on the right without a max-width constraint in the shell
- Below 960px: menu again horizontal at the top, no loss of pages

## Components

| Element | Rule |
|---|---|
| Primary button | Blue, square |
| Table header | uppercase, discreet, page colors |
| Open tickets | fixed column widths, without age, checkbox “open” without text |
| Ticket panel | sharp border, light shadow |
| Nav active | light red bar, light red text, rounded |
| Nav hover | light blue bar, dark blue text (not when active) |

## Motion

None. Pace comes from density and scan path.

## Do / Don’t

- Do: priority and status in one glance zone
- Do: admin links in the same rail as the work
- Don’t: marketing hero or large illustrations
- Don’t: violet or neon as primary color

## Acceptance

- Rail visible from desktop, withdrawn on mobile
- Tables and forms readable at 390px
- Light/dark without JavaScript errors
- Fonts without an external CDN
