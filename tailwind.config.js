/** @type {import('tailwindcss').Config} */

// Semantic color tokens (P32.1). Each one reads a CSS variable holding RGB channels, defined per
// theme in src/index.css, so opacity modifiers (`bg-surface/60`) keep working. Tokens are scoped
// to the utility they belong to: `bg-surface`, `border-line`, `text-muted`. Raw `gray-*` classes
// are banned by src/presentation/__tests__/colorTokens.test.ts.
const token = (name) => `rgb(var(--color-${name}) / <alpha-value>)`

const text = {
  fg: token('fg'), // primary text (white in dark)
  'fg-soft': token('fg-soft'),
  secondary: token('secondary'),
  tertiary: token('tertiary'),
  muted: token('muted'), // the usual secondary text
  subtle: token('subtle'),
  faint: token('faint'),
  inverse: token('inverse'), // dark text on bright accent badges
  // Amber "heads-up" text (coach notes, warm-ups, warnings), readable on an amber wash in both themes
  warning: token('warning'),
  'warning-soft': token('warning-soft'),
  'warning-strong': token('warning-strong'),
  'warning-vivid': token('warning-vivid'),
}

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      backgroundColor: {
        canvas: token('canvas'), // the app background
        surface: token('surface'), // cards, sheets, nav bars
        raised: token('raised'), // inputs, chips, secondary buttons
        strong: token('strong'), // pressed or hovered raised elements, tracks
        tint: token('tint'), // translucent wash over a surface: bg-tint/10
        'line-stronger': token('line-stronger'), // hairline dividers drawn as boxes
        'warning-deep': token('warning-deep'), // solid amber chip behind warning text
      },
      borderColor: {
        line: token('line'),
        'line-strong': token('line-strong'),
        'line-stronger': token('line-stronger'),
        'line-strongest': token('line-strongest'),
      },
      textColor: text,
      placeholderColor: text,
    },
  },
  plugins: [],
}
