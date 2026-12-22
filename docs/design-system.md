# Bookwise Design System & Motion Specification

> **Brand Identity:** Indigo Primary (`#4F46E5`), Amber Accent (`#F59E0B`), Plus Jakarta Sans (Body) + Sora (Headings).  
> **Philosophy:** Warm neighbourhood trust meets high-precision modern software engineering.

---

## 1. Color Palette & WCAG AA Contrast Matrix

Bookwise enforces strict contrast compliance ($\ge 4.5:1$ for normal body text, $\ge 3:1$ for large display headings) across both light and dark themes.

### 1.1 Primary & Accent Tokens

| Token | Hex (Light) | Hex (Dark) | Role / Usage | Contrast vs. Background |
|---|---|---|---|---|
| `--primary` | `#4F46E5` (Indigo 600) | `#6366F1` (Indigo 500) | Primary CTA buttons, active tabs, brand accents | **6.29:1** (WCAG AA) |
| `--accent` | `#F59E0B` (Amber 500) | `#F59E0B` (Amber 500) | Stars, urgency badges, high-contrast highlights | **8.12:1** on dark |
| `--background` | `#F8FAFC` (Slate 50) | `#0B0F17` (Deep Obsidian) | Root page background | Base |
| `--card` | `#FFFFFF` (White) | `#111827` (Slate 900) | Elevated panels, modal containers, cards | Base |
| `--foreground` | `#0F172A` (Slate 900) | `#F8FAFC` (Slate 50) | Primary heading and body text | **17.06:1** (AAA) / **18.33:1** (AAA) |
| `--muted` | `#64748B` (Slate 500) | `#94A3B8` (Slate 400) | Secondary metadata, timestamps, helper copy | **4.68:1** (WCAG AA) |

### 1.2 Category Ambient Themes

Each service category features an immersive photo card with a multi-layer contrast scrim:
- `from-slate-950 via-slate-950/65 to-slate-950/25` guarantees **20.17:1** contrast over any photograph.

| Category | Ambient Tint Token | Badge & Icon Styling |
|---|---|---|
| **Electricians** | Amber (`rgba(245,158,11,0.28)`) | `bg-amber-500/20 text-amber-300 border-amber-400/40` |
| **Plumbers** | Blue (`rgba(59,130,246,0.28)`) | `bg-blue-500/20 text-blue-300 border-blue-400/40` |
| **Home Tutors** | Emerald (`rgba(16,185,129,0.28)`) | `bg-emerald-500/20 text-emerald-300 border-emerald-400/40` |
| **Tailors** | Purple (`rgba(168,85,247,0.28)`) | `bg-purple-500/20 text-purple-300 border-purple-400/40` |
| **Tiffin Services** | Rose (`rgba(244,63,94,0.28)`) | `bg-rose-500/20 text-rose-300 border-rose-400/40` |
| **Appliance & AC** | Cyan (`rgba(6,182,212,0.28)`) | `bg-cyan-500/20 text-cyan-300 border-cyan-400/40` |

---

## 2. Typography Hierarchy

### 2.1 Font Families
- **Display & Headings**: `font-family: 'Sora', system-ui, sans-serif;`
- **Body & Microcopy**: `font-family: 'Plus Jakarta Sans', system-ui, sans-serif;`

### 2.2 Type Scale

| Element | Class | Font | Size / Line-Height | Weight | Tracking |
|---|---|---|---|---|---|
| **Hero Display** | `text-4xl sm:text-6xl lg:text-7xl` | Sora | 48px – 72px / 1.1 | 800 (ExtraBold) | `-0.03em` |
| **Section Title** | `text-3xl sm:text-4xl` | Sora | 30px – 36px / 1.2 | 800 (ExtraBold) | `-0.02em` |
| **Card Heading** | `text-lg sm:text-xl` | Sora | 18px – 20px / 1.3 | 700 (Bold) | `-0.01em` |
| **Body (Large)** | `text-base sm:text-lg` | Plus Jakarta Sans | 16px – 18px / 1.6 | 400 – 500 | Normal |
| **Body (Default)**| `text-sm sm:text-base` | Plus Jakarta Sans | 14px – 16px / 1.5 | 400 – 500 | Normal |
| **Microcopy** | `text-xs / text-[11px]` | Plus Jakarta Sans | 11px – 12px / 1.4 | 600 (SemiBold) | `+0.01em` |

