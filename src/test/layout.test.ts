import { describe, expect, it } from 'vitest'
import { DEFAULT_LAYOUT } from '../domain/seed'

describe('box pictures', () => {
  for (const box of DEFAULT_LAYOUT.boxes) {
    if (!box.visual) continue
    const { areas, columns, rows } = box.visual

    it(`${box.name}: grid areas name exactly the box's sections`, () => {
      const named = new Set(areas.flatMap((r) => r.split(/\s+/)))
      expect([...named].sort()).toEqual(box.sections.map((s) => s.id).sort())
    })

    it(`${box.name}: areas match the column and row counts`, () => {
      expect(areas).toHaveLength(rows.split(/\s+/).length)
      for (const r of areas) expect(r.split(/\s+/)).toHaveLength(columns.split(/\s+/).length)
    })
  }
})
