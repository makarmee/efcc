# EFCC design system

The public pages and editor take their shared palette and control styles from [the global stylesheet](../src/app/globals.css). The site keeps the Hero’s gradients and showcase treatment. The editor uses the same colors for its command bar, configuration sidebar, dialogs, and preview workspace.

## Theme tokens

| Role | CSS variables | Light | Dark |
| --- | --- | --- | --- |
| Page and raised panel | `--background`, `--surface` | `#f6f8fc`, `#fff` | `#0b1222`, `#121d31` |
| Inset surface and hover | `--secondary`, `--hover` | `#eaf0f9`, secondary surface | `#101a2c`, `#19273e` |
| Text and supporting text | `--foreground`, `--muted` | `#111b2e`, `#495971` | `#f1f5ff`, `#aebbd0` |
| Dividers and control outlines | `--border`, `--control-border` | `#cad4e3`, `#77869d` | `#34435e`, `#697e9b` |
| Primary, on-primary, and selected surface | `--primary`, `--primary-foreground`, `--selection` | `#164ec9`, `#fff`, `#e1ebff` | `#93baff`, `#101a2c`, `#1c3155` |
| Workspace | `--workspace` | `#e8eff9` | `#080f20` |
| Accent and on-accent | `--accent`, `--accent-foreground` | `#d6fa45`, `#141c08` | `#d6fa45`, `#141c08` |
| Warning, error, and success | `--warning`, `--destructive`, `--success` | `#874900`, `#a32335`, `#156143` | `#ffd27a`, `#ff9aaa`, `#83deb8` |

Tailwind v4 exposes the roles through `@theme inline`, including `bg-surface`, `bg-selection`, `border-control`, `text-muted`, and `text-warning`. Interactive borders use the stronger control outline. The focus ring follows the primary color and uses the system highlight in forced-colors mode. Scrollbars use the control outline as their thumb color and keep native sizing.

Shared controls use a 44 px minimum height, an 8 px icon gap, and an 8 px corner radius. Panels and dialogs use a 12 px radius. `shadow-panel`, `shadow-popover`, and `shadow-workspace` cover surface elevation, floating menus and dialogs, and the preview surround. Use the Tailwind spacing scale for padding and groups. Poppins is the interface font, with 400 for body text, 500 for labels and navigation, 600 for actions, 700 for section headings, and 800 for the Hero.

## Reusable controls

- `ThemeSwitcher` is shared by the public header and editor. The public mobile header presents it inside Menu. Sun, Moon, and Monitor represent Light, Dark, and System. The checkmark and `aria-checked` identify the selected mode.
- Use Enter or Space to open the theme menu. Arrow keys move through the choices and Home and End jump to either end. Enter or Space applies a choice. Escape closes the menu and returns focus to the trigger. Tab closes the menu and continues through the page. The root provider stores the preference and updates System mode when the operating system appearance changes.
- `ui-button` supplies the shared button surface and border. Use `ui-button-primary` for confirmation, `ui-button-accent` for the editor’s Export action, and `ui-button-danger` for destructive confirmation. The site’s creation buttons use the same accent palette.
- `ui-field` styles text, number, date, search, and select controls. Keep their native input types, validation, and labels. Active selections use the blue selected surface with their existing indicators.
- `ui-dialog` supplies elevation, corners, and the modal backdrop. Use `ui-notice` with the warning or error modifier where needed. Keep the dialog’s existing focus, close, and submit behavior.
- `ControlTooltip` displays help on hover and keyboard focus. The owning button supplies its own accessible name. Editor control icons use Lucide’s default stroke with 16 px for compact controls and 18–20 px for main actions.

The workspace grid, card surround, and empty-card notice are HTML interface elements. The card canvas and detached PNG renderer use the template configuration, original artwork, and dedicated card fonts. [Editor rendering and controls](editor-ui.md) · [PNG export](card-export.md)
