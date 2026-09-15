---
name: SIGURA
description: Platform pengumpulan data spasial untuk instansi statistik — form berversi, submission bergeometri, peta tematik.
colors:
  primary: "#1F3347"
  primary-foreground: "#FFFFFF"
  secondary: "#5B6B7A"
  secondary-foreground: "#FFFFFF"
  accent: "#FEBD26"
  accent-foreground: "#000000"
  background: "oklch(0.98 0.003 250)"
  card: "oklch(1 0 0)"
  muted: "oklch(0.97 0.003 250)"
  muted-foreground: "oklch(0.556 0 0)"
  border: "oklch(0.90 0.005 250)"
  destructive: "oklch(0.577 0.245 27.325)"
  sidebar: "#1F3347"
  sidebar-foreground: "#FFFFFF"
  sidebar-primary: "#FEBD26"
typography:
  headline:
    fontFamily: "Figtree, ui-sans-serif, system-ui"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "normal"
  title:
    fontFamily: "Figtree, ui-sans-serif, system-ui"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "normal"
  body:
    fontFamily: "Figtree, ui-sans-serif, system-ui"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  label:
    fontFamily: "ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.01em"
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
spacing:
  xs: "6px"
  sm: "8px"
  sm2: "12px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.primary}"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.secondary-foreground}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  input-field:
    backgroundColor: "transparent"
    textColor: "{colors.body}"
    rounded: "{rounded.md}"
    height: "36px"
---

# Design System: SIGURA

## 1. Overview

**Creative North Star: "The Survey Desk"**

SIGURA reads like the desk of a field statistician: a ledger of activities, forms, and submissions laid out with procedural clarity — not a product being sold. Ink-navy carries the weight of authority and structure (sidebar, primary actions, headers); a single amber accent is reserved for what needs attention right now — a pending status, a validation flag, an active nav item. Everything else stays quiet: near-white surfaces, gray text, flat cards separated by hairline borders rather than drama.

This system explicitly rejects SaaS-marketing clichés (gradient text, uniform card grids, hero-metric tiles, uppercase eyebrows) and rejects the faded, table-heavy blue of legacy e-government portals. Ink-navy is deliberately darker and more assertive than a typical "portal blue" — it reads as institutional, not decorative.

**Key Characteristics:**
- Ink-navy structure, amber used sparingly (≤10% of any screen) for status and attention
- Flat surfaces; shadows exist only as separators, never as "lift"
- Dense, data-forward type scale — text-sm is the workhorse, not decoration
- Formal and procedural voice: no marketing language, no playful copy

## 2. Colors

A restrained institutional palette: one structural dark, one warm accent kept rare, and a cool-tinted neutral scale underneath both.

### Primary
- **Ledger Navy** (`#1F3347`): the structural color — sidebar, primary buttons, headers, primary nav. Deliberately dark and desaturated so it reads as authority, not brand-marketing blue.

### Secondary
- **Field Slate** (`#5B6B7A`): secondary actions, supporting UI (secondary buttons, muted headers). Never used for large surfaces.

### Neutral
- **Cool Paper** (`oklch(0.98 0.003 250)`): app background. A near-white with a faint cool (not warm/cream) tint, matching the navy hue family.
- **Hairline** (`oklch(0.90 0.005 250)`): border/divider color for cards, inputs, table rows.
- **Ink** (`oklch(0.145 0 0)`): body text.
- **Muted Ink** (`oklch(0.556 0 0)`): secondary text, timestamps, helper copy.

### Named Rules
**The One Amber Rule.** Amber (`#FEBD26`) is reserved for things that need attention: active sidebar item, focus ring, status/attention badges. It never fills a large surface or a default button. If amber shows up on more than ~10% of a screen, it's being used wrong.

### Dark Mode

Dark mode is a branded navy, not a generic gray inversion — same hue family (250) as the light palette, just lifted/inverted in lightness. The sidebar stays Ledger Navy in both themes; only the app surfaces (background/card/muted) invert.

| Token | Light | Dark |
|---|---|---|
| `background` | `oklch(0.98 0.003 250)` | `oklch(0.17 0.02 250)` (≈ `#0E1721`) |
| `card` | `oklch(1 0 0)` | `oklch(0.21 0.025 250)` (≈ `#15202D`) |
| `primary` | `#1F3347` | `oklch(0.46 0.055 250)` (lifted navy) |
| `muted-foreground` | `oklch(0.556 0 0)` | `oklch(0.72 0.02 250)` |
| `accent` / `ring` | `#FEBD26` | `#FEBD26` (unchanged) |
| `destructive` | `oklch(0.577 0.245 27.325)` | `oklch(0.70 0.19 22)` — inverted: light-red bg + dark text |
| `border` | `oklch(0.90 0.005 250)` | `oklch(0.30 0.025 250)` |
| `sidebar` / `sidebar-*` | `#1F3347` family | identical values — sidebar does not re-theme |

