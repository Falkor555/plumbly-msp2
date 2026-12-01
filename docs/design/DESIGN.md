---
name: Plumbly Precision Field System
colors:
  surface: '#f8f9ff'
  surface-dim: '#d0dbed'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e6eeff'
  surface-container-high: '#dee9fc'
  surface-container-highest: '#d9e3f6'
  on-surface: '#121c2a'
  on-surface-variant: '#3e4947'
  inverse-surface: '#27313f'
  inverse-on-surface: '#eaf1ff'
  outline: '#6e7977'
  outline-variant: '#bdc9c6'
  surface-tint: '#006a63'
  primary: '#005c55'
  on-primary: '#ffffff'
  primary-container: '#0f766e'
  on-primary-container: '#a3faef'
  inverse-primary: '#80d5cb'
  secondary: '#2c6862'
  on-secondary: '#ffffff'
  secondary-container: '#afebe4'
  on-secondary-container: '#316c66'
  tertiary: '#893a00'
  on-tertiary: '#ffffff'
  tertiary-container: '#af4c00'
  on-tertiary-container: '#ffe6da'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#9cf2e8'
  primary-fixed-dim: '#80d5cb'
  on-primary-fixed: '#00201d'
  on-primary-fixed-variant: '#00504a'
  secondary-fixed: '#b2eee7'
  secondary-fixed-dim: '#96d2cb'
  on-secondary-fixed: '#00201d'
  on-secondary-fixed-variant: '#0c4f4a'
  tertiary-fixed: '#ffdbca'
  tertiary-fixed-dim: '#ffb690'
  on-tertiary-fixed: '#341100'
  on-tertiary-fixed-variant: '#783200'
  background: '#f8f9ff'
  on-background: '#121c2a'
  surface-variant: '#d9e3f6'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 2.25rem
    fontWeight: '700'
    lineHeight: 2.75rem
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.75rem
    fontWeight: '700'
    lineHeight: 2.25rem
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.5rem
    fontWeight: '600'
    lineHeight: 2rem
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.25rem
    fontWeight: '600'
    lineHeight: 1.75rem
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.125rem
    fontWeight: '600'
    lineHeight: 1.5rem
  body-lg:
    fontFamily: Inter
    fontSize: 1rem
    fontWeight: '400'
    lineHeight: 1.5rem
  body-md:
    fontFamily: Inter
    fontSize: 0.875rem
    fontWeight: '400'
    lineHeight: 1.375rem
  body-sm:
    fontFamily: Inter
    fontSize: 0.75rem
    fontWeight: '400'
    lineHeight: 1.125rem
  label-lg:
    fontFamily: Inter
    fontSize: 0.875rem
    fontWeight: '600'
    lineHeight: 1.25rem
    letterSpacing: 0.01em
  label-md:
    fontFamily: Inter
    fontSize: 0.75rem
    fontWeight: '500'
    lineHeight: 1rem
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Inter
    fontSize: 0.6875rem
    fontWeight: '600'
    lineHeight: 0.875rem
    letterSpacing: 0.03em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-tablet: 1.5rem
  margin-desktop: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system serves field technicians, dispatchers, and plumbing contractors who require immediate operational clarity under high-pressure, mobile, and desktop environments. The design language is strictly utilitarian, technical, and streamlined—prioritizing fast information retrieval, readable diagnostics, and rapid action.

### Aesthetic Direction
- **Minimalist & Technical B2B:** Utilitarian simplicity built around structural hierarchy, stark contrast, and rigorous data density.
- **Zero Decadence:** Eliminates decorative gradients, glossy finishes, and heavy ambient drop-shadows. Depth is communicated strictly via structural borders and subtle background value shifts.
- **Reliability & Authority:** Evokes systematic precision, clean plumbing schematics, and enterprise-grade reliability.

## Colors

The palette balances clinical precision with high-visibility signaling:

- **Primary Teal (`#0F766E`):** Core action color representing precision, fluid dynamics, and operational control. Used for primary buttons, active states, key interactive indicators, and brand anchoring.
- **Deep Teal (`#0B4F4A`):** Structural anchor used for persistent sidebars, technical navigation bars, emphasized headers, and critical containment containers.
- **Accent Orange (`#F97316`):** Reserved strictly for high-urgency notifications, immediate callouts (e.g., leak alerts, emergency dispatches, pending approvals), and urgent inline badges. Never used for passive decoration.
- **Anthracite (`#1F2937`):** The primary typographic and framing tone, ensuring optimal legibility outdoors or under harsh warehouse lighting.
- **Light Foundation (`#F6F8F8`):** The universal canvas background that reduces glare and eye fatigue compared to pure white, while keeping technical contrast crisp.
- **Pure White (`#FFFFFF`):** Reserved for elevated surface cards, modal dialogues, and input fields to construct immediate visual foregrounds.

## Typography

Typography establishes clear separation between organizational architecture and raw telemetry:

- **Headlines & Display (Plus Jakarta Sans):** Employs geometric yet humanized curves for section titles, intervention IDs, and metrics summaries. Its balanced structure provides approachability while remaining firmly modern.
- **Body & Labels (Inter):** Deployed for all data tables, telemetry logs, technician notes, forms, and micro-labels. Inter delivers neutral, hyper-legible rendering down to 11px on small mobile displays.
- **Numerical Treatment:** For monetary amounts, equipment serial numbers, and intervention timers, enforce tabular figures (`font-variant-numeric: tabular-nums`) to maintain alignment across stacked list views.