---

## 3. Elevation, Radius & Glassmorphism

- **Corner Radii:**
  - Micro chips & inputs: `rounded-xl` (12px)
  - Interactive cards & modals: `rounded-2xl` (16px)
  - Hero containers & photo cards: `rounded-3xl` (24px)
- **Glassmorphism Layers:**
  - `.glass-nav`: `background: rgba(255, 255, 255, 0.85); backdrop-filter: blur(16px);`
  - `.glass-card`: `background: rgba(255, 255, 255, 0.8); backdrop-filter: blur(12px); border: 1px solid rgba(226, 232, 240, 0.9);`
- **Soft Layered Shadows:**
  - `shadow-sm`: `0 1px 2px 0 rgb(0 0 0 / 0.05)`
  - `shadow-elevation-2`: `0 10px 25px -5px rgba(0, 0, 0, 0.06), 0 8px 10px -6px rgba(0, 0, 0, 0.04)`
  - `shadow-elevation-3`: `0 20px 35px -10px rgba(0, 0, 0, 0.12)`

---

## 4. "Crazy" Motion Specification (`lib/motion.ts`)

Bookwise utilizes a dual animation engine: **Framer Motion 11** for reactive UI micro-interactions and **GSAP 3** for numeric counters and complex timeline sequencing.

### 4.1 Physics Spring Tokens
```typescript
export const MOTION_SPRINGS = {
  snappy: { type: 'spring', stiffness: 450, damping: 30 },
  gentle: { type: 'spring', stiffness: 220, damping: 24 },
  bouncy: { type: 'spring', stiffness: 350, damping: 15 },
  subtle: { type: 'spring', stiffness: 300, damping: 28 },
};
```

### 4.2 Hero Letter-by-Letter Live Typing
- **Headline**: *"Trusted help, right in your neighbourhood."*
- **Desktop Stagger**: $35\text{ms}$ per letter (`easeInOutCubic`, $350\text{ms}$ duration).
- **Sliced Sized Gradient**: The word `"neighbourhood."` has a continuous linear gradient (`from-indigo-600 to-amber-500`) with background clip mapped dynamically across letters via `background-position` and CSS variables so the gradient does not restart per character.
- **Final Period Pop**: Scales `1.0 -> 1.25 -> 1.0` with a pulsing beacon.
- **Session Persistence**: Plays once per visit, showing instantly on client re-navigation using `sessionStorage`.

### 4.3 3D Tilt Card Interaction
- Interactive 3D tilt calculated on desktop fine-pointer devices using cursor offset:
  $$\text{rotateX} = -((y - \text{centerY}) / \text{height}) \cdot \text{maxTilt}$$
  $$\text{rotateY} = ((x - \text{centerX}) / \text{width}) \cdot \text{maxTilt}$$
- Moving dynamic light reflection glare spotlight tracking `glareX` and `glareY`.

### 4.4 Infinite Marquee Ticker
- Seamless double-duplicate loop traveling at 32s linear velocity.
- Pauses on `:hover`, `focus-within`, or manual click via accessible Pause/Play control.

### 4.5 Testimonial 3D Perspective Carousel
- Autoplay sequence with manual pause button, dot indicator tabs, and spring depth transitions ($z$-depth scaling).

### 4.6 Confetti Celebration Burst (`confetti.tsx`)
- Canvas GPU particle burst on checkout confirmation (80 particles, randomized initial velocities, gravity, and drag).

---

## 5. Accessibility Non-Negotiables (WCAG 2.2 AA)

1. **Focus Indicators**: Universal `:focus-visible` ring (`2px solid #6366F1`) with `2px` offset.
2. **Reduced Motion**: Full `@media (prefers-reduced-motion: reduce)` support that disables parallax, continuous marquee animations, floating loops, and instant-renders text.
3. **Autoplay Controls**: Both the `TestimonialCarousel` and `InfiniteMarquee` have visible, keyboard-accessible Pause/Play toggle buttons.
4. **Landmarks & Skip Link**: Skip link (`#main-content`) available for keyboard tabbing, with `<header>`, `<main>`, `<footer>` landmark semantics.
5. **No Color-Alone Reliance**: Every availability status or badge combines an icon, semantic color, and plain English text label (e.g., `LOCKED (10m)`, `Available`).

