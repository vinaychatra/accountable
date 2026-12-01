// The spec's color rules ("Look and feel", "Colors"): every color lives in index.css as a variable.
import { describe, expect, it } from 'vitest'
import css from '../index.css?raw'

const sources = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!../test/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** The `--color-*` variables set in one CSS block, by name without the prefix. */
function colorsIn(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`index.css has no ${selector} block`)
  const block = css.slice(start, css.indexOf('}', start))
  return Object.fromEntries(
    [...block.matchAll(/--color-([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]),
  )
}

const light = colorsIn('@theme')

/** Each match of a pattern in the code, as "file: match", so a failure says where to look. */
function findInSources(pattern: RegExp, skipLine: (line: string) => boolean = () => false): string[] {
  return Object.entries(sources).flatMap(([file, text]) =>
    text
      .split('\n')
      .filter((line) => !skipLine(line))
      .flatMap((line) => [...line.matchAll(pattern)].map((match) => `${file}: ${match[0]}`)),
  )
}

describe('colors live in one place', () => {
  it('defines every color variable the code uses', () => {
    const used = new Set(
      [...Object.values(sources), css].flatMap((text) =>
        [...text.matchAll(/var\(--color-([\w-]+)\)/g)].map((m) => m[1]),
      ),
    )
    expect([...used].filter((name) => !(name in light))).toEqual([])
  })

  it('has no hex or rgb colors outside index.css', () => {
    expect(findInSources(/#[0-9a-f]{3,8}\b|\b(rgb|hsl)a?\(/gi)).toEqual([])
  })

  it('has no fixed white or black outside index.css, apart from white text on the danger fill', () => {
    expect(findInSources(/\b(bg|text|border)-(white|black)\b/g, (line) => line.includes('bg-danger'))).toEqual([])
  })
})

type Palette = Record<string, string>

const dark: Palette = { ...light, ...colorsIn(":root[data-theme='dark']") }

/** Relative luminance, as WCAG defines it, of a #rgb or #rrggbb color. */
function luminance(hex: string | undefined): number {
  if (!hex || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) throw new Error(`Not a #rgb or #rrggbb color: ${hex}`)
  const digits = hex.slice(1)
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits
  const [r, g, b] = [0, 2, 4].map((start) => {
    const channel = parseInt(full.slice(start, start + 2), 16) / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (lighter + 0.05) / (darker + 0.05)
}

/** The pairings of text and background colors that measure below the minimum, with their ratio. */
function below(palette: Palette, texts: string[], backgrounds: string[], minimum: number): string[] {
  return texts.flatMap((text) =>
    backgrounds
      .map((background) => ({ text, background, ratio: contrast(palette[text], palette[background]) }))
      .filter(({ ratio }) => ratio < minimum)
      .map(({ background, ratio }) => `${text} on ${background}: ${ratio.toFixed(2)}`),
  )
}

const TEXT_SHADES = ['muted', 'sea-text', 'marigold-text', 'coral-text', 'cerulean-text', 'raspberry-text', 'won-text']
const PILLS = [
  ['sea-text', 'sea-tint'],
  ['marigold-text', 'marigold-tint'],
  ['coral-text', 'coral-tint'],
  ['cerulean-text', 'cerulean-tint'],
  ['raspberry-text', 'raspberry-tint'],
  ['won-text', 'won-tint'],
  ['muted', 'slate-tint'],
]
const SURFACES = ['panel', 'page', 'raised']
const BRIGHT_FILLS = ['sea', 'sea-dark', 'marigold', 'coral']

function pillsBelow(palette: Palette, minimum: number): string[] {
  return PILLS.flatMap(([text, tint]) => below(palette, [text], [tint], minimum))
}

describe('the dark set', () => {
  it('only changes colors the light set has', () => {
    expect(Object.keys(dark).filter((name) => !(name in light))).toEqual([])
  })
})

describe('light mode contrast', () => {
  it('has every text shade at least 4.9:1 on white and on the page', () => {
    expect(below(light, ['ink', ...TEXT_SHADES], ['panel', 'page'], 4.9)).toEqual([])
  })

  it('has every pill at least 4.5:1', () => {
    expect(pillsBelow(light, 4.5)).toEqual([])
  })
})

describe('dark mode contrast', () => {
  it('has every text shade at least 5.5:1 on black, the page and the raised surface', () => {
    expect(below(dark, TEXT_SHADES, SURFACES, 5.5)).toEqual([])
  })

  it('has every pill at least 6:1', () => {
    expect(pillsBelow(dark, 6)).toEqual([])
  })

  it('has the Sea Mist ink at least 9:1 on every surface', () => {
    expect(dark.ink).toBe('#cdd8db')
    expect(below(dark, ['ink'], SURFACES, 9)).toEqual([])
  })
})

describe.each([
  ['light', light],
  ['dark', dark],
])('in %s mode', (_, palette) => {
  it('has the focus ring at least 3:1 on every surface', () => {
    expect(below(palette, ['cerulean'], SURFACES, 3)).toEqual([])
  })

  it('has text on every bright fill at least 4.5:1', () => {
    expect(below(palette, ['on-fill'], BRIGHT_FILLS, 4.5)).toEqual([])
  })

  it('has toast and tooltip text at least 4.5:1', () => {
    expect(below(palette, ['notice-text'], ['notice'], 4.5)).toEqual([])
  })
})
