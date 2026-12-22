import type { DistrictId, LocalizedText, TownSpotId } from '../../shared/street'

export const TILE = 32
export const MAP_COLS = 64
export const MAP_ROWS = 38
export const PACK_ID = 'main-street'
export const LAYOUT_VERSION = 'poptown-64x38-v2-craft'

export const T = {
  GRASS_0: 0,
  GRASS_1: 1,
  GRASS_2: 2,
  GRASS_3: 3,
  GRASS_FLOWER_A: 4,
  GRASS_FLOWER_B: 5,
  GRASS_PETAL_A: 6,
  GRASS_PETAL_B: 7,
  GRASS_CLOVER_A: 8,
  GRASS_CLOVER_B: 9,
  PLAZA_0: 16,
  PLAZA_1: 17,
  PLAZA_2: 18,
  PLAZA_3: 19,
  CROSSWALK_H: 22,
  CROSSWALK_V: 23,
  BRICK_0: 48,
  BRICK_1: 49,
  BRICK_2: 50,
  BRICK_3: 51,
  DECK_0: 52,
  DECK_1: 53,
  DECK_2: 54,
  DECK_3: 55,
  BRICK_SHEEN: 56,
  CYAN_0: 64,
  CYAN_1: 65,
  CYAN_2: 66,
  CYAN_3: 67,
  WATER_0: 68,
  WATER_1: 69,
  WATER_2: 70,
  WATER_3: 71,
  RAILING_S: 80,
  PIER_PILING_0: 81,
  PIER_PILING_1: 82,
  STREAM_0: 96,
  STREAM_1: 97,
  STREAM_2: 98,
  STREAM_3: 99,
  STREAM_LILY_0: 100,
  STREAM_LILY_1: 101,
  STREAM_KOI: 102,
  BRIDGE_DECK: 103,
  STONE_PATH_0: 104,
  STONE_PATH_1: 105,
  DEEP_WATER_0: 106,
  DEEP_WATER_1: 107,
  JETTY_STONE: 108,
  PIER_EDGE_W: 109,
  PIER_EDGE_E: 110,
  PROM_MID: 117,
} as const

export const SPAWN_POINT = { x: 32.0, y: 31.0 } as const

export const DISTRICT_TELEPORTS: Record<DistrictId, { x: number; y: number }> = {
  square: { x: 32.0, y: 26.2 },
  shops: { x: 21.5, y: 15.2 },
  sakura: { x: 11.0, y: 4.5 },
  harbor: { x: 49.5, y: 34.4 },
  stage: { x: 54.0, y: 8.3 },
}

export type ShopSlotSpec = {
  id: string
  /** Bottom-center anchor in tiles */
  x: number
  y: number
  /** Walkable tile right outside the shop door */
  doorX: number
  doorY: number
  /** Where the AI shopkeeper stands outside to wave */
  keeperX: number
  keeperY: number
  /** Label shown on open PR lots */
  lotLabel: LocalizedText
}

