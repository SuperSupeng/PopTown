import { profileAvatars } from './passport.mjs'
export type Lang = 'zh' | 'en'

export type LocalizedText = {
  en: string
  zh: string
}

export type Facing = 'down' | 'left' | 'right' | 'up'

export type TimeOfDay = 'day' | 'sunset' | 'night'

export type ActorKind = 'human' | 'twin' | 'shopkeeper' | 'agent'

export type StatusMood = 'strolling' | 'coffee_break' | 'vibing' | 'open_to_chat' | 'creating'

export type AvatarId =
  | 'hacker_lime'
  | 'founder_lilac'
  | 'builder_cyan'
  | 'designer_indigo'
  | 'maker_amber'
  | 'explorer_coral'
  | 'researcher_sage'
  | 'artist_rose'
  | 'nomad_teal'
  | 'investor_noir'
  | 'musician_gold'
  | 'robot_mint'
  | 'agent_holo'

export const PLAYABLE_AVATAR_IDS: readonly AvatarId[] = profileAvatars

export type DistrictId = 'square' | 'shops' | 'sakura' | 'harbor' | 'stage'

export type PocketSlot = 'hat' | 'handheld' | 'stamp'

export type PocketItem = {
  id: string
  slot: PocketSlot
  emoji: string
  name: LocalizedText
  description: LocalizedText
  rarity: 'common' | 'rare' | 'secret'
  sourceShopId?: string
  /** Procedural sprite key in /assets/poptown/ (for live Phaser avatar overlay on hats & handhelds) */
  spriteKey?: string
  accentHex: string
}

export type TownActor = {
  id: string
  name: string
  avatar: AvatarId
  kind: ActorKind
  headline: string
  mood: StatusMood
  isOnline: boolean
  x: number
  y: number
  facing: Facing
  district: DistrictId
  equippedHat?: string
  equippedHandheld?: string
  /** Optional 12x12 custom pixel bead pattern (144 hex strings or '') worn live on Main Street! */
  customBeadGrid?: string[]
  bubbleText?: string
  bubbleUntil?: number
  shopId?: string
  lastSeenAt: number
}

export type ShopCategory = 'cafe' | 'music' | 'photo' | 'gacha' | 'arcade' | 'tea' | 'craft' | 'indie' | 'brand'

export type ShopToyKind =
  | 'coffee_bar'
  | 'vinyl_deck'
  | 'polaroid_booth'
  | 'gacha_box'
  | 'arcade_catch'
  | 'tea_lantern'
  | 'perler_beads'
  | 'clay_studio'
  | 'showcase'

export type ShopFacadeTheme =
  | 'coffee'
  | 'vinyl'
  | 'photo'
  | 'gacha'
  | 'arcade'
  | 'tea'
  | 'beads'
  | 'clay'
  | 'lime'
  | 'coral'
  | 'cyan'
  | 'lilac'

export type ShopkeeperDialogueOption = {
  id: string
  label: LocalizedText
  reply: LocalizedText
  bubble?: LocalizedText
  grantItemId?: string
}

export type ShopPlugin = {
  /** Unique lowercase slug (e.g. 'sunbeam-coffee') */
  id: string
  /** WorldPack storefront lot ID (e.g. 'west-1' .. 'east-4') */
  slot: string
  name: LocalizedText
  tagline: LocalizedText
  story: LocalizedText
  category: ShopCategory
  toy: ShopToyKind
  facade: {
    theme: ShopFacadeTheme
    signText: string
    accentHex: string
    icon: string
  }
  shopkeeper: {
    id: string
    name: string
    role: LocalizedText
    avatar: AvatarId
    equippedHat?: string
    equippedHandheld?: string
    greeting: LocalizedText
    ambientBubbles: LocalizedText[]
    dialogueOptions: ShopkeeperDialogueOption[]
    /** Optional system prompt used if an external LLM ShopkeeperBrainProvider is attached */
    llmPersonaPrompt?: string
  }
  /** Pocket item IDs visitors can collect here */
  drops: string[]
  /** Optional external URL for indie apps, products, or brands */
  showcaseUrl?: string
  /** Optional real-world pop-up / offline redemption code */
  o2oPerk?: {
    label: LocalizedText
    code: string
    hint: LocalizedText
  }
  /** Optional creator credit for PR-contributed shops */
  author?: {
    name: string
    github?: string
  }
}

export type WishLantern = {
  id: string
  authorName: string
  authorAvatar: AvatarId
  text: string
  color: 'sakura' | 'amber' | 'lime' | 'cyan'
  createdAt: number
}

export type BulletinNote = {
  id: string
  authorId: string
  authorName: string
  tag: 'hello' | 'coffee' | 'music' | 'find' | 'shop'
  text: string
  createdAt: number
}

export type WorldChatMessage = {
  id: string
  actorId: string
  actorName: string
  actorKind: ActorKind
  text: string
  createdAt: number
}

export type EmoteBurst = {
  id: string
  actorId: string
  emoji: string
  x: number
  y: number
  createdAt: number
}

export type OvernightEvent = {
  id?: string
  cupId?: string
  timeLabel: string
  icon: string
  headline: LocalizedText
  detail: LocalizedText
  shopId?: string
  companionName?: string
  itemId?: string
}

export type OvernightGazette = {
  real?: boolean
  id: string
  issueNumber: number
  dateLabel: string
  residentName: string
  residentAvatar: AvatarId
  equippedHat?: string
  equippedHandheld?: string
  headline: LocalizedText
  moodSummary: LocalizedText
  events: OvernightEvent[]
  souvenirItemId?: string
  quoteOfTheNight: LocalizedText
}

export type TownSpotId =
  | 'wishing_fountain'
  | 'harbor_pier'
  | 'campfire'
  | 'bulletin_board'
  | 'agent_pad'
  | 'picnic_glade'
  | 'street_stage'
  | 'signpost'

export type BeadArtwork = {
  id: string
  title: string
  authorName: string
  /** 12x12 = 144 entries of hex color string or '' for empty peg */
  grid: string[]
  likes: number
  createdAt: number
}

export type ClaySticker = {
  id: string
  kind: 'eyes' | 'blush' | 'smile' | 'flower' | 'star' | 'crown'
  /** Normalized position relative to clay center (-1..1) */
  x: number
  y: number
}

export type LiveClayTable = {
  /** 24 radial distances around the clay center (0.45..1.45) */
  radii: number[]
  colorHex: string
  glazeFired: boolean
  stickers: ClaySticker[]
  collaborators: string[]
  updatedBy?: string
  updatedAt: number
}

export type ClaySculpture = {
  id: string
  title: string
  makers: string[]
  radii: number[]
  colorHex: string
  stickers: ClaySticker[]
  likes: number
  createdAt: number
}

export type TownStats = {
  onlineHumans: number
  strollingTwins: number
  connectedAgents: number
  openShops: number
  wishesHung: number
  craftsMade?: number
}

export type TownSnapshot = {
  townName: string
  packId: string
  layoutVersion: string
  serverTime: number
  actors: TownActor[]
  wishes: WishLantern[]
  notes: BulletinNote[]
  worldChat: WorldChatMessage[]
  beadGallery: BeadArtwork[]
  clayShelf: ClaySculpture[]
  liveClay: LiveClayTable
  stats: TownStats
}
