---
name: Sigura
description: Antarmuka pengumpulan data spasial — navy struktural, aksen amber, permukaan datar.
colors:
  primary: "#1F3347"
  primary-foreground: "#FFFFFF"
  secondary: "#5B6B7A"
  secondary-foreground: "#FFFFFF"
  accent: "#FEBD26"
  accent-foreground: "#000000"
  background: "oklch(0.98 0.003 250)"
  foreground: "oklch(0.145 0 0)"
  card: "oklch(1 0 0)"
  muted: "oklch(0.97 0.003 250)"
  muted-foreground: "oklch(0.556 0 0)"
  border: "oklch(0.90 0.005 250)"
  destructive: "oklch(0.577 0.245 27.325)"
  ring: "#FEBD26"
  sidebar: "#1F3347"
  sidebar-foreground: "#FFFFFF"
  sidebar-primary: "#FEBD26"
  sidebar-accent: "#2C4157"
  sidebar-border: "#34506B"
typography:
  headline:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: "calc(2 / 1.5)"
    letterSpacing: "normal"
  title:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: "calc(1.75 / 1.25)"
    letterSpacing: "normal"
  body:
    fontFamily: "Figtree, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "calc(1.25 / 0.875)"
    letterSpacing: "normal"
  label:
    fontFamily: "Figtree, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "normal"
  code:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: "calc(1 / 0.75)"
    letterSpacing: "normal"
rounded:
  sm: "calc(0.625rem - 4px)"
  md: "calc(0.625rem - 2px)"
  lg: "0.625rem"
  xl: "calc(0.625rem + 4px)"
  full: "9999px"
spacing:
  xs: "6px"
  sm: "8px"
  sm2: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "color-mix(in oklab, #1F3347 90%, transparent)"
    textColor: "{colors.primary-foreground}"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.secondary-foreground}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-secondary-hover:
    backgroundColor: "color-mix(in oklab, #5B6B7A 80%, transparent)"
    textColor: "{colors.secondary-foreground}"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-outline-hover:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
  input-field:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "4px 12px"
    height: "36px"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
    padding: "24px"
  badge-default:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  nav-item:
    textColor: "color-mix(in oklab, #FFFFFF 80%, transparent)"
    rounded: "{rounded.full}"
    padding: "12px"
  nav-item-hover:
    backgroundColor: "{colors.sidebar-primary}"
    textColor: "#FFFFFF"
  nav-item-active:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
    rounded: "{rounded.full}"
    padding: "12px"
---

# SIGURA design system

## Identity and character

**Character direction: "The Survey Desk"**

A workspace for statistical field staff: activity lists, forms and submissions presented as procedures, not as a product sales page. The name comes from the consolidated incumbent design context. The Next.js visual system lives in `src/app/globals.css` and `src/components`.

Navy `#1F3347` carries the structure: sidebar, primary buttons and header. Amber `#FEBD26` is the only accent, reserved for the active navigation item, focus ring and collapsed sidebar button. The logo mark has its own palette: forest `#1F5B3F`, leaf `#4F9A5B` and gold `#F0B429` on light surfaces, and `#F3F6EC`, `#86C28D` and `#F0B429` on dark ones. Other surfaces stay quiet: near-white background, dark text, and white cards with hairline borders. The incumbent design documents reject marketing clichés (gradient text, uniform card grids, hero metric tiles, uppercase eyebrows) and faded government-portal blue.

**Key traits:**
- Navy for structure; amber draws attention without covering large areas.
- Cards and inputs stay nearly flat; shadows separate surfaces instead of lifting them on hover.
- The dominant working size is `text-sm` (0.875rem); admin page titles are usually `text-2xl`.
- One type family, Figtree, loaded through `next/font` in `src/app/layout.tsx`.
- Below 48rem, navigation moves to a bottom bar and the desktop sidebar is hidden.

## Visual stack

Tailwind CSS 4.3.3, shadcn/Radix components, Figtree from next/font/google,
MapLibre GL and tw-animate-css. The actual color and radius source is
[src/app/globals.css](src/app/globals.css); primitives are
[button](src/components/ui/button.tsx), [input](src/components/ui/input.tsx),
[card](src/components/ui/card.tsx), and navigation in `src/components/layout`.
The YAML frontmatter defines light-theme tokens; the dark-theme table records
CSS overrides. Keep PRODUCT and DESIGN at the root, including for the GIS API.

## Color tokens

The institutional palette uses one structural dark color, one amber and cool neutrals at hue 250. Values below come from `:root` in `src/app/globals.css`. The `.dark` theme changes application surfaces, not the sidebar.