## Layout & Spacing

The layout uses a modular, dense grid designed to handle technical checklists, equipment schematics, and scheduling dispatch boards:

- **Desktop (1024px+):** 12-column grid with `margin-desktop` (32px) and `gutter-desktop` (24px). Accommodates multi-pane layouts (e.g., dispatcher map alongside intervention queue).
- **Tablet (768px - 1023px):** 8-column grid with `margin-tablet` (24px) and 16px gutters. Collapses navigation into a slim sidebar or persistent top bar.
- **Mobile (<768px):** 4-column fluid layout with `margin` (16px) and `gutter` (16px). Built for single-hand thumb navigation during field visits.
- **Vertical Rhythm:** Strict multiples of 4px and 8px govern all component padding and separation:
  - Form field inputs and table cells leverage `space-sm` (8px) and `space-md` (16px).
  - Module blocks and card structures leverage `space-lg` (24px).

## Elevation & Depth

To preserve the sober, B2B technical aesthetic, avoid blurred drop shadows and ambient color glows:

- **Ghost Outlines & Crisp Borders:** Contrast is created using 1px solid borders (`#E5E7EB` on light backgrounds, or `#0F766E` at 20% opacity for focused panels).
- **Layered Planes (Tonal Stacking):**
  - **Base Canvas:** Canvas foundation (`#F6F8F8`).
  - **Surface Level 1 (Workspaces & Cards):** Pure White (`#FFFFFF`) with a 1px border (`#E5E7EB`).
  - **Surface Level 2 (Nested Tables / Technical Readouts):** `#F9FAFA` recessed background with subtle 1px border.
  - **Overlay Level (Modals, Context Menus, Tooltips):** Pure White (`#FFFFFF`) resting on a micro-drop: `0 4px 6px -1px rgba(31, 41, 55, 0.08), 0 2px 4px -2px rgba(31, 41, 55, 0.06)`. No heavy spread.
- **Operational Focus:** Selected or active cards rely on a 2px left border accent in Primary Teal (`#0F766E`) rather than vertical elevation shifts.

## Shapes

The interface adopts a compact, soft shape profile (`roundedness: 1`):

- **Standard Elements (4px / 0.25rem):** Applied to buttons, form inputs, table headers, checkboxes, and inline badges. Conveys industrial precision and structural durability.
- **Cards & Modules (8px / 0.5rem - `rounded-lg`):** Delimits intervention summaries, equipment logs, and customer sheets.
- **Modals & Drawers (12px / 0.75rem - `rounded-xl`):** Houses overlays and pop-up dispatch drawers.
- **Exceptions:** Status indicator dots and user avatar frames use full circles (`rounded-full`). Never use rounded pills for interactive text buttons.

## Components

### Buttons
- **Primary:** Solid Teal (`#0F766E`) background, white text, 4px border radius. Hover state transitions to Deep Teal (`#0B4F4A`). Focus displays a 2px offset Teal ring.
- **Secondary:** White background with a 1px solid border (`#D1D5DB`), Anthracite (`#1F2937`) text. Hover state switches to `#F3F4F6`.
- **Destructive / Urgent:** Solid Accent Orange (`#F97316`) or white background with `#F97316` outline and text. Used only for emergency stop, intervention cancellation, or critical system overrides.
- **Height & Spacing:** Compact 36px height on desktop, 44px on mobile touch targets.

### Input Fields & Controls
- **Inputs & Selects:** White background, 1px border in `#D1D5DB`, 4px corner radius. Focused state applies a 1px border in `#0F766E` with an outer 3px ring at 15% teal opacity.
- **Labels:** Set in Inter `label-md` (`#1F2937`) directly above the field with 4px gap. Helper text renders in `#4B5563` (`body-sm`).

### Checkboxes & Radio Buttons
- 16px square/circle with a 1px border (`#9CA3AF`). Checked state fills with `#0F766E` featuring a crisp white geometric checkmark or center dot.

### Chips & Badges
- **Status Badges:** Compact inline elements with 4px border radius, 2px horizontal padding, and uppercase `label-sm` text.
  - *In Progress:* Teal tint background (`#0F766E` at 10%) with `#0B4F4A` text.
  - *Emergency / Urgent:* Orange tint background (`#F97316` at 12%) with `#C2410C` text.
  - *Completed:* Slate background (`#E5E7EB`) with `#374151` text.

### Cards & Data Lists
- **Cards:** White background, 1px solid border (`#E5E7EB`), no shadow. Active or selected cards swap the border to `#0F766E` or introduce an accent left border of 3px.
- **Data Tables & Lists:** Monospaced or tabular font presentation for parts numbers, pipeline diameters, and timestamps. Horizontal dividers use 1px solid `#F3F4F6`. Alternate rows remain white or light-tinted for dense log scans.

### Specialized Plumbing Components
- **Intervention Status Tracker:** Linear multi-segment progression bar showing intervention phases: *Dispatché*, *Sur place*, *Diagnostic*, *Terminé*. Filled with `#0F766E`, pending steps in `#E5E7EB`.
- **Diagnostic Meter / Value Block:** High-contrast key-value pair container with light foundation background (`#F6F8F8`), Anthracite label, and bold tabular metric display.