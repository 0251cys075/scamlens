---
name: ScamLens Guardian System
colors:
  surface: '#f8f9ff'
  surface-dim: '#ccdbf3'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e6eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d5e3fc'
  on-surface: '#0d1c2e'
  on-surface-variant: '#464555'
  inverse-surface: '#233144'
  inverse-on-surface: '#eaf1ff'
  outline: '#777587'
  outline-variant: '#c7c4d8'
  surface-tint: '#4d44e3'
  primary: '#3525cd'
  on-primary: '#ffffff'
  primary-container: '#4f46e5'
  on-primary-container: '#dad7ff'
  inverse-primary: '#c3c0ff'
  secondary: '#565e74'
  on-secondary: '#ffffff'
  secondary-container: '#dae2fd'
  on-secondary-container: '#5c647a'
  tertiary: '#950029'
  on-tertiary: '#ffffff'
  tertiary-container: '#c20038'
  on-tertiary-container: '#ffd0d2'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e2dfff'
  primary-fixed-dim: '#c3c0ff'
  on-primary-fixed: '#0f0069'
  on-primary-fixed-variant: '#3323cc'
  secondary-fixed: '#dae2fd'
  secondary-fixed-dim: '#bec6e0'
  on-secondary-fixed: '#131b2e'
  on-secondary-fixed-variant: '#3f465c'
  tertiary-fixed: '#ffdada'
  tertiary-fixed-dim: '#ffb3b6'
  on-tertiary-fixed: '#40000c'
  on-tertiary-fixed-variant: '#920028'
  background: '#f8f9ff'
  on-background: '#0d1c2e'
  surface-variant: '#d5e3fc'
typography:
  headline-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 56px
    fontWeight: '700'
    lineHeight: 64px
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.005em
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
    letterSpacing: 0.01em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-sm: 1rem
  margin: 2rem
  margin-sm: 1rem
  space-xs: 0.5rem
  space-sm: 0.75rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

The design system establishes a calm, protective, and unmistakably modern consumer security presence. It blends the elevated clarity of contemporary fintech leaders with the approachable warmth of a trusted consumer guide. Rather than instigating panic or leaning into abrasive, dystopian cybersecurity tropes, the product radiates institutional credibility, composure, and empowerment.

### Aesthetic Principles
- **Clarity over Complexity:** Eliminate technical jargon, cryptographic metaphors, and dark hacker motifs. Communication is plain English, sentence-case, and immediately actionable.
- **Fintech Precision:** Clean white surface containers, disciplined line work, crisp light backgrounds, and considered micro-interactions reminiscent of modern financial technology.
- **Calm Authority:** High-contrast neutral typography anchors the experience, while vivid status colors are reserved strictly for semantic risk states.
- **Atmospheric Protection:** Deep nocturnal gradients paired with soft, diffuse ambient glows are reserved for high-impact hero zones to signify deep protective intelligence without sacrificing cleanliness.

## Colors

The palette relies on a clean, light base accented by functional indigo primaries and strict semantic risk indicators. Every color token adheres to WCAG AA contrast standards (minimum 4.5:1 for body copy against its respective background).

### Surface & Neutral System
- **Canvas Base:** `#F7F8FC` — Crisp, cool off-white page background providing soft separation from pure white cards.
- **Surface Layer (Cards):** `#FFFFFF` — Pure white for interactive surfaces, cards, and modal containers.
- **Border / Hairline:** `#E6E8F0` — Subtle 1px boundary layer separating components without introducing heavy visual weight.
- **Text Primary:** `#0F172A` — Deep navy slate providing deep contrast, authority, and readability.
- **Text Secondary:** `#475569` — Balanced slate gray for secondary captions, metadata, and supporting explanations.
- **Text Subtle / Placeholder:** `#94A3B8` — Soft slate for inactive icons, placeholder text, and structural dividers.