### Primary
- **Ledger Navy** (`#1F3347`): `--primary` and `--sidebar`. Default buttons, sidebar background and application header.

### Secondary
- **Field Slate** (`#5B6B7A`): `--secondary`. Secondary buttons; not for large surfaces.

### Accent
- **Field Amber** (`#FEBD26`): `--accent`, `--ring` and `--sidebar-primary`. Active navigation (`bg-accent` with `#000000` text), focus ring and hover on inactive navigation (`hover:bg-sidebar-primary` with white text). `--sidebar-accent` (`#2C4157`) exists in CSS but is unused by components.

### Neutrals
- **Cool Paper** (`oklch(0.98 0.003 250)`): `--background`.
- **Card** (`oklch(1 0 0)`): `--card` and `--popover`.
- **Muted** (`oklch(0.97 0.003 250)`): `--muted`.
- **Ink** (`oklch(0.145 0 0)`): `--foreground`.
- **Muted Ink** (`oklch(0.556 0 0)`): `--muted-foreground`.
- **Hairline** (`oklch(0.90 0.005 250)`): `--border`. In the light theme, `--input` uses the same value.
- **Sidebar border** (`#34506B`): sidebar divider.

The light-theme destructive color is `oklch(0.577 0.245 27.325)` with `#FFFFFF` text.

### Rules
**One Amber rule.** `#FEBD26` does not fill pages or default buttons. Existing code uses it for active navigation, idle-navigation hover, focus rings and the collapsed sidebar button.

In `.dark`, the sidebar stays `#1F3347` / `#FEBD26` / `#2C4157` / `#34506B`. Only application surfaces change:

| Token | Light (`:root`) | Dark (`.dark`) |
|---|---|---|
| background | `oklch(0.98 0.003 250)` | `oklch(0.17 0.02 250)` |
| foreground | `oklch(0.145 0 0)` | `oklch(0.93 0.006 250)` |
| card | `oklch(1 0 0)` | `oklch(0.21 0.025 250)` |
| primary | `#1F3347` | `oklch(0.46 0.055 250)` |
| secondary | `#5B6B7A` | `oklch(0.35 0.035 250)` |
| muted | `oklch(0.97 0.003 250)` | `oklch(0.25 0.02 250)` |
| muted-foreground | `oklch(0.556 0 0)` | `oklch(0.72 0.02 250)` |
| accent / ring | `#FEBD26` | `#FEBD26` |
| destructive | `oklch(0.577 0.245 27.325)` | `oklch(0.70 0.19 22)` |
| border | `oklch(0.90 0.005 250)` | `oklch(0.30 0.025 250)` |
| input | `oklch(0.90 0.005 250)` | `oklch(0.32 0.025 250)` |

`src/app/layout.tsx` also sets the `themeColor` meta values `#F7F8FA` (light) and `#0E1721` (dark). These are not CSS tokens.

## Typography

**Primary typeface:** Figtree (`next/font/google`, variable `--font-figtree`, assigned to `--font-sans`).
**Label typeface:** The same Figtree. The `Label` component uses `text-sm font-medium leading-none`, not monospace.
**Code typeface:** Tailwind's default monospace stack. Used for area codes (`font-mono text-xs`), not form labels.

There is no separate display font. The sidebar's `font-heading` class is not defined in CSS; Figtree remains the active font.

### Hierarki
- **Headline** (700, 1.5rem, `calc(2 / 1.5)`): admin page title (`text-2xl font-bold`). Some add `tracking-tight` (`-0.025em`); many do not.
- **Title** (700, 1.25rem, `calc(1.75 / 1.25)`): header titles (`text-xl`) and field/public form titles.
- **Body** (400, 0.875rem, `calc(1.25 / 0.875)`): `text-sm` UI text. Inputs use `text-base` below 48rem and `md:text-sm` above it.
- **Label** (500, 0.875rem, line-height 1): form labels.
- **Code** (400, 0.75rem, `calc(1 / 0.75)`, monospace): area codes and identifier table cells.

### Aturan
**Working-size rule.** Typical admin pages stop at `text-2xl`. Existing code exceptions, not new patterns: login uses `text-3xl` then `sm:text-4xl` with `font-extrabold`, and user pages use `text-3xl`.

## Layout

The shell in `src/app/layout.tsx` is `flex h-screen` with `overflow-hidden`. The sidebar is `md:flex` (48rem): `w-[80px]` when collapsed (the initial state) and `w-72` (18rem) when expanded. Below 48rem it is not rendered as a column; `MobileNav` is fixed at the bottom (`fixed`, `md:hidden`) and `Header` opens the drawer.