export const MAIN_STREET_SLOTS: readonly ShopSlotSpec[] = [
  // West Upper Row (Sunbeam Coffee, Nightbreeze Vinyl, Pixel Bead Lab)
  {
    id: 'west-1',
    x: 7.5,
    y: 13.5,
    doorX: 7.5,
    doorY: 14.8,
    keeperX: 9.8,
    keeperY: 14.3,
    lotLabel: { en: 'West Lot #1', zh: '西街 1 号铺' },
  },
  {
    id: 'west-2',
    x: 14.5,
    y: 13.5,
    doorX: 14.5,
    doorY: 14.8,
    keeperX: 16.8,
    keeperY: 14.3,
    lotLabel: { en: 'West Lot #2', zh: '西街 2 号铺' },
  },
  {
    id: 'west-3',
    x: 21.5,
    y: 13.5,
    doorX: 21.5,
    doorY: 14.8,
    keeperX: 23.8,
    keeperY: 14.3,
    lotLabel: { en: 'West Lot #3', zh: '西街 3 号铺' },
  },
  // West Lower Row (SnapBox Polaroid, Oddities Gacha)
  {
    id: 'west-4',
    x: 9.5,
    y: 23.5,
    doorX: 9.5,
    doorY: 24.8,
    keeperX: 11.9,
    keeperY: 24.3,
    lotLabel: { en: 'West Lot #4', zh: '西街 4 号铺' },
  },
  {
    id: 'west-5',
    x: 18.5,
    y: 23.5,
    doorX: 18.5,
    doorY: 24.8,
    keeperX: 20.9,
    keeperY: 24.3,
    lotLabel: { en: 'West Lot #5', zh: '西街 5 号铺' },
  },
  // East Upper Row (Cozy Clay Studio, Pixel Arcade, Sakura Tea)
  {
    id: 'east-1',
    x: 42.5,
    y: 13.5,
    doorX: 42.5,
    doorY: 14.8,
    keeperX: 44.8,
    keeperY: 14.3,
    lotLabel: { en: 'East Lot #1', zh: '东街 1 号铺' },
  },
  {
    id: 'east-2',
    x: 49.5,
    y: 13.5,
    doorX: 49.5,
    doorY: 14.8,
    keeperX: 51.8,
    keeperY: 14.3,
    lotLabel: { en: 'East Lot #2', zh: '东街 2 号铺' },
  },
  {
    id: 'east-3',
    x: 56.5,
    y: 13.5,
    doorX: 56.5,
    doorY: 14.8,
    keeperX: 58.8,
    keeperY: 14.3,
    lotLabel: { en: 'East Lot #3', zh: '东街 3 号铺' },
  },
  // East Lower Row — intentionally open for community 1-PR shops & mini-games!
  {
    id: 'east-4',
    x: 45.5,
    y: 23.5,
    doorX: 45.5,
    doorY: 24.8,
    keeperX: 47.9,
    keeperY: 24.3,
    lotLabel: { en: 'Open Lot #1 · +1 PR', zh: '开放空铺 #1 · 提 PR 开店' },
  },
  {
    id: 'east-5',
    x: 54.5,
    y: 23.5,
    doorX: 54.5,
    doorY: 24.8,
    keeperX: 56.9,
    keeperY: 24.3,
    lotLabel: { en: 'Open Lot #2 · +1 PR', zh: '开放空铺 #2 · 提 PR 开店' },
  },
] as const

export const SLOT_BY_ID = new Map(MAIN_STREET_SLOTS.map((s) => [s.id, s]))

export type TownSpotSpec = {
  id: TownSpotId
  emoji: string
  title: LocalizedText
  kicker: LocalizedText
  desc: LocalizedText
  x: number
  y: number
  walkX: number
  walkY: number
  district: DistrictId
  radius: number
}

