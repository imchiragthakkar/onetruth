# Design System Foundations
## Guru Sahayak v1.0 — "Sunrise Orange" Theme

**Last Updated:** 2026-02-19  
**Status:** Active  
**Owner:** UX Lead

---

## 1. Design Principles

1. **Warmth** — Colours and typography make users feel welcomed and safe.
2. **Clarity** — Information hierarchy is unambiguous; nothing competes for attention.
3. **Accessibility** — All text meets WCAG 2.1 AA contrast ratios.
4. **Cultural resonance** — Sunrise Orange draws from saffron, sunrise, and hope — meaningful across Indian cultures.

---

## 2. Colour Tokens

### Primary Palette — Sunrise Orange

| Token | Hex | RGB | Usage |
|---|---|---|---|
| `--color-primary-50` | `#FFF7ED` | 255, 247, 237 | Backgrounds, tinted surfaces |
| `--color-primary-100` | `#FFEDD5` | 255, 237, 213 | Hover states on light |
| `--color-primary-200` | `#FED7AA` | 254, 215, 170 | Borders, dividers |
| `--color-primary-300` | `#FDBA74` | 253, 186, 116 | Disabled CTA |
| `--color-primary-400` | `#FB923C` | 251, 146, 60 | Secondary CTA, chips |
| `--color-primary-500` | `#F97316` | 249, 115, 22 | **Primary CTA, links** |
| `--color-primary-600` | `#EA580C` | 234, 88, 12 | Hover on CTA |
| `--color-primary-700` | `#C2410C` | 194, 65, 12 | Active/pressed state |
| `--color-primary-900` | `#7C2D12` | 124, 45, 18 | High-contrast text on light |

### Neutral Palette

| Token | Hex | Usage |
|---|---|---|
| `--color-neutral-50` | `#FAFAFA` | Page background |
| `--color-neutral-100` | `#F5F5F5` | Card background |
| `--color-neutral-200` | `#E5E5E5` | Borders |
| `--color-neutral-400` | `#A3A3A3` | Placeholder text |
| `--color-neutral-700` | `#404040` | Secondary body text |
| `--color-neutral-900` | `#171717` | Primary body text |

### Semantic Colours

| Token | Hex | Usage |
|---|---|---|
| `--color-success-500` | `#22C55E` | Success states, confirmations |
| `--color-warning-500` | `#EAB308` | Warnings, attention |
| `--color-error-500` | `#EF4444` | Errors, destructive actions |
| `--color-crisis-bg` | `#FEF2F2` | Crisis escalation background |
| `--color-crisis-border` | `#FECACA` | Crisis card border |
| `--color-crisis-text` | `#B91C1C` | Crisis text (passes WCAG AA on `--color-crisis-bg`) |

### Dark Mode Overrides

| Token | Dark Value |
|---|---|
| `--color-surface` | `#1C1917` (warm-dark, not pure black) |
| `--color-surface-elevated` | `#292524` |
| `--color-on-surface` | `#FAFAF9` |
| `--color-primary-500` | `#FB923C` (slightly warmer for dark) |

---

## 3. Accessibility Contrast Check (WCAG 2.1 AA)