`PageContainer` centers content with `gap-6` (24px), `px-4` (16px), `py-6` (24px) and `pb-24` (96px) to clear the bottom bar, then `sm:px-6`, `md:pb-8` (32px) and `lg:px-8` (32px). Widths are `max-w-screen-2xl` (96rem) for data, `max-w-3xl` (48rem) for forms, or full width.

Recurring spacing: 6px (`gap-1.5`), 8px (`gap-2` / `py-2`), 12px (`px-3` / `py-3` navigation), 16px (`px-4`), 24px (`p-6` / `gap-6`) and 32px (`lg:px-8`).

Breakpoints used by the layout from the Tailwind theme: `sm` 40rem, `md` 48rem, `lg` 64rem and `2xl` 96rem.

### Depth and shadows

Depth primarily comes from a 1px border and small shadow, not interactive elevation. Button and navigation hover change color, not shadow. Structural exceptions: the sidebar uses `shadow-xl`; active navigation and the collapse button use `shadow-md`.

### Shadow variants
- **Input separator** (`box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05)`): `shadow-xs` on inputs and outline buttons.
- **Card separator** (`box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)`): `shadow-sm` on `Card`.
- **Active navigation** (`box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`): `shadow-md`.
- **Sidebar** (`box-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)`): `shadow-xl` on the sidebar column.

### Rule
**Static shadow rule.** Do not grow shadows on hover. Existing shadows are applied in the resting state.

### Shape

Base radius is `--radius: 0.625rem` (10px at a 16px root). `--radius-sm` subtracts 4px, `--radius-md` subtracts 2px, `--radius-lg` equals the base and `--radius-xl` adds 4px. Buttons, inputs and badges use `rounded-md`, except badges with `rounded-full`. Cards use `rounded-xl`. Sidebar navigation, drawer items and the collapse button use `rounded-full`. Bottom-bar links use `rounded-xl`.

The 1px border uses `--border` or, in the sidebar, `#34506B`.

## Components

### Buttons
- **Shape:** `rounded-md` (`calc(0.625rem - 2px)`), default height `h-9` (36px), `px-4 py-2`, `text-sm font-medium`.
- **Primary:** `#1F3347` background, `#FFFFFF` text. Hover uses `bg-primary/90`. No shadow.
- **Secondary:** `#5B6B7A` background, white text. Hover uses `bg-secondary/80`.
- **Outline:** `--background` fill, `--border`, `shadow-xs`. Hover fills with `#FEBD26` and `#000000` text.
- **Ghost:** transparent; hover matches outline, amber with black text. In the sidebar, ghost logout overrides this with `hover:bg-destructive/10`.
- **Hover/focus:** `focus-visible` uses the `--ring` border and a 3px ring at 50% (`ring-ring/50`). Transitions run 120ms (`duration-fast`) on the DS ease-out curve, with `active:scale-[0.98]` press feedback (see Motion). Disabled state: opacity 0.5, no pointer.

### Cards and containers
- **Radius:** `rounded-xl`.
- **Background:** `--card` over `--background`.
- **Shadow:** `shadow-sm`, unchanged on hover. See Depth and shadows in Layout.
- **Border:** 1px `--border`.
- **Padding:** `py-6` on cards, `px-6` on header and content, `gap-6` between blocks. Card titles use `font-semibold` without a fixed size.

### Inputs and fields
- **Appearance:** transparent background, `--input` border, `rounded-md`, `h-9`, `px-3 py-1`, `shadow-xs`. Font size is `text-base`, becoming `text-sm` from 48rem.
- **Focus:** `--ring` border and a 3px ring at 50%. No color fill.
- **Error/disabled:** `aria-invalid` uses the destructive border and `destructive/20` ring (dark: `/40`). Disabled opacity is 0.5.

### Navigation
The desktop sidebar (`src/components/layout/Sidebar.tsx`) and header drawer use the same pattern. Items are pills (`rounded-full`), `px-3 py-3`, `text-base font-medium`. Active: `#FEBD26`, `#000000` text, `shadow-md`. Idle: white text at 80%. Idle hover: `#FEBD26` with white text, not `#2C4157`. Active submenu: `bg-sidebar-primary` with white text. The header is `h-16` (64px), `bg-background/80` and `backdrop-blur-md`. `MobileNav` does not use amber pills; active links only use `text-primary`.

### Badges
Pills use `rounded-full`, `px-2.5 py-0.5` (10px × 2px), `text-xs font-semibold`. The default variant is navy with white text and `bg-primary/80` on hover. Source focus uses `ring-2` with a 2px offset on `--ring`.

