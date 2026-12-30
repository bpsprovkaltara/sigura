---
name: Sigura
description: Antarmuka pengumpulan data spasial memakai tema teknis desain sistem BPS Kaltara, "Cetak Biru" hitam-hijau.
colors:
  background: "#F8F9F6"
  background-dark: "#0C0E0B"
typography:
  display:
    fontFamily: "Archivo, sans-serif"
  body:
    fontFamily: "IBM Plex Sans, sans-serif"
  code:
    fontFamily: "IBM Plex Mono, monospace"
rounded:
  all: "0"
---

# SIGURA design system

SIGURA uses the `teknis` theme of the
[BPS Kaltara design system](https://github.com/bpsprovkaltara/design-system).
Colors, shape, type and component styling are owned there. This file records
only what SIGURA decides for itself.

## Where things live

| Concern | Source |
|---|---|
| Tokens, light and dark | `src/styles/bps-tokens.css` (copied, do not edit) |
| Theme switch | `data-ds-theme="teknis"` on `<html>` in `src/app/layout.tsx` |
| Fonts | `next/font` in `src/app/layout.tsx`, mapped in `src/app/globals.css` |
| Primitives and patterns | `src/components/ui`, `src/components/patterns` (copied) |
| Shell and page frame | `src/components/layout` |
| Status and role wording | `src/lib/labels.ts` |
| Base map | `src/hooks/useBaseMap.ts` |

Copied files come from the design system registry and are recorded in
`bps-ui.lock.json`. Use the script instead of editing them:

```bash
node scripts/bps-ui.mjs check
node scripts/bps-ui.mjs status
node scripts/bps-ui.mjs update button
```

`skeleton`, `sonner` and `alert-dialog` are local files, not registry copies.
A visual fix that other technical applications also need belongs in the design
system first.

## Character

A survey drawing: black and green ink on pale paper, square corners, thin lines
and a faint grid behind page headers. Surfaces are flat; borders separate them,
not shadows. The sidebar is black in both themes, with lime for the active item.
The data is the loudest thing on the screen, including on maps.

The logo keeps its own palette: forest `#1F5B3F`, leaf `#4F9A5B` and gold
`#F0B429` on light surfaces, `#F3F6EC`, `#86C28D` and `#F0B429` on dark ones.

## Page frame

- `AppFrame` renders the sidebar (from 64rem), top bar and bottom bar. `/`, `/login`,
  `/isi/*` and `/lapangan/*` have no navigation.
- `PageContainer` renders breadcrumb, title, description, action and content.
  Use `width="form"` for forms and `fill` for map pages. Without `title` it
  renders a placeholder, for `loading.tsx`.
- `/` is the public landing page (`src/components/landing`): one map whose camera follows the
  section being read. Signed-in users are redirected. `/` is also the PWA start URL,
  so the service worker sends offline launches to `/lapangan`. Its figures are samples and labelled so.
- Browsers can have WebGL turned off. `useBaseMap` then shows a short explanation in place of the map,
  and the landing page draws the same scenes as SVG (`LandingPicture.tsx`).
- `FieldPage` is the single-column frame for enumerators and public forms.
- `pb-24` on content leaves room for `MobileNav`, which covers the bottom edge.

## Components

- Tables sit in `DataTableCard`, with `TablePagination` in its footer. First and
  last cells use `pl-6` and `pr-6`; numbers use `numeric`; codes use `font-mono`.
- Show status through `StatusLabel`, never as the raw database value.
- `Card variant="surface"` draws the corner marks. Use it for primary blocks.
- Buttons take `loading` instead of a hand-made spinner, and size their own icons.
- Show an empty list through `EmptyState`.

## Motion

The motion tokens and the reduced-motion rule come from `bps-tokens.css`, and
registry components bring their own motion. In this repository:

- Route `template.tsx` files animate page content only; the sidebar and top bar
  stay still. Admin, users and profile use `animate-page-in`. Nested templates
  only fade, so motion never stacks. There is no exit animation.
- Banners, empty states, list rows and state swaps fade in:
  `animate-in fade-in-0 duration-base ease-out`.
- Field flows (`src/app/(field)`) only fade. Sync and offline counts change
  without animation so their status stays clear.
- Map camera fits take 480ms and are not `essential`, so MapLibre skips them
  under reduced motion.
- Hover changes color only: no lift, scale or growing shadow.
- The public landing page (`src/components/landing/`) is the one place with
  longer, scroll-led motion, using Motion (`motion/react-m` inside
  `MotionRoot`, which loads `domAnimation` lazily and sets
  `reducedMotion="user"`). The title rises word by word, the hero text fades
  as the page scrolls toward the map (a CSS scroll-driven animation in
  `globals.css`, so scrolling runs no JavaScript per frame), chapter cards rise into view with their
  content in turn, swapped states (sent badge, review decision, map caption)
  cross-fade through `Swap`, and the role list draws its rules from the left.
  On first load one point pulses at Kota Tarakan (`.landing-origin`) before
  the columns grow outward from it. Above the map, a three-stage marker
  (Lapangan, Pemeriksaan, Peta) shows which chapter is being read. Each role
  in "Satu aplikasi, empat cara bekerja" shows a real screenshot of its page
  with sample data (`public/images/peran/*.webp`), swapped on hover or tap.
  Use the helpers in `landing/motion.tsx` instead of new curves; `EASE`
  matches `--motion-ease-out`. Under reduced motion only opacity changes.

## Maps

`useBaseMap` loads the quiet vector base map and follows the theme. Changing the
theme replaces the map style, so data layers are added again whenever its
`loaded` value changes. Put data layers below `MAP_LABEL_LAYER` so place names
stay readable. Point and outline colors come from `mapPalette`.

The thematic map keeps its own data colors in
`src/components/thematic-map/map-style.ts`: a yellow-to-red ramp for numbers and
a ten-color set for categories. They are data encodings, not interface colors.

## Accessibility

The target is WCAG AA. Status always has a text label, not only a color. Field
targets need at least 44px; default buttons are smaller, so use `size="lg"` in
field flows. No AA audit has been completed.

## Avoid

- Raw color utilities or hex values in components; use semantic tokens.
- Rounded corners, shadows and gradients added per screen.
- Grid or relief textures under map data.
- English interface wording and raw enum values.
