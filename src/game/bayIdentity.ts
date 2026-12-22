import { readSpace } from '../../shared/room.mjs'

export const space = readSpace(new URLSearchParams(typeof location === 'undefined' ? '' : location.search))
