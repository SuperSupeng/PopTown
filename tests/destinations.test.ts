import { expect, test } from 'vitest'
import { allStops } from '../src/packs/districts'
import { TRAIL_PLACES } from '../shared/places.mjs'

test('every destination supported by the server has exactly one stop on the map', () => {
  expect([...TRAIL_PLACES].sort()).toEqual(Object.keys(allStops).sort())
})