**Rules:**
- **Hue stays navy (250) in both themes.** Dark mode is not `oklch(0.x 0 0)` gray — every surface token keeps the 250 hue family so the brand reads the same in both themes.
- **Amber does not change.** `#FEBD26` is the same accent/ring value light and dark — the One Amber Rule applies per-theme, not just light.
- **Destructive inverts, not just darkens.** Dark-mode destructive uses a *lighter* red with a *dark* foreground (`--destructive-foreground: oklch(0.17 0.02 250)`), the opposite pairing from light mode — this is deliberate, so both `text-destructive` and filled destructive buttons stay AA in dark mode.
- **Sidebar is theme-invariant.** `--sidebar*` tokens are identical in `:root` and `.dark` — the sidebar is always Ledger Navy, regardless of app theme.

## 3. Typography

**Body Font:** Figtree (with `ui-sans-serif, system-ui` fallback)
**Label/Mono Font:** Tailwind's default mono stack (`ui-monospace, monospace`) — no custom mono font is loaded.

**Character:** A single grotesque-style sans (Figtree) carries the whole system — no display serif, no decorative pairing. The default mono stack appears only for codes, IDs, and area/wilkerstat identifiers where alignment matters.

### Hierarchy
- **Headline** (600, 1.5rem/24px, 1.3): page titles (`text-2xl` — the largest heading this app uses; no hero display type).
- **Title** (600, 1.25rem/20px, 1.4): section/card titles (`text-xl`/`text-lg`).
- **Body** (400, 0.875rem/14px, 1.5): default UI text — the dominant size across the app (`text-sm`). Cap prose at 65–75ch where free-form text appears.
- **Label** (500, 0.75rem/12px, 1.4, mono for codes): table headers, form field labels, area/wilkerstat codes, status badges (`text-xs`).

### Named Rules
**The No-Hero Rule.** This is dashboard density, not a landing page. Nothing exceeds `text-2xl`; if a screen needs a bigger headline, that's a sign it belongs on a different surface, not a reason to scale up type here.

## 4. Spacing

Base scale: `xs` 6px, `sm` 8px, `sm2` 12px, `md` 16px, `lg` 24px. `xs`/`sm2` cover cases the wider sm/md steps are too coarse for.

- **`xs` (`gap-1.5`)**: label→input stacks inside forms and cards — the tightest grouping in the system.
- **`sm2` (`gap-3`/`p-3`)**: card grids, filter rows, nav-row internal padding — one step tighter than `md` for denser groupings.
- **`sm`/`md`/`lg`** stay the default step for everything else (component padding, section rhythm, page-level `gap-6`).

## 5. Elevation

Flat by default. Shadows are separators, not lighting effects — `shadow-xs` on inputs and `shadow-sm` on cards exist only to distinguish a surface from the page behind it, never to imply the element is "floating" or interactive-lift. No hover-elevate, no shadow growth on hover.

### Shadow Vocabulary
- **Separator** (`box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05)`, i.e. Tailwind `shadow-xs`): inputs, low-emphasis surfaces.
- **Card Separator** (`shadow-sm`): cards, popovers — same intent, marginally more contrast against `Cool Paper`.

### Named Rules
**The Flat-By-Default Rule.** Surfaces sit at rest with no shadow growth on hover or focus. Depth is communicated once, at rest, by the hairline border + minimal shadow pair — never re-asserted as an interaction effect.

## 6. Components

### Buttons
- **Shape:** `rounded-md` (8px), consistent across all variants.
- **Primary:** Ledger Navy background, white text, `h-9 px-4`. No shadow.
- **Secondary:** Field Slate background, white text — same shape and sizing as primary.
- **Outline / Ghost:** transparent, hairline border (outline) or none (ghost); hover fills with the neutral `accent` background at low emphasis — this is the one place a lighter amber-tinted hover is acceptable, since it's a state, not a rest color.
- **Hover / Focus:** background darkens ~10% (`/90` opacity trick) on primary/secondary/destructive; focus-visible ring is always **Field Amber** (`#FEBD26`) at 3px — the ring is the app's one consistent amber touchpoint on every interactive element.

### Cards / Containers
- **Corner Style:** `rounded-xl` (14px).
- **Background:** white (`--card`), sitting on `Cool Paper` background — the only two-tone layering in the system.
- **Shadow Strategy:** `shadow-sm`, per Elevation §4. Never increases on hover.
- **Border:** 1px `Hairline`.
- **Internal Padding:** `py-6` container, `px-6` per header/content section.

### Inputs / Fields
- **Style:** transparent background, 1px `Hairline` border, `rounded-md`, `h-9`.
- **Focus:** border shifts to `--ring` (Field Amber) + 3px amber ring at 50% opacity — no glow, no color fill.
- **Error / Disabled:** invalid fields get a destructive-red border + ring; disabled fields drop to 50% opacity, pointer-events off.

