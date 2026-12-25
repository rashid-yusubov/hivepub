---
name: HivePub (ПИДР)
colors:
  surface: '#141416'
  surface-dim: '#0b0b0d'
  surface-bright: '#242424'
  surface-container-lowest: '#0b0b0b'
  surface-container-low: '#121212'
  surface-container: '#141416'
  surface-container-high: '#242424'
  surface-container-highest: '#2d2d2d'
  on-surface: '#f5f5f1'
  on-surface-variant: '#c8c8c8'
  inverse-surface: '#f3f4f6'
  inverse-on-surface: '#111827'
  outline: 'rgba(255, 255, 255, 0.12)'
  outline-variant: 'rgba(255, 255, 255, 0.2)'
  surface-tint: '#e50914'
  primary: '#e50914'
  on-primary: '#ffffff'
  primary-container: 'rgba(229, 9, 20, 0.12)'
  on-primary-container: '#ff2c37'
  inverse-primary: '#c11119'
  secondary: '#dedede'
  on-secondary: '#111111'
  secondary-container: 'rgba(255, 255, 255, 0.08)'
  on-secondary-container: '#f5f5f1'
  tertiary: '#4caf50'
  on-tertiary: '#ffffff'
  error: '#ff6b6b'
  on-error: '#ffffff'
  error-container: 'rgba(255, 107, 107, 0.16)'
  on-error-container: '#ff6b6b'
  background: '#141414'
  on-background: '#f5f5f1'
  surface-variant: '#242424'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 56px
    letterSpacing: 0.05em
  headline-md:
    fontFamily: Inter
    fontSize: 28.8px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.04em
  title-sm:
    fontFamily: Inter
    fontSize: 21.6px
    fontWeight: '700'
    lineHeight: 28px
    letterSpacing: -0.03em
  body-base:
    fontFamily: Inter
    fontSize: 14.72px
    fontWeight: '400'
    lineHeight: 21px
    letterSpacing: '0'
  body-bold:
    fontFamily: Inter
    fontSize: 14.72px
    fontWeight: '600'
    lineHeight: 21px
    letterSpacing: '0'
  label-caps:
    fontFamily: Inter
    fontSize: 11.84px
    fontWeight: '700'
    lineHeight: 16px
    letterSpacing: 0.06em
  stat-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: '0'
rounded:
  sm: 0.5rem
  DEFAULT: 0.625rem
  md: 0.625rem
  lg: 0.875rem
  xl: 1.25rem
  full: 9999px
spacing:
  unit: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  gutter: 16px
  margin-mobile: 12px
  margin-desktop: 36px
---

# Design System: HivePub (ПИДР)

## 1. Visual Theme & Atmosphere
HivePub (ПИДР) is a cinema-first media catalog and rating web application built around a sleek, high-contrast streaming aesthetic. By default, the interface immerses the user in deep obsidian surfaces (`#0b0b0d` shell, `#141414`–`#141416` boards) subtly illuminated from the top center by a soft crimson radial glow (`rgba(229, 9, 20, 0.12)`). Content—posters, titles, and community scores—takes center stage inside a framed, rounded workspace board (`20px` radius) paired with a collapsible navigation sidebar, giving the app the calm, focused poise of a modern desktop media studio.

In addition to its signature dark mode, the system supports a crisp light theme (`:root[data-theme="light"]`) that shifts the obsidian backdrop to cool slate-gray (`#f3f4f6` / `#eceef2`), elevates cards to pure `#ffffff` with hairline borders, and switches primary ink to deep charcoal (`#111827`). Across both themes, frosted glassmorphism (`backdrop-filter: blur(22px)`) is reserved for floating overlays—dialogs, toast pills, and the mobile bottom navigation bar—creating clear spatial layering without cluttering the main browsing canvas.

## 2. Color Palette & Roles

### Primary Foundation
- **Obsidian Void (`#0b0b0d` / `#0b0b0b`)** — Outer application shell (`--bg-top`, `.page-shell`) framing the main workspace.
- **Charcoal Canvas (`#141414` / `#141416`)** — Primary page background (`--bg`) and main `.board` container surface.
- **Deep Graphite (`#121212`)** — Default panel and interactive control fill (`--panel`, `.button`, `input`).
- **Elevated Slate (`#242424` / `#2d2d2d`)** — Soft surface elevation (`--panel-soft`), hovered movie cards, and hovered neutral buttons.
- **Light Mode Alabaster (`#ffffff` on `#f3f4f6`)** — Clean light-theme card and board surfaces over cool gray canvas (`:root[data-theme="light"]`).

