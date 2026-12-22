import type { Destination } from '../../packs/districts'
import type { Topic } from '../motion/motionRound'

export type Bookmark = { theme: Topic; found: number[]; page?: number }
type Stop = [Destination, string, string]
export const fieldStops: Record<Topic, Stop[]> = {
  tide: [
    ['lighthouse', '月亮怎样牵动海水', 'The pull of the Moon'],
    ['pier', '给码头的木桩量水位', 'Read the waterline'],
    ['camp', '退潮后去岩石间找朋友', 'Explore a tide pool'],
    ['gate', '海湾一天涨了几米', 'Measure the tidal range'],
  ],
  music: [
    ['arcade', '同一首曲子，快一倍', 'Double the tempo'],
    ['vinyl', '把琴弦的声音调高', 'Change the pitch'],
    ['stage', '让鼓手休息一拍', 'Skip a beat'],
    ['office', '听听谁在桌边演奏', 'Compare instruments'],
  ],
  nature: [
    ['tea', '窗台上的嫩芽朝哪长', 'Follow the light'],
    ['picnic', '让蜜蜂带着花粉去旅行', 'Follow the pollen'],
    ['fountain', '送一把蒲公英小伞上天', 'Ride the wind'],
    ['zen', '落叶回到了哪里', 'Follow a fallen leaf'],
  ],
}
export function fieldAt(site: Destination) {
  for (const theme of Object.keys(fieldStops) as Topic[]) {
    const page = fieldStops[theme].findIndex((s) => s[0] === site)
    if (page !== -1) return { theme, page, entry: fieldStops[theme][page] }
  }
}