| Foreground | Background | Ratio | AA Pass? |
|---|---|---|---|
| `--color-primary-500` (#F97316) | `#FFFFFF` | 3.1:1 | ❌ (AA large text only) |
| `--color-primary-600` (#EA580C) | `#FFFFFF` | 4.6:1 | ✅ AA |
| `--color-primary-700` (#C2410C) | `#FFFFFF` | 7.2:1 | ✅ AAA |
| `--color-neutral-900` (#171717) | `#FFFFFF` | 17.8:1 | ✅ AAA |
| `--color-neutral-900` (#171717) | `--color-primary-100` (#FFEDD5) | 14.1:1 | ✅ AAA |
| `#FFFFFF` | `--color-primary-600` (#EA580C) | 4.6:1 | ✅ AA |
| `--color-crisis-text` (#B91C1C) | `--color-crisis-bg` (#FEF2F2) | 5.9:1 | ✅ AA |

> ⚠️ **Rule:** Never use `--color-primary-500` for body text on white backgrounds. Use `--color-primary-600` or darker.

---

## 4. Typography

### Font Families

| Role | Font | Fallback |
|---|---|---|
| Display / Headings | **Plus Jakarta Sans** | `-apple-system, sans-serif` |
| Body | **Inter** | `-apple-system, sans-serif` |
| Monospace (code) | **JetBrains Mono** | `monospace` |

Import from Google Fonts:
```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
```

### Type Scale

| Token | Size | Weight | Line Height | Usage |
|---|---|---|---|---|
| `--text-display` | 48px / 3rem | 700 | 1.1 | Hero headings |
| `--text-h1` | 36px / 2.25rem | 700 | 1.2 | Page titles |
| `--text-h2` | 28px / 1.75rem | 600 | 1.3 | Section headings |
| `--text-h3` | 22px / 1.375rem | 600 | 1.4 | Card headings |
| `--text-h4` | 18px / 1.125rem | 600 | 1.4 | Sub-headings |
| `--text-body-lg` | 18px / 1.125rem | 400 | 1.6 | Lead paragraphs |
| `--text-body` | 16px / 1rem | 400 | 1.6 | Body text |
| `--text-body-sm` | 14px / 0.875rem | 400 | 1.5 | Captions, meta |
| `--text-label` | 12px / 0.75rem | 500 | 1.4 | Labels, badges |

---

## 5. Spacing Scale (4px Base Grid)

| Token | Value | Usage |
|---|---|---|
| `--space-1` | 4px | Micro spacing (icon gaps) |
| `--space-2` | 8px | Tight spacing (button padding) |
| `--space-3` | 12px | Small spacing |
| `--space-4` | 16px | Default padding |
| `--space-5` | 20px | Medium padding |
| `--space-6` | 24px | Card padding |
| `--space-8` | 32px | Section padding |
| `--space-10` | 40px | Large section gap |
| `--space-12` | 48px | Hero padding |
| `--space-16` | 64px | Page section margin |
| `--space-24` | 96px | Major layout gap |

---

## 6. Border Radius & Elevation

| Token | Value | Usage |
|---|---|---|
| `--radius-sm` | 6px | Small inputs, chips |
| `--radius-md` | 10px | Cards, modals |
| `--radius-lg` | 16px | Sheets, drawers |
| `--radius-xl` | 24px | Hero cards |
| `--radius-full` | 9999px | Pills, avatars |

| Elevation | Box Shadow | Usage |
|---|---|---|
| 0 | none | Flat elements |
| 1 | `0 1px 3px rgba(0,0,0,0.08)` | Cards (resting) |
| 2 | `0 4px 12px rgba(0,0,0,0.10)` | Cards (hover), dropdowns |
| 3 | `0 8px 24px rgba(0,0,0,0.12)` | Modals |
| 4 | `0 16px 48px rgba(0,0,0,0.16)` | Full-screen overlays |

---

## 7. Core Component List

| Component | Description | Variants |
|---|---|---|
| **Button** | Primary CTA, secondary, ghost, destructive | size: sm / md / lg; state: default / hover / active / disabled / loading |
| **Input** | Text, textarea, select | state: default / focus / error / disabled |
| **Card** | Content container | base / elevated / interactive |
| **Chat Bubble** | AI vs user messages | ai / user; with/without avatar |
| **AI Response Card** | Structured reflection output | with sections (reflection, question, action) |
| **Crisis Banner** | Full-width safety alert | escalation levels 1 / 2 / 3 |
| **Persona Badge** | Age-group indicator | student / professional / parent / elder |
| **Navigation Bar** | Bottom nav (mobile) / side nav (web) | — |
| **Toast / Snackbar** | Ephemeral notifications | success / info / warning / error |
| **Modal / Sheet** | Overlays | centered modal / bottom sheet |
| **Avatar** | User profile image | initials fallback |
| **Progress Indicator** | Session progress | linear / circular |
| **Language Toggle** | Hindi ↔ English switch | — |
| **Onboarding Step** | Multi-step flow card | with progress dots |

---

## 8. Motion & Animation

| Type | Duration | Easing | Usage |
|---|---|---|---|
| Micro-interaction | 100–150ms | `ease-out` | Button press, toggle |
| Transition | 200–250ms | `ease-in-out` | Tab switch, accordion |
| Entrance | 300ms | `cubic-bezier(0.16,1,0.3,1)` | Card appear, modal open |
| Exit | 200ms | `ease-in` | Modal close, toast dismiss |

**Principle:** Animations serve clarity, not decoration. Users with `prefers-reduced-motion` receive no transitions.

---

## 9. Iconography

- **Library:** Lucide React (already in `package.json`)
- **Size:** 20px default, 16px small, 24px large
- **Stroke width:** 1.5px
- **Color:** inherits from text colour; never hardcoded

---

## 10. Implementation Notes

CSS custom properties should be defined in `:root` in `src/index.css`. Dark mode overrides use `[data-theme="dark"]` or `@media (prefers-color-scheme: dark)`. Token names follow the `--category-variant-modifier` convention throughout.