### Accent & Interactive
- **Cinema Crimson (`#e50914` / `#e50a15`)** — Primary brand accent (`--accent`), `.button-primary`, active count badges, and score pill accents.
- **Crimson Hover (`#c11119`)** — Pressed/hover state for primary crimson actions.
- **Bright Scarlet (`#ff2c37`)** — Soft accent highlight (`--accent-soft`).
- **Crisp Ivory / Ink Contrast (`#ffffff` / `#111827`)** — High-contrast `.button-light` CTA (white on dark theme, deep charcoal on light theme).

### Typography & Text Hierarchy
- **Warm Off-White (`#f5f5f1`)** — Primary text (`--text`) on dark surfaces for comfortable, low-glare reading.
- **Soft Silver (`#dedede`)** — Secondary emphasized labels and metadata (`--muted-strong`).
- **Muted Pewter (`#c8c8c8`)** — Supporting copy, icons, and inactive navigation items (`--muted`).
- **Light Mode Charcoal (`#111827` / `#374151` / `#6b7280`)** — Primary, strong-muted, and muted ink in light mode.
- **Hairline Borders (`rgba(255, 255, 255, 0.12)` / `rgba(255, 255, 255, 0.2)`)** — Subtle structural dividers (`--line`, `--line-strong`), shifting to `rgba(17, 24, 39, 0.1)` and `0.18` in light mode.

### Functional States
- **Success Emerald (`#57d17b` / `#4caf50`)** — Success toast icon/border (`rgba(87, 209, 123, 0.16)`) and user rating badge (`.rate-user-pill`).
- **Error Coral (`#ff6b6b`)** — Error toast icon and border (`rgba(255, 107, 107, 0.26)`).
- **Info Sky (`#9bc1ff`)** — Informational toast icon and border (`rgba(155, 193, 255, 0.22)`).

## 3. Typography Rules

### Hierarchy & Weights
The entire application uses **Inter** (loaded via Google Fonts in weights `400`, `500`, `600`, `700`, `800`), chosen for its neutral geometric clarity at both compact UI sizes and large display headings.
- **Hero / Spotlight Display**: `3rem` (`48px`), weight `800`, `letter-spacing: 0.05em`.
- **Panel & Auth Headings (`h1`, `.panel-title`)**: `1.8rem`–`1.9rem`, weight `700`, tight tracking (`-0.04em` on `.panel-title`).
- **Card Titles (`.movie-title-row h3`)**: `1.35rem`, weight `700`, `letter-spacing: -0.03em`.
- **Score Display (`.score-pill`)**: `clamp(1.5rem, 2vw, 2rem)`, weight `700`, `line-height: 1`.
- **Body & Navigation**: `0.92rem`–`0.95rem`, weight `400`–`600`, `line-height: 1.4`–`1.55`.
- **Group & Micro Labels**: `0.74rem`–`0.78rem`, weight `700`, uppercase with `letter-spacing: 0.06em`–`0.1em`.

### Spacing Principles
- Display and panel titles pull letters tighter (`-0.03em` to `-0.04em`) for an editorial headline feel.
- Uppercase section labels and badges expand tracking (`0.06em`–`0.1em`) to stay legible at `11px`–`12px`.
- Body copy and toast messages use relaxed line heights (`1.35`–`1.55`) paired with a `4px`/`8px` spacing grid.

## 4. Component Stylings

### Buttons
- **Shape**: Rounded rectangles (`--radius-md: 10px`), `min-height: 44px` (`52px` in auth dialogs), `padding: 0 18px`, `font-weight: 600`.
- **Variants**: Neutral (`.button`, `#121212` fill, `1px` `--line-strong` border), Primary (`.button-primary`, `#e50a15` fill, `#ffffff` text), Light (`.button-light`, inverted high-contrast fill), Ghost (`.ghost-link`, `40px` min-height), and Icon (`.icon-button`, `36x36px`).
- **States**: `160ms ease` transitions with subtle `-1px` vertical lift and soft drop shadow (`0 10px 24px rgba(0, 0, 0, 0.22)`) on hover.

### Cards & Media Containers
- **Movie Cards (`.movie-card`)**: Horizontal 2-column grid (`132px` poster slot + `minmax(0, 1fr)` content), `max-height: 226px`, `padding: 16px` (`--space-3`), `gap: 20px` (`--space-4`), `border-radius: 14px` (`--radius-lg`), hairline border `rgba(255, 255, 255, 0.08)` with subtle top inner highlight. Hover lifts `-2px` onto `#242424`.
- **Posters (`.poster-slot`)**: `2 / 3` aspect ratio, `border-radius: 20px` (`--radius-xl`), `object-fit: cover`, or gradient fallback placeholder (`#2a2a2a`).
- **Score & Metadata Pills**: `.score-pill` (`72px` min-height, `20px` radius, crimson tint `rgba(229, 9, 20, 0.12)` and border `rgba(229, 9, 20, 0.35)`), `.movie-year` and `.planned-pill` (`999px` pill radius).

