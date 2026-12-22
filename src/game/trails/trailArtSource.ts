import { createContext } from 'react'
import type { TownSnapshot } from '../../../shared/street'

// Visual imports are opt-in. The current shelf stays local until a piece is chosen.
export const TrailArtSource = createContext<Pick<TownSnapshot, 'beadGallery' | 'clayShelf'>>({
  beadGallery: [],
  clayShelf: [],
})