## Motion

Motion follows the BPS Kaltara motion standard (tiers T1–T7) with the design
system's own values, defined in [src/app/globals.css](src/app/globals.css):

| Token | Value | Utility |
|---|---|---|
| `--motion-duration-instant` | 50ms | `duration-instant` |
| `--motion-duration-fast` | 120ms | `duration-fast` |
| `--motion-duration-base` | 200ms | `duration-base` |
| `--motion-duration-slow` | 320ms | `duration-slow` |
| `--motion-duration-slower` | 480ms | `duration-slower` |
| `--motion-ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | `ease-out` |
| `--motion-ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | `ease-in-out` |

The `duration-*` utilities drive both CSS transitions and tw-animate-css
enter/exit animations; `ease-out` / `ease-in-out` use the DS curves.

- **Micro (T1):** buttons, inputs, nav items, checkbox/radio/switch use
  `duration-fast ease-out` with explicit transition properties (no
  `transition-all`). Buttons, admin cards and bottom-bar links get press
  feedback (`active:scale-[0.98]`, cards `0.99`). Hover only changes color:
  no hover elevation, no hover scale, no growing shadows.
- **Overlays (T2/T3):** dropdown and select fade + zoom-95 + 8px slide from
  the trigger side (200ms in, 120ms out). Dialog and alert dialog fade +
  zoom-95 in place (200ms in, 150ms out).
- **Sheets (T4):** slide from the edge 320ms in, 200ms out, `ease-out`.
- **Disclosure (T5):** sidebar width `duration-slow ease-in-out`, labels and
  submenus fade in, the collapse chevron rotates. `animate-collapsible-down`
  / `-up` are available for Radix Collapsible content.
- **Navigation (T6):** route `template.tsx` files wrap page content only
  (sidebar and header never animate). Admin, users and profile use
  `animate-page-in` (fade + 8px rise, 200ms); nested templates
  (`kegiatan`, `kegiatan/[slug]`, `wilkerstat`) fade only so motion never
  stacks. There is no exit animation. Tab panels fade.
- **Feedback (T7):** banners, empty states, validation messages, list rows and
  state swaps fade in (200ms). Map camera fits use 480ms and stay
  non-essential, so MapLibre skips them under reduced motion.
- **Field flows (`src/app/(field)`):** fades only. No rise, slide, scale or
  decorative motion; sync/offline counts change without animation so their
  status stays clear.
- **Reduced motion:** a global `prefers-reduced-motion: reduce` rule in
  `globals.css` (copied from the DS) shortens every animation and transition
  to 0.01ms, so nothing moves; state changes still apply. Looping spinners and
  skeleton pulses stop under this setting.

## Aksesibilitas

The product target is WCAG AA minimum. Keyboard navigation, input labels,
amber focus-visible, `aria-invalid`, and offline/sync indicators must not rely
on color alone. The mobile enumerator tap target is ≥44px; the 36px default
button/input primitive is the current state, not proof that the field target
is met. Idle-navigation amber/white hover and destructive states need separate
contrast review. This document does not claim an AA audit has passed.

## Anti-referensi

### Pertahankan
- Use semantic tokens from `src/app/globals.css` (`bg-primary`, `bg-background`, `text-muted-foreground`, `border-border`), not raw color utilities.
- Keep Figtree as the only UI typeface.
- Reserve `#FEBD26` for active navigation, navigation hover, focus rings and small marks.
- Keep shadows in the resting state; hover only changes color.
- Keep `pb-24` on mobile content because `MobileNav` covers the bottom.

### Hindari
- Do not fill large surfaces or default buttons with `#FEBD26`.
- Do not use `#2C4157` (`--sidebar-accent`) for navigation hover. That token is unused; idle hover uses `--sidebar-primary`.
- Do not grow shadows on hover or focus.
- Do not add a display font, gradient text or marketing metric tiles. The incumbent design rejects those patterns.

## Catatan pemakaian

Keep the formal, decisive and trustworthy character described in [PRODUCT](PRODUCT.md).
Use amber sparingly (the incumbent guidance says about 10% of the surface),
with navy structure and neutral reading surfaces. Do not present that percentage
as a measurement of every screen. In field workflows, prioritize tap targets,
contrast and sync status; reviewers need to see the source form version. Keep
the procedural voice; avoid marketing copy, decorative glassmorphism and
playful animation.

Old design documents are not stored in this repository. Current facts live in
this file and PRODUCT.md. Earlier disagreements about monospace label text, an
absolute `text-2xl` title limit and sidebar hover follow the current
CSS/components; no code was changed.