### Navigation (Sidebar)
- **Style:** solid Ledger Navy background, white text/icons.
- **Shape:** nav items are pills — `rounded-full`, not `rounded-md`. This is the one deliberate exception to the `rounded-md`/`rounded-xl` system used everywhere else (buttons/cards); it applies uniformly to Sidebar, the mobile drawer nav, and MobileNav's bottom bar so "this is a nav item" reads consistently across surfaces.
- **Active/selected item:** Field Amber background, black text — the sidebar's one deliberate application of the One Amber Rule at rest (it marks "you are here", which counts as attention).
- **Hover (non-active):** a lighter navy tint (`#2C4157`), not amber — amber stays reserved for the active state only.
- **Border:** a slightly lighter navy hairline (`#34506B`) separates the sidebar from content.

## 7. Do's and Don'ts

### Do:
- **Do** keep Ledger Navy as the only large-surface structural color (sidebar, primary buttons, headers).
- **Do** reserve Field Amber for status, focus rings, and the single active-nav-item — the One Amber Rule.
- **Do** use hairline borders + `shadow-xs`/`shadow-sm` as the only depth cues; never increase shadow on hover.
- **Do** keep type capped at `text-2xl`; this is a dense product surface, not a marketing page.

### Don't:
- **Don't** use gradient text, uniform icon+heading card grids, hero-metric tiles, or uppercase tracked eyebrows — the SaaS-marketing clichés PRODUCT.md explicitly rejects.
- **Don't** reach for faded, desaturated "portal blue" anywhere — Ledger Navy is deliberately darker and more assertive than that legacy e-government look.
- **Don't** let amber cover more than ~10% of any single screen; if it's filling a surface, it's the wrong color for that job.
- **Don't** add hover-elevate or shadow-growth micro-interactions — depth is asserted once, at rest.
- **Don't** hardcode `gray-*`/`white`/`red-*` (or any raw Tailwind color) utilities for structural UI — use the semantic tokens (`bg-background`, `text-muted-foreground`, `text-destructive`, etc.) so the component works in both themes. A `dark:` variant is only acceptable for status colors that have no semantic token (e.g. green/amber "Aktif"/"Nonaktif" badges), never as a substitute for the token system itself.
## Produk — Product

## Register

product

## Users

- **Admin**: membuat kegiatan (project), merancang form JSON Schema berversi, mengelola assignment wilayah, memantau progres pengumpulan.
- **Enumerator**: mengisi form di lapangan lewat PWA offline (outbox Dexie), sering di kondisi sinyal lemah/cahaya terik, di HP.
- **Responden publik**: mengisi form online tanpa login, sesi anonim, sekali jalan.
- **Reviewer**: memeriksa submission (status log, approve/reject) sebelum data dipakai di dashboard/ekspor/peta tematik.

## Product Purpose

Platform pengumpulan data spasial generik untuk instansi statistik (alur `Project -> Form -> FormVersion (immutable) -> Submission`, master wilayah `WilkerstatVersion -> Area` versioned). Mengganti tool survei ad-hoc dengan satu sistem: form dinamis, submission bergeometri PostGIS, offline-first di lapangan, dan visualisasi (dashboard, peta tematik, ekspor). Sukses = data submission akurat, tervalidasi terhadap versi form yang tepat, tanpa kehilangan data saat offline.

## Brand Personality

Formal, tegas, terpercaya. Nada instansi kerja: fungsional dan kredibel, bukan playful atau menjual. Hierarki visual jelas, tanpa dekorasi yang tidak menambah makna. Bahasa antarmuka lugas, langsung ke tugas.

## Anti-references

- **SaaS generik/startup**: gradient text, card grid seragam identik, hero-metric template, eyebrow uppercase di tiap section, glassmorphism dekoratif. Ini instansi kerja, bukan produk yang harus "dijual".
- Portal pemerintah legacy juga bukan target (table-heavy tanpa hierarki, biru pudar generik, tipografi default browser) — formal tidak berarti usang.

## Design Principles

- **Tugas lapangan menang atas estetika**: kontras tinggi, target tap besar, status offline/sinkronisasi selalu terlihat — enumerator kerja di HP, cahaya terik, sinyal lemah.
- **Hierarki lewat struktur, bukan dekorasi**: bedakan section pakai spacing/tipografi/urutan, bukan border warna-warni atau card bersarang.
- **Formal bukan berarti flat**: satu warna aksen dipakai konsisten untuk status (draft/submitted/reviewed/approved), sisanya netral.
- **Immutability terlihat di UI**: FormVersion yang dipakai submission harus jelas ke reviewer, tidak ambigu dengan versi terbaru.
- **Trustworthy over playful**: tanpa animasi/copy yang terkesan menjual; kepercayaan datang dari kejelasan status dan konsistensi.

## Accessibility & Inclusion

WCAG AA minimum. Prioritas kondisi lapangan: kontras tinggi (termasuk di bawah sinar matahari langsung), target tap ≥44px untuk enumerator mobile, indikator offline/sync yang jelas tanpa bergantung warna saja, form tetap dapat diisi di koneksi lemah/terputus.