export const TOWN_SPOTS: Record<TownSpotId, TownSpotSpec> = {
  wishing_fountain: {
    id: 'wishing_fountain',
    emoji: '⛲',
    title: { en: 'Wishing Fountain', zh: '中心许愿喷泉' },
    kicker: { en: 'FOUNTAIN SQUARE', zh: '中心喷泉广场' },
    desc: {
      en: 'Toss a lucky pixel coin into the fountain and draw a quirky daily street fortune.',
      zh: '往喷泉里抛一枚幸运像素硬币，抽一句今日街区奇趣运势签。',
    },
    x: 32.0,
    y: 22.3,
    walkX: 32.0,
    walkY: 24.6,
    district: 'square',
    radius: 3.1,
  },
  harbor_pier: {
    id: 'harbor_pier',
    emoji: '🎣',
    title: { en: 'Harbor Fishing Pier', zh: '海湾垂钓栈桥' },
    kicker: { en: 'HARBOR BOARDWALK', zh: '海湾栈桥' },
    desc: {
      en: 'Cast a line into the sunlit bay! Catch pixel fish, sea glass, or tiny messages in bottles.',
      zh: '坐在阳光栈桥边甩一杆！能钓起像素小鱼、海玻璃，甚至装满奇思妙想的漂流瓶。',
    },
    x: 49.5,
    y: 35.0,
    walkX: 49.5,
    walkY: 34.4,
    district: 'harbor',
    radius: 2.8,
  },
  campfire: {
    id: 'campfire',
    emoji: '🔥',
    title: { en: 'Waterfront Campfire', zh: '海边营火堆' },
    kicker: { en: 'COZY CORNER', zh: '海风营火角' },
    desc: {
      en: 'Roast a golden pixel marshmallow, listen to the bay breeze, and toast with fellow strollers.',
      zh: '在海风里烤一颗焦香棉花糖，和路过的邻居碰杯聊两句。',
    },
    x: 12.5,
    y: 28.4,
    walkX: 12.5,
    walkY: 29.6,
    district: 'harbor',
    radius: 2.5,
  },
  bulletin_board: {
    id: 'bulletin_board',
    emoji: '📌',
    title: { en: 'Street Bulletin Board', zh: '街角灵感留言板' },
    kicker: { en: 'COMMUNITY NOTES', zh: '街区便签墙' },
    desc: {
      en: 'Pin a sticky note to the square — share a song, say hi, or invite someone to sculpt clay together.',
      zh: '在广场木板上贴一张便利贴——推首歌、打个招呼、或者喊人一起捏泥塑。',
    },
    x: 26.5,
    y: 26.8,
    walkX: 26.5,
    walkY: 28.1,
    district: 'square',
    radius: 2.4,
  },
  agent_pad: {
    id: 'agent_pad',
    emoji: '🤖',
    title: { en: 'AI Agent MCP Pad', zh: 'AI Agent 停机坪' },
    kicker: { en: 'NATIVE MCP 2025-03-26', zh: '原生 MCP 协议入口' },
    desc: {
      en: 'Drop Claude Code, Codex, Cursor, or any MCP agent directly onto PopTown Main Street.',
      zh: '一行命令让 Claude Code、Codex 或任意 MCP Agent 走上 PopTown 主街逛店互动。',
    },
    x: 37.5,
    y: 26.8,
    walkX: 37.5,
    walkY: 28.0,
    district: 'square',
    radius: 2.4,
  },
  picnic_glade: {
    id: 'picnic_glade',
    emoji: '🌸',
    title: { en: 'Sakura Picnic Glade', zh: '樱花野餐草坪' },
    kicker: { en: 'NORTH GARDEN', zh: '北侧樱花林' },
    desc: {
      en: 'Spread out under falling sakura petals and watch koi drift down the stone-bridge stream.',
      zh: '在飘落的樱花雨下发会儿呆，看锦鲤慢悠悠游过小石桥。',
    },
    x: 10.5,
    y: 4.0,
    walkX: 10.5,
    walkY: 4.6,
    district: 'sakura',
    radius: 2.5,
  },
  street_stage: {
    id: 'street_stage',
    emoji: '🎤',
    title: { en: 'Main Street Live Stage', zh: '主街露天舞台' },
    kicker: { en: 'OPEN MIC & POP-UPS', zh: '快闪路演舞台' },
    desc: {
      en: 'Step onto the stage to shout out an indie launch, play an air-guitar riff, or fire confetti!',
      zh: '走上露天小舞台喊一句新品安利、弹一段空气吉他，或者放一场像素烟花！',
    },
    x: 54.0,
    y: 7.2,
    walkX: 54.0,
    walkY: 8.3,
    district: 'stage',
    radius: 3.0,
  },
  signpost: {
    id: 'signpost',
    emoji: '🧭',
    title: { en: 'Street Signpost', zh: '主街指路牌' },
    kicker: { en: 'FAST TRAVEL', zh: '快速传送' },
    desc: {
      en: 'Hop straight to any workshop, shopfront, or harbor landmark in one click.',
      zh: '一键直达泡泡镇主街的任意工坊、小店与海湾地标。',
    },
    x: 27.0,
    y: 29.0,
    walkX: 27.0,
    walkY: 30.6,
    district: 'square',
    radius: 2.2,
  },
}

export type PlacedLandmark = {
  id: string
  texture: string
  x: number
  y: number
  scale?: number
  collidable?: boolean
  collider?: { x: number; y: number; w: number; h: number }
  groundFlat?: boolean
  spotId?: TownSpotId
  animated?: 'fountain' | 'campfire'
  nightGlow?: 'warm' | 'lime' | 'lilac' | 'cyan'
  label?: LocalizedText
}