### Primary Accent
- **Indigo Base:** `#4F46E5` — Used for focal primary actions, active navigation states, and core branding elements.
- **Indigo Hover / Pressed:** `#4338CA` — Darkened state for interactive tactile feedback.
- **Indigo Soft (Tint):** `#EEF2FF` — Low-contrast container background for active chips and selected item fills.

### Semantic Risk Indicators
Semantic colors are reserved *exclusively* for risk evaluation and transaction status. They must never be repurposed for generic decoration.
- **Safe / Legitimate:** `#059669` (Emerald) — Paired with `#ECFDF5` for subtle status surfaces.
- **Caution / Suspicious:** `#D97706` (Amber) — Paired with `#FFFBEB` for alert badges and verification cues.
- **Scam / Dangerous:** `#E11D48` (Crimson) — Paired with `#FFF1F2` for critical threat alerts and immediate block states.

### Atmospheric Hero Gradient
- Deep night hero band composed of a directional gradient: `linear-gradient(135deg, #0F172A 0%, #312E81 100%)`. Paired with an interior subtle ambient glow overlay: `radial-gradient(circle at 50% 0%, rgba(79, 70, 229, 0.25) 0%, transparent 70%)`.

## Typography

The typography is built entirely on Plus Jakarta Sans (with Inter as fallback), offering geometric precision tempered by organic warmth.

### Rules & Styling
- **Case Rule:** Use sentence case exclusively across all headlines, action buttons, system labels, and navigational triggers. Title case is disallowed.
- **Hierarchy:** Reserve `headline-xl` solely for high-conversion landing heroes and major overview hubs. `headline-lg` serves as the primary standard for content sections and modal view headers.
- **Microcopy:** Set the smallest allowed text unit to 13px (`label-sm`). Never drop below this threshold to protect accessibility across all device viewports.
- **Readability:** Body text features open line heights (minimum 1.5x font size) to support rapid scanning of security analyses and threat breakdowns.

## Layout & Spacing

The layout model relies on a fluid grid bounded by a max container width of 1200px to maintain scannable focal lengths. Spacing follows an intentional 8px base grid rhythm (with a 4px half-step for micro-alignment).

### Responsive Breakpoints
- **Mobile (< 768px):** 4-column fluid layout with `margin-sm` (16px) canvas margins and `gutter-sm` (16px) column gutters. Component padding collapses from `space-xl` down to `space-lg`.
- **Tablet (768px – 1024px):** 8-column layout with 24px outer margins and 24px gutters.
- **Desktop (> 1024px):** 12-column layout with `margin` (32px) margins and `gutter` (24px) gutters, centered inside the 1200px max container.

### Layout Rules
- **Breathing Space:** Cards and analytical modules utilize generous internal padding (`space-xl` on desktop, `space-lg` on mobile).
- **Separation of Context:** Sections are separated by large rhythm blocks (`space-xl` to double `space-xl`), allowing critical security notices to stand out without competing with adjacent content.

## Elevation & Depth

Visual hierarchy is communicated through subtle boundary lines and multi-stop ambient shadows rather than stark heavy drop-shadows.

### Elevation Hierarchy
- **Level 0 (Flat / Canvas):** Applied directly to `#F7F8FC` surface. Flat structural dividers use a 1px solid border in `#E6E8F0`.
- **Level 1 (Default Card):** Pure white container `#FFFFFF` with a 1px solid `#E6E8F0` border. Shadow: `0 1px 3px rgba(15, 23, 42, 0.03), 0 6px 16px -4px rgba(15, 23, 42, 0.04)`.
- **Level 2 (Hover / Elevated Card):** Used when hovering interactive risk cards or selecting report modules. Shadow: `0 4px 6px -1px rgba(15, 23, 42, 0.04), 0 12px 24px -4px rgba(15, 23, 42, 0.06)`. Border color subtly darkens to `#DDE0EA`.
- **Level 3 (Overlays / Modals / Flying Panels):** Used for instant scam analysis modals and floating notification toasts. Shadow: `0 20px 25px -5px rgba(15, 23, 42, 0.08), 0 8px 10px -6px rgba(15, 23, 42, 0.04)`.

