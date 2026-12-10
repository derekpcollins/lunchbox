import { DEFAULT_WEEKLY_LIMIT } from './rules.js'
import type { Food, Kid, Layout } from './types.js'

export const DEFAULT_LAYOUT: Layout = {
  id: 'default',
  name: 'Lunch + snack',
  boxes: [
    {
      id: 'lunch',
      name: 'Lunch box',
      sections: [
        { id: 'lunch-main', name: 'Main', hint: 'The main course' },
        { id: 'lunch-top', name: 'Top', hint: 'Fruit' },
        { id: 'lunch-top-left', name: 'Top left', hint: 'Crunchy' },
        { id: 'lunch-bottom-left', name: 'Bottom left', hint: 'Small treat or granola bar' },
        { id: 'lunch-middle', name: 'Middle', hint: 'Little thing' },
      ],
      // Measured from a photo of the steel lunch box.
      visual: {
        look: 'steel',
        columns: '30fr 18fr 52fr',
        rows: '29fr 30fr 41fr',
        areas: [
          'lunch-top-left lunch-top lunch-top',
          'lunch-top-left lunch-middle lunch-main',
          'lunch-bottom-left lunch-bottom-left lunch-main',
        ],
        aspect: 1.4,
      },
    },
    {
      id: 'snack',
      name: 'Snack box',
      sections: [
        { id: 'snack-large', name: 'Large side', hint: 'Crunchy and filling' },
        { id: 'snack-little', name: 'Little side', hint: 'Fruit' },
      ],
      // Measured from a photo of the blue and green snack box.
      visual: {
        look: 'snack',
        columns: '68fr 32fr',
        rows: '1fr',
        areas: ['snack-large snack-little'],
        aspect: 1.6,
      },
    },
  ],
}

export const DEFAULT_KID: Kid = { id: 'kid-1', name: 'Kid', layoutId: DEFAULT_LAYOUT.id }

function food(id: string, name: string, sectionIds: string[], flags: Partial<Food> = {}): Food {
  return { id, name, sectionIds, kidIds: [], weeklyLimit: DEFAULT_WEEKLY_LIMIT, preferred: false, inStock: true, avoidWith: [], ...flags }
}

export const SEED_FOODS: Food[] = [
  // Mains
  food('uncrustable', 'Uncrustable', ['lunch-main']),
  food('noodles', 'Noodles', ['lunch-main']),
  food('ritz-pb', 'Ritz with peanut butter', ['lunch-main']),
  // Fruit
  food('fd-strawberries', 'Freeze-dried strawberries', ['lunch-top', 'snack-little'], { avoidWith: ['fd-blueberries'] }),
  food('fd-blueberries', 'Freeze-dried blueberries', ['lunch-top', 'snack-little'], { avoidWith: ['fd-strawberries'] }),
  food('apples', 'Cut-up apples', ['lunch-top']),
  // Fresh berries: picked first when in stock; usually only one kind is on hand, so up to every day.
  food('raspberries', 'Fresh raspberries', ['snack-little'], { preferred: true, weeklyLimit: 5 }),
  food('strawberries', 'Fresh strawberries', ['snack-little'], { preferred: true, weeklyLimit: 5 }),
  // Crunchy
  food('pretzels', 'Pretzels', ['lunch-top-left', 'snack-large']),
  food('popcorn', 'Popcorn', ['lunch-top-left', 'snack-large']),
  food('seaweed', 'Seaweed', ['lunch-top-left']),
  food('chips', 'Chips', ['lunch-top-left']),
  food('mama-bread', 'Mama bread', ['snack-large']),
  food('veggie-straws', 'Veggie straws', ['snack-large']),
  // Treats (placeholder until specific treats are listed)
  food('granola-bar', 'Granola bar', ['lunch-bottom-left']),
  food('small-treat', 'Small treat', ['lunch-bottom-left']),
  food('chocolate-chips', 'Chocolate chips', ['lunch-bottom-left']),
  // Little thing: only option, so every day
  food('cashews', 'Cashews', ['lunch-middle'], { weeklyLimit: 5 }),
]

/** Bump when foods are added to SEED_FOODS, and list them below. */
export const SEED_VERSION = 3

/**
 * Seed foods added after the first release, by the seed version that added
 * them. Devices with older saved data get these added once, so their own
 * edits are kept. (Version 1 is the original list.)
 */
export const SEED_ADDITIONS: Record<number, string[]> = {
  2: ['chocolate-chips'],
}

/**
 * "Don't pair" rules added after release, by seed version. Applied once to
 * older saved data, only between foods the device still has.
 */
export const SEED_PAIRINGS: Record<number, [string, string][]> = {
  3: [['fd-strawberries', 'fd-blueberries']],
}
