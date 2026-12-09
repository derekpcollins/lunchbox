import { describe, expect, it } from 'vitest'
import { APP_NAME } from '../appInfo'

describe('app shell', () => {
  it('is named Lunchbox', () => {
    expect(APP_NAME).toBe('Lunchbox')
  })
})