export type ColliderBox = { x: number; y: number; w: number; h: number }

export type BuiltMainStreet = {
  cols: number
  rows: number
  ground: number[][]
  landmarks: PlacedLandmark[]
  colliders: ColliderBox[]
  patrolPoints: Array<{ x: number; y: number; district: DistrictId }>
}

function hashTile(x: number, y: number, seed = 42): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function detectDistrict(x: number, y: number): DistrictId {
  if (y >= 29.5) return 'harbor'
  if (y <= 8.5 && x >= 42) return 'stage'
  if (y <= 8.5) return 'sakura'
  if (x >= 25 && x <= 39 && y >= 15.5 && y <= 29.5) return 'square'
  return 'shops'
}

export function buildMainStreetWorld(): BuiltMainStreet {
  const ground: number[][] = []
  const colliders: ColliderBox[] = []

  for (let r = 0; r < MAP_ROWS; r += 1) {
    const row: number[] = []
    for (let c = 0; c < MAP_COLS; c += 1) {
      const h = hashTile(c, r, 101)
      let tile: number = h < 0.45 ? T.GRASS_0 : h < 0.72 ? T.GRASS_1 : h < 0.88 ? T.GRASS_2 : T.GRASS_3
      if (h > 0.94) tile = T.GRASS_FLOWER_A
      else if (h > 0.91) tile = T.GRASS_CLOVER_A

      // --- South Harbor Bay Water (rows 33..37) ---
      if (r >= 33) {
        if (r >= 36) tile = (c + r) % 2 === 0 ? T.DEEP_WATER_0 : T.DEEP_WATER_1
        else tile = T.WATER_0 + ((c + r) % 4)
      }

      // --- South Cedar Harbor Boardwalk (rows 30..32) ---
      if (r >= 30 && r <= 32) {
        tile = T.DECK_0 + ((c + r) % 4)
        if (r === 32 && !(c >= 48 && c <= 50)) {
          tile = T.RAILING_S
        }
      }

      // --- Harbor Fishing Pier jutting south (x=48..50, y=32..36) ---
      if (c >= 48 && c <= 50 && r >= 32 && r <= 35) {
        tile = c === 48 ? T.PIER_EDGE_W : c === 50 ? T.PIER_EDGE_E : T.DECK_1
      }
      if (c >= 48 && c <= 50 && r === 36) {
        tile = (c + r) % 2 === 0 ? T.PIER_PILING_0 : T.PIER_PILING_1
      }

      // --- Lighthouse Stone Jetty (x=53..56, y=33..35) ---
      if (c >= 53 && c <= 56 && r >= 33 && r <= 35) {
        tile = T.JETTY_STONE
      }

      // --- North Koi Stream (y=6..7 on west x=0..25 and east x=38..63) ---
      if ((r === 6 || r === 7) && (c <= 25 || c >= 38)) {
        if ((c >= 13 && c <= 16) || (c >= 45 && c <= 47)) {
          tile = T.BRIDGE_DECK
        } else if (r === 6 && (c === 7 || c === 21 || c === 56)) {
          tile = T.STREAM_KOI
        } else if (r === 7 && (c === 10 || c === 51)) {
          tile = T.STREAM_LILY_0
        } else {
          tile = T.STREAM_0 + ((c + r) % 4)
        }
      }

      // --- Central Sunlit Town Square (x=25..39, y=16..29) ---
      if (c >= 25 && c <= 39 && r >= 16 && r <= 29) {
        tile = T.PLAZA_0 + Math.floor(hashTile(c, r, 7) * 4)
      }

      // --- North–South Main Avenue (x=30..33, y=13..30) ---
      if (c >= 30 && c <= 33 && r >= 13 && r <= 30) {
        tile = r === 29 ? T.CROSSWALK_H : T.PLAZA_0 + ((c + r) % 4)
      }

      // --- Main Street Shop Promenades (warm sunlit terracotta brick pavers!) ---
      const onUpperProm = r >= 14 && r <= 16 && c >= 4 && c <= 60
      const onLowerProm = r >= 24 && r <= 26 && c >= 4 && c <= 60
      const onWestVert = (c === 13 || c === 14 || c === 24) && r >= 8 && r <= 29
      const onEastVert = (c === 40 || c === 49 || c === 50) && r >= 8 && r <= 29
      if (onUpperProm || onLowerProm || onWestVert || onEastVert) {
        if (!(c >= 25 && c <= 39 && r >= 16 && r <= 29)) {
          tile = h > 0.85 ? T.BRICK_SHEEN : T.BRICK_0 + ((c + r) % 4)
        }
      }

      // --- Sakura Glade stepping stones & petals (northwest y=1..5) ---
      if (r >= 1 && r <= 5 && c <= 25) {
        if (h > 0.72) tile = h > 0.86 ? T.GRASS_PETAL_A : T.GRASS_PETAL_B
        if ((c === 14 || c === 15) && r >= 4 && r <= 5) tile = T.STONE_PATH_0
      }

      // --- Stage forecourt pavers (northeast x=49..58, y=8..9) ---
      if (c >= 49 && c <= 58 && r >= 8 && r <= 9) {
        tile = T.CYAN_0 + ((c + r) % 4)
      }

      row.push(tile)
    }
    ground.push(row)
  }

  // --- Water & Stream Collision Boxes ---
  colliders.push({ x: 0, y: 32.6, w: 47.9, h: 5.4 })
  colliders.push({ x: 51.1, y: 32.6, w: 13.0, h: 5.4 })
  colliders.push({ x: 47.9, y: 35.8, w: 3.2, h: 2.2 })

  // Koi Stream west (bridges at x=13..16 & x=45..47 stay open!)
  colliders.push({ x: 0, y: 6.0, w: 12.8, h: 2.0 })
  colliders.push({ x: 17.1, y: 6.0, w: 8.9, h: 2.0 })
  colliders.push({ x: 38.0, y: 6.0, w: 6.9, h: 2.0 })
  colliders.push({ x: 48.1, y: 6.0, w: 15.9, h: 2.0 })

  // Outer perimeter bounds
  colliders.push({ x: 0, y: 0, w: MAP_COLS, h: 1.2 })
  colliders.push({ x: 0, y: 0, w: 1.5, h: MAP_ROWS })
  colliders.push({ x: MAP_COLS - 1.5, y: 0, w: 1.5, h: MAP_ROWS })

  const landmarks: PlacedLandmark[] = [
    { id: 'fountain-mosaic', texture: 'prop_fountain_mosaic', x: 32.0, y: 23.6, groundFlat: true },
    {
      id: 'wishing-fountain',
      texture: 'prop_monument_frames',
      x: 32.0,
      y: 22.8,
      animated: 'fountain',
      spotId: 'wishing_fountain',
      nightGlow: 'cyan',
      collider: { x: 30.5, y: 21.1, w: 3.0, h: 1.8 },
    },
    {
      id: 'town-hall',
      texture: 'building_town_hall',
      x: 32.0,
      y: 13.4,
      nightGlow: 'warm',
      collider: { x: 26.8, y: 8.6, w: 10.4, h: 4.5 },
    },
    { id: 'welcome-gate', texture: 'prop_welcome_gate', x: 32.0, y: 30.2, nightGlow: 'lime' },
    {
      id: 'street-stage',
      texture: 'building_stage',
      x: 54.0,
      y: 7.2,
      spotId: 'street_stage',
      nightGlow: 'lilac',
      collider: { x: 50.0, y: 2.8, w: 8.0, h: 3.8 },
    },
    {
      id: 'bulletin-board',
      texture: 'prop_billboard',
      x: 26.5,
      y: 27.1,
      spotId: 'bulletin_board',
      nightGlow: 'warm',
      collider: { x: 25.4, y: 26.0, w: 2.2, h: 1.1 },
    },
    {
      id: 'agent-pad',
      texture: 'prop_agent_dock',
      x: 37.5,
      y: 27.2,
      spotId: 'agent_pad',
      nightGlow: 'lime',
      groundFlat: true,
    },
    {
      id: 'signpost-main',
      texture: 'prop_signpost',
      x: 27.0,
      y: 29.2,
      spotId: 'signpost',
      collider: { x: 26.6, y: 28.5, w: 0.8, h: 0.7 },
    },
    { id: 'bridge-west', texture: 'prop_stone_bridge', x: 15.0, y: 8.2, groundFlat: true },
    { id: 'bridge-east', texture: 'prop_stone_bridge', x: 46.5, y: 8.2, groundFlat: true },
    { id: 'picnic-blanket', texture: 'prop_picnic_blanket', x: 10.5, y: 4.4, groundFlat: true, spotId: 'picnic_glade' },
    { id: 'sakura-arch-nw', texture: 'prop_sakura_arch', x: 15.0, y: 4.8, nightGlow: 'lilac' },
    {
      id: 'campfire-main',
      texture: 'prop_campfire_frames',
      x: 12.5,
      y: 28.6,
      animated: 'campfire',
      spotId: 'campfire',
      nightGlow: 'warm',
      collider: { x: 11.6, y: 27.6, w: 1.8, h: 1.1 },
    },
    { id: 'harbor-lighthouse', texture: 'prop_lighthouse', x: 54.6, y: 35.2, nightGlow: 'warm' },
    { id: 'harbor-boat-1', texture: 'prop_sailboat', x: 16.0, y: 35.8 },
    { id: 'harbor-boat-2', texture: 'prop_sailboat', x: 38.5, y: 36.2 },
    // Lamps, benches, tables, string lights & foliage
    { id: 'lamp-sq-nw', texture: 'prop_lamp', x: 25.8, y: 17.5, nightGlow: 'warm' },
    { id: 'lamp-sq-ne', texture: 'prop_lamp', x: 38.2, y: 17.5, nightGlow: 'warm' },
    { id: 'lamp-sq-sw', texture: 'prop_lamp', x: 25.8, y: 23.6, nightGlow: 'warm' },
    { id: 'lamp-sq-se', texture: 'prop_lamp', x: 38.2, y: 23.6, nightGlow: 'warm' },
    { id: 'lamp-w1', texture: 'prop_lantern_post', x: 4.2, y: 14.8, nightGlow: 'warm' },
    { id: 'lamp-w2', texture: 'prop_lantern_post', x: 4.2, y: 24.8, nightGlow: 'warm' },
    { id: 'lamp-e1', texture: 'prop_lantern_post', x: 60.2, y: 14.8, nightGlow: 'warm' },
    { id: 'lamp-e2', texture: 'prop_lantern_post', x: 60.2, y: 24.8, nightGlow: 'warm' },
    { id: 'bench-sq-w', texture: 'prop_bench', x: 27.6, y: 22.0 },
    { id: 'bench-sq-e', texture: 'prop_bench', x: 36.4, y: 22.0 },
    { id: 'bench-pier', texture: 'prop_bench', x: 45.5, y: 31.4 },
    { id: 'bench-fire-w', texture: 'prop_bench', x: 9.6, y: 28.8 },
    { id: 'bench-fire-e', texture: 'prop_bench', x: 15.4, y: 28.8 },
    { id: 'table-w-cafe', texture: 'prop_table', x: 5.2, y: 17.8 },
    { id: 'table-e-tea', texture: 'prop_table', x: 58.8, y: 17.8 },
    { id: 'string-w', texture: 'prop_string_lights_h', x: 14.5, y: 16.5, nightGlow: 'warm' },
    { id: 'string-e', texture: 'prop_string_lights_h', x: 49.5, y: 16.5, nightGlow: 'warm' },
    { id: 'flower-sq-1', texture: 'prop_flowerbed', x: 28.0, y: 17.6 },
    { id: 'flower-sq-2', texture: 'prop_flowerbed', x: 36.0, y: 17.6 },
    { id: 'sakura-1', texture: 'tree_sakura', x: 5.5, y: 4.5, collider: { x: 4.8, y: 3.6, w: 1.4, h: 1.0 } },
    { id: 'sakura-2', texture: 'tree_sakura', x: 20.2, y: 4.6, collider: { x: 19.5, y: 3.7, w: 1.4, h: 1.0 } },
    { id: 'sakura-3', texture: 'tree_sakura', x: 3.2, y: 11.5, collider: { x: 2.5, y: 10.6, w: 1.4, h: 1.0 } },
    { id: 'sakura-4', texture: 'tree_sakura', x: 60.8, y: 11.5, collider: { x: 60.1, y: 10.6, w: 1.4, h: 1.0 } },
    { id: 'oak-1', texture: 'tree_oak', x: 3.2, y: 21.5, collider: { x: 2.5, y: 20.6, w: 1.4, h: 1.0 } },
    { id: 'oak-2', texture: 'tree_oak', x: 60.8, y: 21.5, collider: { x: 60.1, y: 20.6, w: 1.4, h: 1.0 } },
    { id: 'oak-3', texture: 'tree_oak', x: 26.8, y: 5.0, collider: { x: 26.1, y: 4.1, w: 1.4, h: 1.0 } },
    { id: 'oak-4', texture: 'tree_oak', x: 37.4, y: 5.0, collider: { x: 36.7, y: 4.1, w: 1.4, h: 1.0 } },
    { id: 'palm-1', texture: 'prop_palm', x: 4.5, y: 30.8 },
    { id: 'palm-2', texture: 'prop_palm', x: 23.0, y: 30.8 },
    { id: 'palm-3', texture: 'prop_palm', x: 41.0, y: 30.8 },
    { id: 'palm-4', texture: 'prop_palm', x: 60.2, y: 30.8 },
    { id: 'bamboo-1', texture: 'prop_bamboo', x: 60.5, y: 6.2 },
    { id: 'bamboo-2', texture: 'prop_bamboo', x: 42.0, y: 4.4 },
  ]

  for (const slot of MAIN_STREET_SLOTS) {
    colliders.push({
      x: slot.x - 2.2,
      y: slot.y - 3.6,
      w: 4.4,
      h: 3.4,
    })
  }

  for (const lm of landmarks) {
    if (lm.collider) colliders.push(lm.collider)
  }

  // Gate pillar colliders (center x=30.2..33.8 completely open!)
  colliders.push({ x: 28.6, y: 29.2, w: 1.1, h: 1.0 })
  colliders.push({ x: 34.3, y: 29.2, w: 1.1, h: 1.0 })

  const patrolPoints: Array<{ x: number; y: number; district: DistrictId }> = [
    { x: 32.0, y: 26.4, district: 'square' },
    { x: 28.2, y: 24.8, district: 'square' },
    { x: 35.8, y: 24.8, district: 'square' },
    { x: 32.0, y: 15.8, district: 'square' },
    { x: 21.5, y: 15.4, district: 'shops' },
    { x: 14.5, y: 15.4, district: 'shops' },
    { x: 7.5, y: 15.4, district: 'shops' },
    { x: 9.5, y: 25.4, district: 'shops' },
    { x: 18.5, y: 25.4, district: 'shops' },
    { x: 42.5, y: 15.4, district: 'shops' },
    { x: 49.5, y: 15.4, district: 'shops' },
    { x: 56.5, y: 15.4, district: 'shops' },
    { x: 45.5, y: 25.4, district: 'shops' },
    { x: 54.5, y: 25.4, district: 'shops' },
    { x: 12.5, y: 29.6, district: 'harbor' },
    { x: 49.5, y: 33.8, district: 'harbor' },
    { x: 15.0, y: 4.8, district: 'sakura' },
    { x: 54.0, y: 8.6, district: 'stage' },
  ]

  return {
    cols: MAP_COLS,
    rows: MAP_ROWS,
    ground,
    landmarks,
    colliders,
    patrolPoints,
  }
}

export function isPointWalkable(x: number, y: number, colliders: readonly ColliderBox[], margin = 0.25): boolean {
  if (x < 1.6 || x > MAP_COLS - 1.6 || y < 1.3 || y > MAP_ROWS - 1.2) return false
  for (const box of colliders) {
    if (x >= box.x - margin && x <= box.x + box.w + margin && y >= box.y - margin && y <= box.y + box.h + margin) {
      return false
    }
  }
  return true
}