### Hero Band Atmospheric Depth
The deep navy-to-indigo hero section utilizes layered CSS radial gradients to produce an ambient internal glow (`rgba(79, 70, 229, 0.20)` diffused over 80px) behind floating preview surfaces, establishing depth without physical elevation conflicts.

## Shapes

The shape system pairs friendly, human rounded corners with structural precision. 

### Corner Radius Tokens
- **Core Cards & Modules:** Strictly **20px** (`border-radius: 20px`). This signature radius defines the friendly, approachable consumer fintech feel across all key white surfaces.
- **Interactive Controls (Inputs & Standard Buttons):** 10px to 12px for comfortable finger and cursor targeting.
- **Pills & Status Badges:** Fully rounded (`9999px`) for chips, risk indicators, and tag labels.
- **Icon Enclosures:** 12px rounded squares with tinted semantic fills.

## Components

### Buttons
- **Primary:** Background `#4F46E5`, text `#FFFFFF`, font `label-md`. Height 48px, horizontal padding `space-lg`, corner radius 12px. Transitions to `#4338CA` on hover. Focus ring: 3px solid `#EEF2FF` with 1px `#4F46E5` outline.
- **Secondary / Subtle:** Background `#FFFFFF`, border 1px solid `#E6E8F0`, text `#0F172A`. Transitions to `#F8FAFC` background and `#DDE0EA` border on hover.
- **Ghost:** Transparent background, text `#475569`. Hover background `#EEF2FF`, hover text `#4F46E5`.

### Cards & Result Panels
- Always pure white `#FFFFFF` with strict 20px border radius, 1px `#E6E8F0` border, and Level 1 elevation shadow.
- Internal padding is 24px (mobile) to 32px (desktop).
- When displaying a scan result, the card includes a 4px left-hand inset indicator in the corresponding semantic risk color (Emerald, Amber, or Crimson).

### Risk Chips & Badges
- Pill shape (`border-radius: 9999px`), height 28px, font `label-sm`.
- **Safe:** Background `#ECFDF5`, text `#059669`, border 1px solid `rgba(5, 150, 105, 0.15)`. Leading 6px filled emerald dot.
- **Caution:** Background `#FFFBEB`, text `#D97706`, border 1px solid `rgba(217, 119, 6, 0.15)`. Leading 6px filled amber dot.
- **Scam / Danger:** Background `#FFF1F2`, text `#E11D48`, border 1px solid `rgba(225, 29, 72, 0.15)`. Leading 6px filled crimson dot.

### Input Fields & URL / Text Scanners
- Background `#FFFFFF`, height 52px (standard single-line) or auto (multi-line scanner area), 12px border radius, 1px border `#E6E8F0`, font `body-md`.
- Placeholder color: `#94A3B8`.
- Focus state: Border color transitions to `#4F46E5` accompanied by a soft glow ring: `0 0 0 4px rgba(79, 70, 229, 0.12)`.
- Trailing action: Embedded primary button nested inside the right edge with 6px inset padding.

### Checkboxes & Radio Buttons
- 20px x 20px dimension. Corner radius 6px (checkbox) or 9999px (radio). Border 1.5px solid `#CBD5E1`.
- Checked state: Background `#4F46E5`, border `#4F46E5`, white checkmark or center pip.

### Lists & Activity Feeds
- Transparent row items separated by 1px solid `#F1F5F9` rules.
- Row padding: `space-md` vertically. Hover states trigger a smooth transition to background `#F8FAFC` with 12px rounded corner clipping.

### Scam Diagnostic Meter
- High-visibility segmented bar (3 distinct segments: Legitimate, Uncertain, Dangerous).
- 8px bar height with 4px pill gaps. Inactive tracks set to `#E2E8F0`, activating into solid semantic colors depending on risk severity.