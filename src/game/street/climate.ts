// All clients share one calendar, independent of the viewer's system timezone.
// The simulated weather is deterministic and requires no location permission.
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
export type Weather = 'clear' | 'rain' | 'snow'
export type Climate = Readonly<{ season: Season; weather: Weather }>

const offset = 8 * 3600_000
export function townDay(now = Date.now()) {
  return Math.floor((now + offset) / 86400_000)
}

const seasons: readonly Season[] = ['winter', 'spring', 'summer', 'autumn']
const probability = { spring: 32, summer: 25, autumn: 16, winter: 28 }

export function climateAt(
  now = Date.now(),
  season: Season | 'auto' = 'auto',
  weather: Weather | 'auto' = 'auto',
): Climate {
  if (season === 'auto') season = seasons[Math.floor((new Date(now + offset).getUTCMonth() + 1) / 3) % 4]
  if (weather === 'auto') {
    // Six-hour fronts. A given day and season always reproduce the same weather.
    const period = Math.floor((now + offset) / 21600_000)
    const seed = Math.imul(period ^ (period >>> 9), 1103515245) + 12345
    weather = (seed >>> 8) % 100 < probability[season] ? (season === 'winter' ? 'snow' : 'rain') : 'clear'
  }
  return { season, weather }
}

// Select yellow-green vegetation by chroma. Preserve outlines, the luminance
// contrast of painted leaves, water, brick, skin tones and the alpha channel.
// Evaluated on a source layer once when a season changes.
export function seasonalColor(pixels: Uint8ClampedArray, season: Season) {
  if (season === 'spring') return
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2]
    if (g < 34 || g + 15 < r || b + 14 > g || !pixels[i + 3]) continue
    const intensity = Math.min(1, (g + 15 - r) / 18, (g - b - 14) / 25)
    const l = 0.3 * r + 0.6 * g + 0.1 * b
    if (season === 'summer') {
      pixels[i] = r * (1 - 0.22 * intensity)
      pixels[i + 1] = g * (1 + 0.06 * intensity)
      pixels[i + 2] = b + l * 0.105 * intensity
    } else if (season === 'autumn') {
      pixels[i] = r + (l * 1.3 + 25 - r) * intensity
      pixels[i + 1] = g + (0.84 * l - 6 - g) * intensity
      pixels[i + 2] = b + (0.33 * l - b) * intensity
    } else {
      const white = Math.min(247, 1.26 * l + 44)
      pixels[i] = r + (0.91 * white - r) * intensity
      pixels[i + 1] = g + (0.96 * white - g) * intensity
      pixels[i + 2] = b + (white + 12 - b) * intensity
    }
  }
}

export function seasonalMap(source: HTMLImageElement | HTMLCanvasElement) {
  let lastSeason: Season = 'spring'
  let cached: HTMLCanvasElement | undefined
  return (season: Season = 'spring') => {
    if (lastSeason !== season) {
      lastSeason = season
      cached = undefined
      if (season !== 'spring') {
        const sheet = document.createElement('canvas')
        sheet.width = source.width
        sheet.height = source.height
        const c = sheet.getContext('2d', { willReadFrequently: true })
        if (c) {
          c.drawImage(source, 0, 0)
          const bitmap = c.getImageData(0, 0, sheet.width, sheet.height)
          seasonalColor(bitmap.data, season)
          // Clear pending vector commands before writing the raster; some
          // deferred canvases would replay the original image over the tint.
          sheet.width = source.width
          c.putImageData(bitmap, 0, 0)
          cached = sheet
        }
      }
    }
    return cached ?? source
  }
}