### Navigation
- **Desktop Sidebar (`.app-sidebar`)**: Fixed `256px` width (collapsible via `.is-collapsed`), `18px 14px` padding, grouped navigation items (`min-height: 40px`, `10px` radius) with pill count badges that turn crimson (`var(--accent)`) when active.
- **Collection Tabs (`.collection-tabs`)**: Segmented pill bar (`14px` radius, `5px` padding) with active inner tab highlights.
- **Mobile Navigation (`<= 900px`)**: Switches to `.mobile-topbar` + `.mobile-library-tabs` pill switcher and a floating 4-column glassmorphic `.mobile-bottom-nav` (`max-width: 372px`, `999px` radius, `backdrop-filter: blur(24px) saturate(180%)`).

### Inputs & Modals
- **Inputs & Selects**: `min-height: 38px`–`40px` (`52px` in auth), `10px` radius, `1px` border (`var(--line)` / `var(--line-strong)`), subtle focus ring.
- **Dialogs (`.dialog-card`)**: `min(780px, calc(100vw - 32px))` (`400px` for auth), `20px` radius, frosted dark glass `rgba(20, 20, 22, 0.84)` with `blur(22px)`, `modal-enter` `180ms cubic-bezier(0.22, 1, 0.36, 1)`.
- **Toasts (`.toast`)**: Top-centered floating pills (`999px` radius, `blur(22px) saturate(170%)`, `toast-in` `220ms`).

## 5. Layout Principles

### Grid & Structure
- **App Shell**: Full-viewport flex container (`height: 100vh`) housing `.app-sidebar` (`256px`) and a scrollable `.board` (`flex: 1 1 auto`, `margin: 12px 12px 12px 0`, `padding: 0 36px 48px`, `border-radius: 20px`).
- **Catalog Grids**: Responsive CSS Grid (`repeat(auto-fill, minmax(168px, 1fr))` with `20px 16px` gap for poster grids; horizontal `.movie-card` rows for detailed catalog lists).

### Whitespace Strategy
- **Base Scale**: `4px` / `8px` increments via `--space-1` (`8px`), `--space-2` (`12px`), `--space-3` (`16px`), `--space-4` (`20px`), `--space-5` (`24px`).
- **Board Breathing Room**: Generous `36px` horizontal padding on desktop `.board` and `16px`–`20px` internal card gaps keep dense media metadata scannable.

### Responsive Behavior & Touch
- **Breakpoints**: `900px` (mobile shell + bottom nav), `820px`, `760px`, `720px`, `680px`, `640px`.
- **Touch Targets**: Primary buttons (`44px`–`52px`), sidebar items (`40px`), and user rating pills (`48x36px`) maintain comfortable tap ergonomics, while mobile dialogs and bottom nav respect `env(safe-area-inset-bottom)`.

## 6. Design System Notes for Stitch Generation

### Language to Use
Describe screens as a **"cinema-grade dark streaming workspace"** with **"obsidian surfaces, subtle top-center crimson ambient glow, crisp 20px-rounded floating panels, and frosted glass overlays"**. Emphasize **"clean Inter typography with tight display headings and pill-shaped metadata badges"**.

### Color References
- Obsidian Shell: `#0b0b0d`
- Charcoal Board: `#141416`
- Elevated Slate Card Hover: `#242424`
- Cinema Crimson CTA & Active Accent: `#e50914`
- Warm Off-White Text: `#f5f5f1`
- Muted Pewter Secondary Text: `#c8c8c8`
- Emerald User Rating Pill: `#4caf50`

### Component Prompts
- **Catalog Card**: *"Horizontal media card on a `#141416` charcoal board with a `1px` subtle white-alpha border and `14px` rounded corners. Left side holds a `2:3` movie poster with `20px` corners; middle shows a bold Inter title (`-0.03em` tracking) and frosted pill year badge; right side features a `72px`-tall crimson-tinted score pill (`rgba(229, 9, 20, 0.12)`) and full-width action buttons."*
- **Floating Mobile Nav**: *"Floating pill-shaped 4-tab bottom navigation bar (`372px` max width, `999px` radius) with frosted dark glass (`blur(24px) saturate(180%)`), subtle `1px` border, and crisp white active state."*

### Incremental Iteration
- Keep the obsidian-to-charcoal surface hierarchy intact when adding new views; avoid introducing bright saturated colors outside `#e50914` (primary/brand) and `#4caf50` / `#57d17b` (ratings/success).
- Ensure every new modal or popover uses `20px` corner radius and `blur(22px)` glassmorphism so overlays feel consistent across both dark and light themes.
