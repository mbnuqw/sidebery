import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

const stylus = createRequire(import.meta.url)('stylus')

describe('Tab tree indentation guides', () => {
  test('apply the Styles Editor opacity to the guide rather than the tab body', () => {
    const source = readFileSync(join(import.meta.dirname, 'tab.styl'), 'utf8')
    const css = stylus(source)
      .set('paths', [import.meta.dirname])
      .render()
    const stylesheet = document.createElement('style')
    stylesheet.textContent = css
    document.head.appendChild(stylesheet)

    try {
      const rules = Array.from(stylesheet.sheet?.cssRules ?? [])
      const findRule = selector =>
        rules.find(
          rule =>
            rule instanceof CSSStyleRule && rule.selectorText === selector
        )

      expect(findRule('.Tab .body::after')?.style.getPropertyValue('opacity')).toBe(
        'var(--tabs-lvl-opacity)'
      )
      expect(findRule('.Tab .body')?.style.getPropertyValue('opacity')).toBe('')
    } finally {
      stylesheet.remove()
    }
  })
})
