import Phaser from 'phaser'
import { MAIN_STREET_SHOPS, SHOP_BY_SLOT } from '../../../shops'
import { getPocketItem } from '../../core/pocket'
import type {
  DistrictId,
  EmoteBurst,
  Facing,
  Lang,
  ShopPlugin,
  TimeOfDay,
  TownActor,
  TownSpotId,
} from '../../../shared/street'
import {
  MAP_COLS,
  MAP_ROWS,
  MAIN_STREET_SLOTS,
  SPAWN_POINT,
  TILE,
  TOWN_SPOTS,
  buildMainStreetWorld,
  detectDistrict,
  isPointWalkable,
  type BuiltMainStreet,
} from '../../packs/main-street'

export type OverlayTag = {
  id: string
  kind: 'shop' | 'open_lot' | 'spot' | 'actor'
  name: string
  sub?: string
  bubble?: string
  icon?: string
  accentHex?: string
  isSelf?: boolean
  actorKind?: TownActor['kind']
  shopId?: string
  slotId?: string
  spotId?: TownSpotId
  actorId?: string
  x: number
  y: number
}

export type OverlayPos = {
  x: number
  y: number
}

export type NearbyPrompt =
  | { kind: 'shop'; shop: ShopPlugin }
  | { kind: 'open_lot'; slotId: string; labelEn: string; labelZh: string }
  | { kind: 'spot'; spotId: TownSpotId; emoji: string; labelEn: string; labelZh: string }
  | { kind: 'actor'; actor: TownActor }

export type SceneCallbacks = {
  spectator: boolean
  dpr: number
  getLang: () => Lang
  isModalOpen: () => boolean
  onSelectShop: (shopId: string) => void
  onSelectOpenLot: (slotId: string) => void
  onSelectSpot: (spotId: TownSpotId) => void
  onSelectActor: (actorId: string) => void
  onMoveMe: (x: number, y: number, facing: Facing, district: DistrictId) => void
  onDistrictChange: (district: DistrictId) => void
  onNearbyChange: (nearby: NearbyPrompt | null) => void
  onOverlayPositions: (positions: Map<string, OverlayPos>) => void
  onOverlayMeta: (tags: OverlayTag[]) => void
}

type AvatarVisual = {
  actor: TownActor
  sprite: Phaser.GameObjects.Sprite
  hatSprite?: Phaser.GameObjects.Image
  hatKey?: string
  handheldSprite?: Phaser.GameObjects.Image
  handheldKey?: string
  x: number
  y: number
  targetX: number
  targetY: number
  facing: Facing
  isMoving: boolean
  bobPhase: number
  patrolIdx: number
  pauseUntil: number
}

type FloatingEmote = {
  text: Phaser.GameObjects.Text
  baseX: number
  baseY: number
  age: number
  duration: number
}

type CoinFx = {
  gfx: Phaser.GameObjects.Graphics
  sx: number
  sy: number
  ex: number
  ey: number
  age: number
}

const AVATAR_KEYS = [
  'avatar_hacker_lime',
  'avatar_founder_lilac',
  'avatar_builder_cyan',
  'avatar_designer_indigo',
  'avatar_maker_amber',
  'avatar_explorer_coral',
  'avatar_researcher_sage',
  'avatar_artist_rose',
  'avatar_nomad_teal',
  'avatar_investor_noir',
  'avatar_musician_gold',
  'avatar_robot_mint',
  'avatar_agent_holo',
] as const

const STATIC_IMAGES = [
  'building_town_hall',
  'building_sakura_pavilion',
  'building_stage',
  'shop_coffee',
  'shop_vinyl',
  'shop_photo',
  'shop_gacha',
  'shop_arcade',
  'shop_tea',
  'shop_beads',
  'shop_clay',
  'shop_lime',
  'shop_coral',
  'shop_cyan',
  'shop_lilac',
  'shop_open_lot',
  'prop_welcome_gate',
  'prop_fountain_mosaic',
  'prop_billboard',
  'prop_agent_dock',
  'prop_signpost',
  'prop_stone_bridge',
  'prop_picnic_blanket',
  'prop_sakura_arch',
  'prop_lighthouse',
  'prop_sailboat',
  'prop_lamp',
  'prop_lantern_post',
  'prop_bench',
  'prop_table',
  'prop_string_lights_h',
  'prop_flowerbed',
  'prop_palm',
  'prop_bamboo',
  'tree_sakura',
  'tree_oak',
  'fx_glow_warm',
  'fx_glow_lime',
  'fx_glow_lilac',
  'fx_glow_cyan',
  'hat_tv_helmet',
  'hat_cat_ears',
  'hat_pixel_shades',
  'hat_frog_cap',
  'hat_arcade_crown',
  'hat_sakura_pin',
  'hat_headphones',
  'item_coffee_cup',
  'item_matcha_cup',
  'item_vinyl_disc',
  'item_pixel_camera',
  'item_sparkler',
  'item_rubber_duck',
  'item_bead_charm',
  'item_clay_friend',
] as const

export class PopTownScene extends Phaser.Scene {
  private readonly cb: SceneCallbacks
  private world!: BuiltMainStreet
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys
  private wasd?: Record<'w' | 'a' | 's' | 'd' | 'e', Phaser.Input.Keyboard.Key>

  private actorsMap = new Map<string, AvatarVisual>()
  private pendingActors: TownActor[] = []
  private meId = ''
  private sceneReady = false

  private myX: number = SPAWN_POINT.x
  private myY: number = SPAWN_POINT.y
  private myFacing: Facing = 'up'
  private myDistrict: DistrictId = 'harbor'
  private walkGoal: { x: number; y: number; onArrive?: () => void } | null = null
  private goalRing?: Phaser.GameObjects.Arc
  private lastEmitMoveAt = 0

  private timeOfDay: TimeOfDay = 'day'
  private tintOverlay?: Phaser.GameObjects.Rectangle
  private nightGlows: Phaser.GameObjects.Image[] = []
  private butterflies: Array<{ s: Phaser.GameObjects.Sprite; hx: number; hy: number; phase: number; sp: number }> = []
  private fireflies: Array<{ s: Phaser.GameObjects.Sprite; hx: number; hy: number; phase: number; sp: number }> = []
  private petals: Array<{ s: Phaser.GameObjects.Sprite; vx: number; vy: number }> = []
  private emotes: FloatingEmote[] = []
  private coins: CoinFx[] = []
  private waterOverlay?: Phaser.GameObjects.Graphics

  private lastMetaHash = ''
  private lastNearbyKey = ''
  private directorTimer = 0
  private directorSpotIdx = 0
  private keyboardPaused = false

  constructor(cb: SceneCallbacks) {
    super('PopTownScene')
    this.cb = cb
  }

  preload() {
    this.load.image('poptown_tiles', '/assets/poptown/poptown_tiles.png')
    for (const key of STATIC_IMAGES) {
      this.load.image(key, `/assets/poptown/${key}.png`)
    }
    this.load.spritesheet('prop_monument_frames', '/assets/poptown/prop_monument_frames.png', {
      frameWidth: 128,
      frameHeight: 128,
    })
    this.load.spritesheet('prop_campfire_frames', '/assets/poptown/prop_campfire_frames.png', {
      frameWidth: 64,
      frameHeight: 64,
    })
    this.load.spritesheet('fx_particles', '/assets/poptown/fx_particles.png', {
      frameWidth: 16,
      frameHeight: 16,
    })
    for (const key of AVATAR_KEYS) {
      this.load.spritesheet(key, `/assets/poptown/${key}.png`, {
        frameWidth: 32,
        frameHeight: 48,
      })
    }
  }

  create() {
    this.world = buildMainStreetWorld()
    const worldW = MAP_COLS * TILE
    const worldH = MAP_ROWS * TILE

    // Render crisp tilemap ground
    const map = this.make.tilemap({ data: this.world.ground, tileWidth: TILE, tileHeight: TILE })
    const tileset = map.addTilesetImage('poptown_tiles', 'poptown_tiles', TILE, TILE, 0, 0)
    if (tileset) {
      const layer = map.createLayer(0, tileset, 0, 0)
      layer?.setDepth(0)
    }

    // Create avatar walk animations
    for (const key of AVATAR_KEYS) {
      const dirs: Facing[] = ['down', 'left', 'right', 'up']
      dirs.forEach((dir, row) => {
        const animKey = `${key}_${dir}`
        if (!this.anims.exists(animKey)) {
          this.anims.create({
            key: animKey,
            frames: this.anims.generateFrameNumbers(key, { start: row * 4, end: row * 4 + 3 }),
            frameRate: 8,
            repeat: -1,
          })
        }
      })
    }

    // Animated fountain & campfire loops
    if (!this.anims.exists('fountain_loop')) {
      this.anims.create({
        key: 'fountain_loop',
        frames: this.anims.generateFrameNumbers('prop_monument_frames', { start: 0, end: 3 }),
        frameRate: 5,
        repeat: -1,
      })
    }
    if (!this.anims.exists('campfire_loop')) {
      this.anims.create({
        key: 'campfire_loop',
        frames: this.anims.generateFrameNumbers('prop_campfire_frames', { start: 0, end: 3 }),
        frameRate: 6,
        repeat: -1,
      })
    }

    // Shimmering water glints layer
    this.waterOverlay = this.add.graphics().setDepth(2)

    // Place all Main Street landmarks & props
    for (const lm of this.world.landmarks) {
      const px = lm.x * TILE
      const py = lm.y * TILE
      let obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite
      if (lm.animated === 'fountain') {
        obj = this.add.sprite(px, py, 'prop_monument_frames').play('fountain_loop')
      } else if (lm.animated === 'campfire') {
        obj = this.add.sprite(px, py, 'prop_campfire_frames').play('campfire_loop')
      } else {
        obj = this.add.image(px, py, lm.texture)
      }
      obj.setOrigin(0.5, 1)
      if (lm.scale) obj.setScale(lm.scale)
      obj.setDepth(lm.groundFlat ? 3 : Math.round(py))

      if (lm.spotId) {
        obj.setInteractive({ useHandCursor: !this.cb.spectator })
        obj.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
          if (this.cb.spectator || this.cb.isModalOpen()) return
          ptr.event.stopPropagation()
          const sp = TOWN_SPOTS[lm.spotId!]
          this.walkToPoint(sp.walkX, sp.walkY, () => this.cb.onSelectSpot(sp.id))
        })
      }

      if (lm.nightGlow) {
        const glowKey = `fx_glow_${lm.nightGlow}`
        const glow = this.add
          .image(px, py - 24, glowKey)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(4500)
          .setAlpha(0)
          .setScale(1.7)
        this.nightGlows.push(glow)
      }
    }

    // Render each registered shop or a vacant lot at its map position.
    for (const slot of MAIN_STREET_SLOTS) {
      const shop = SHOP_BY_SLOT.get(slot.id)
      const px = slot.x * TILE
      const py = slot.y * TILE
      const texture = shop ? `shop_${shop.facade.theme}` : 'shop_open_lot'
      const sprite = this.add.image(px, py, texture).setOrigin(0.5, 1).setDepth(Math.round(py))
      sprite.setInteractive({ useHandCursor: !this.cb.spectator })
      sprite.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
        if (this.cb.spectator || this.cb.isModalOpen()) return
        ptr.event.stopPropagation()
        if (shop) {
          this.walkToPoint(slot.doorX, slot.doorY, () => this.cb.onSelectShop(shop.id))
        } else {
          this.walkToPoint(slot.doorX, slot.doorY, () => this.cb.onSelectOpenLot(slot.id))
        }
      })

      // Cozy evening storefront window glow
      const glow = this.add
        .image(px, py - 42, shop ? 'fx_glow_warm' : 'fx_glow_lime')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(4500)
        .setAlpha(0)
        .setScale(1.85)
      this.nightGlows.push(glow)
    }

    // Ambient butterflies (day), fireflies (night), and drifting sakura petals
    const flowerSpots = [
      [10, 4.5],
      [16, 5.2],
      [25, 18.5],
      [31, 18.5],
      [8, 17.5],
      [48, 17.5],
      [12, 28.5],
      [45, 29.0],
    ]
    for (const [fx, fy] of flowerSpots) {
      const bf = this.add
        .sprite(fx * TILE, fy * TILE, 'fx_particles', 4)
        .setDepth(4200)
        .setScale(1.2)
      this.butterflies.push({
        s: bf,
        hx: fx * TILE,
        hy: fy * TILE,
        phase: Math.random() * Math.PI * 2,
        sp: 0.9 + Math.random() * 0.7,
      })

      const ff = this.add
        .sprite(fx * TILE, fy * TILE, 'fx_particles', 5)
        .setDepth(4600)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0)
      this.fireflies.push({
        s: ff,
        hx: fx * TILE,
        hy: fy * TILE,
        phase: Math.random() * Math.PI * 2,
        sp: 0.7 + Math.random() * 0.6,
      })
    }

    for (let i = 0; i < 16; i += 1) {
      const p = this.add
        .sprite(Math.random() * worldW, Math.random() * (worldH - 200), 'fx_particles', 0)
        .setDepth(4300)
        .setAlpha(0.75)
      this.petals.push({ s: p, vx: 12 + Math.random() * 14, vy: 10 + Math.random() * 12 })
    }

    // Walk target ring indicator
    this.goalRing = this.add
      .circle(0, 0, 10, 0xdfff2f, 0.25)
      .setStrokeStyle(2, 0xdfff2f, 0.95)
      .setDepth(5)
      .setVisible(false)

    // Atmosphere tint overlay (screen-space)
    this.tintOverlay = this.add
      .rectangle(worldW / 2, worldH / 2, worldW * 2, worldH * 2, 0x1a1e48, 0)
      .setDepth(4400)

    // Camera setup with crisp HiDPI integer zoom
    const cam = this.cameras.main
    cam.setBounds(0, 0, worldW, worldH)
    this.applyCameraZoom()
    cam.centerOn(SPAWN_POINT.x * TILE, (SPAWN_POINT.y - 4) * TILE)

    // Keyboard controls
    if (!this.cb.spectator && this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys()
      this.wasd = {
        w: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        a: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        s: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        d: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        e: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
      }
    }

    // Click ground to walk
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]) => {
      if (this.cb.spectator || this.cb.isModalOpen() || currentlyOver.length > 0) return
      const tx = ptr.worldX / TILE
      const ty = ptr.worldY / TILE
      if (isPointWalkable(tx, ty, this.world.colliders, 0.15)) {
        this.walkToPoint(tx, ty)
      }
    })

    this.scale.on('resize', () => this.applyCameraZoom())

    this.sceneReady = true
    this.applyAtmosphere()
    if (this.pendingActors.length > 0) {
      this.syncActors(this.pendingActors, this.meId)
    }
  }

  private applyCameraZoom() {
    const cam = this.cameras.main
    if (!cam) return
    const cssW = this.scale.width / this.cb.dpr
    if (this.cb.spectator) {
      const fitX = this.scale.width / (MAP_COLS * TILE)
      const fitY = this.scale.height / (MAP_ROWS * TILE)
      cam.setZoom(Math.max(0.8, Math.min(fitX, fitY) * 1.04))
    } else {
      const baseZoom = cssW < 760 ? 1.5 : 2
      cam.setZoom(Math.max(1, Math.round(baseZoom * this.cb.dpr)))
    }
  }

  setKeyboardPaused(paused: boolean) {
    this.keyboardPaused = paused
    if (this.input?.keyboard) {
      this.input.keyboard.enabled = !paused
    }
  }

  setTimeOfDay(mode: TimeOfDay) {
    this.timeOfDay = mode
    if (this.sceneReady) this.applyAtmosphere()
  }

  private applyAtmosphere() {
    if (!this.tintOverlay) return
    if (this.timeOfDay === 'day') {
      this.tintOverlay.setFillStyle(0x000000, 0)
    } else if (this.timeOfDay === 'sunset') {
      this.tintOverlay.setFillStyle(0xff7744, 0.17)
    } else {
      this.tintOverlay.setFillStyle(0x161a42, 0.42)
    }
    const glowAlpha = this.timeOfDay === 'night' ? 0.62 : this.timeOfDay === 'sunset' ? 0.28 : 0
    for (const g of this.nightGlows) g.setAlpha(glowAlpha)
    for (const b of this.butterflies) b.s.setVisible(this.timeOfDay !== 'night')
    for (const f of this.fireflies) f.s.setVisible(this.timeOfDay !== 'day')
  }

  syncActors(actors: TownActor[], meId: string) {
    this.pendingActors = actors
    this.meId = meId
    if (!this.sceneReady) return

    const activeIds = new Set<string>()
    for (const actor of actors) {
      activeIds.add(actor.id)
      const existing = this.actorsMap.get(actor.id)
      const texKey = AVATAR_KEYS.includes(`avatar_${actor.avatar}` as (typeof AVATAR_KEYS)[number])
        ? `avatar_${actor.avatar}`
        : 'avatar_hacker_lime'

      if (!existing) {
        const startX = actor.id === meId ? this.myX : actor.x
        const startY = actor.id === meId ? this.myY : actor.y
        const sprite = this.add.sprite(startX * TILE, startY * TILE, texKey, 0).setOrigin(0.5, 0.92)
        sprite.setInteractive({ useHandCursor: !this.cb.spectator })
        sprite.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
          if (this.cb.spectator || this.cb.isModalOpen()) return
          ptr.event.stopPropagation()
          if (actor.shopId) {
            this.cb.onSelectShop(actor.shopId)
          } else {
            this.cb.onSelectActor(actor.id)
          }
        })

        const vis: AvatarVisual = {
          actor,
          sprite,
          x: startX,
          y: startY,
          targetX: startX,
          targetY: startY,
          facing: actor.facing,
          isMoving: false,
          bobPhase: Math.random() * Math.PI * 2,
          patrolIdx: Math.floor(Math.random() * this.world.patrolPoints.length),
          pauseUntil: this.time.now + 1200 + Math.random() * 2500,
        }
        this.syncWearables(vis, actor)
        this.actorsMap.set(actor.id, vis)
      } else {
        existing.actor = actor
        if (existing.sprite.texture.key !== texKey) {
          existing.sprite.setTexture(texKey, 0)
        }
        if (actor.id !== meId && actor.kind !== 'twin') {
          existing.targetX = actor.x
          existing.targetY = actor.y
          existing.facing = actor.facing
        }
        this.syncWearables(existing, actor)
      }
    }

    for (const [id, vis] of this.actorsMap) {
      if (!activeIds.has(id)) {
        vis.sprite.destroy()
        vis.hatSprite?.destroy()
        vis.handheldSprite?.destroy()
        this.actorsMap.delete(id)
      }
    }
  }

  private syncWearables(vis: AvatarVisual, actor: TownActor) {
    const hatItem = getPocketItem(actor.equippedHat)
    const nextHatKey = hatItem?.spriteKey
    if (nextHatKey !== vis.hatKey) {
      vis.hatSprite?.destroy()
      vis.hatSprite = undefined
      vis.hatKey = nextHatKey
      if (nextHatKey && this.textures.exists(nextHatKey)) {
        vis.hatSprite = this.add.image(vis.sprite.x, vis.sprite.y - 36, nextHatKey).setOrigin(0.5, 0.5)
      }
    }

    const handItem = getPocketItem(actor.equippedHandheld)
    let nextHandKey = handItem?.spriteKey
    // If player carries their handmade Perler Bead charm, dynamically build a live 32x32 pixel sprite from their 12x12 bead art!
    if (actor.equippedHandheld === 'bead_charm' && Array.isArray(actor.customBeadGrid) && actor.customBeadGrid.length === 144) {
      const hash = actor.customBeadGrid.join(',').slice(0, 240)
      let h = 0
      for (let i = 0; i < hash.length; i += 1) h = (h * 31 + hash.charCodeAt(i)) | 0
      const dynKey = `dyn_bead_${actor.id}_${Math.abs(h).toString(36)}`
      if (!this.textures.exists(dynKey)) {
        const cvs = this.textures.createCanvas(dynKey, 32, 32)
        if (cvs) {
          const ctx = cvs.getContext()
          ctx.clearRect(0, 0, 32, 32)
          // Silver keyring loop
          ctx.strokeStyle = '#251A13'
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(16, 4, 2.5, 0, Math.PI * 2)
          ctx.stroke()
          // Draw 12x12 beads at 2px per bead centered inside 32x32
          for (let r = 0; r < 12; r += 1) {
            for (let c = 0; c < 12; c += 1) {
              const col = actor.customBeadGrid[r * 12 + c]
              if (col) {
                ctx.fillStyle = '#251A13'
                ctx.fillRect(3 + c * 2, 7 + r * 2, 4, 4)
              }
            }
          }
          for (let r = 0; r < 12; r += 1) {
            for (let c = 0; c < 12; c += 1) {
              const col = actor.customBeadGrid[r * 12 + c]
              if (col) {
                ctx.fillStyle = col
                ctx.fillRect(4 + c * 2, 8 + r * 2, 2, 2)
              }
            }
          }
          cvs.refresh()
        }
      }
      nextHandKey = dynKey
    }

    if (nextHandKey !== vis.handheldKey) {
      vis.handheldSprite?.destroy()
      vis.handheldSprite = undefined
      vis.handheldKey = nextHandKey
      if (nextHandKey && this.textures.exists(nextHandKey)) {
        vis.handheldSprite = this.add
          .image(vis.sprite.x + 12, vis.sprite.y - 16, nextHandKey)
          .setOrigin(0.5, 0.5)
          .setScale(0.8)
      }
    }
  }

  private positionWearables(vis: AvatarVisual, timeSec: number) {
    const px = vis.sprite.x
    const py = vis.sprite.y
    const baseDepth = Math.round(py)
    vis.sprite.setDepth(baseDepth)
    const walkBob = vis.isMoving ? Math.sin(timeSec * 14 + vis.bobPhase) * 1.4 : Math.sin(timeSec * 2.4 + vis.bobPhase) * 0.5

    if (vis.hatSprite) {
      const yOffset =
        vis.hatKey === 'hat_pixel_shades' ? -29 : vis.hatKey === 'hat_tv_helmet' ? -35 : -41
      vis.hatSprite.setPosition(px, py + yOffset + walkBob)
      vis.hatSprite.setDepth(baseDepth + 2)
      vis.hatSprite.setVisible(vis.facing !== 'up' || vis.hatKey !== 'hat_pixel_shades')
    }

    if (vis.handheldSprite) {
      const sideX = vis.facing === 'left' ? -13 : vis.facing === 'right' ? 13 : 12
      const sway = vis.isMoving ? Math.sin(timeSec * 12 + vis.bobPhase) * 2 : Math.sin(timeSec * 3 + vis.bobPhase) * 0.8
      vis.handheldSprite.setPosition(px + sideX, py - 15 + sway)
      vis.handheldSprite.setDepth(vis.facing === 'up' ? baseDepth - 1 : baseDepth + 3)
    }
  }

  teleportToPoint(tx: number, ty: number) {
    this.myX = tx
    this.myY = ty
    this.walkGoal = null
    this.goalRing?.setVisible(false)
    const me = this.actorsMap.get(this.meId)
    if (me) {
      me.x = tx
      me.y = ty
      me.sprite.setPosition(tx * TILE, ty * TILE)
    }
    this.cameras.main.centerOn(tx * TILE, ty * TILE)
    const dist = detectDistrict(tx, ty)
    if (dist !== this.myDistrict) {
      this.myDistrict = dist
      this.cb.onDistrictChange(dist)
    }
    this.cb.onMoveMe(tx, ty, this.myFacing, dist)
  }

  walkToPoint(tx: number, ty: number, onArrive?: () => void) {
    this.walkGoal = { x: tx, y: ty, onArrive }
    if (this.goalRing) {
      this.goalRing.setPosition(tx * TILE, ty * TILE).setVisible(true)
    }
  }

  applyRemoteMove(id: string, x: number, y: number, facing: Facing) {
    if (id === this.meId) return
    const vis = this.actorsMap.get(id)
    if (!vis) return
    vis.targetX = x
    vis.targetY = y
    vis.facing = facing
  }

  applyRemoteBubble(id: string, text: string, until: number) {
    const vis = this.actorsMap.get(id)
    if (!vis) return
    vis.actor = { ...vis.actor, bubbleText: text, bubbleUntil: until }
  }

  spawnEmoteBurst(emote: EmoteBurst) {
    if (!this.sceneReady) return
    const vis = this.actorsMap.get(emote.actorId)
    const px = vis ? vis.sprite.x : emote.x * TILE
    const py = vis ? vis.sprite.y - 46 : emote.y * TILE - 32
    const txt = this.add
      .text(px, py, emote.emoji, { fontSize: '20px' })
      .setOrigin(0.5, 0.5)
      .setDepth(5200)
    this.emotes.push({ text: txt, baseX: px, baseY: py, age: 0, duration: 1.5 })
  }

  tossFountainCoin() {
    if (!this.sceneReady) return
    const me = this.actorsMap.get(this.meId)
    const sx = me ? me.sprite.x : SPAWN_POINT.x * TILE
    const sy = me ? me.sprite.y - 24 : SPAWN_POINT.y * TILE
    const ex = TOWN_SPOTS.wishing_fountain.x * TILE
    const ey = TOWN_SPOTS.wishing_fountain.y * TILE - 18
    const gfx = this.add.graphics().setDepth(5100)
    this.coins.push({ gfx, sx, sy, ex, ey, age: 0 })
  }

  update(time: number, delta: number) {
    if (!this.sceneReady) return
    const dt = Math.min(0.05, delta / 1000)
    const timeSec = time / 1000

    this.updateLocalPlayer(dt, time)
    this.updateOtherActors(dt, time, timeSec)
    this.updateAmbientFx(dt, timeSec)
    this.updateCamera(dt)
    this.emitOverlays(time)
  }

  private updateLocalPlayer(dt: number, nowMs: number) {
    if (this.cb.spectator) return

    let vx = 0
    let vy = 0
    const blocked = this.keyboardPaused || this.cb.isModalOpen()
    if (!blocked && this.cursors && this.wasd) {
      if (this.cursors.left.isDown || this.wasd.a.isDown) vx -= 1
      if (this.cursors.right.isDown || this.wasd.d.isDown) vx += 1
      if (this.cursors.up.isDown || this.wasd.w.isDown) vy -= 1
      if (this.cursors.down.isDown || this.wasd.s.isDown) vy += 1

      if (Phaser.Input.Keyboard.JustDown(this.wasd.e)) {
        this.triggerNearbyInteraction()
      }
    }

    if (vx !== 0 || vy !== 0) {
      this.walkGoal = null
      this.goalRing?.setVisible(false)
      const len = Math.hypot(vx, vy)
      vx /= len
      vy /= len
    } else if (this.walkGoal) {
      const dx = this.walkGoal.x - this.myX
      const dy = this.walkGoal.y - this.myY
      const dist = Math.hypot(dx, dy)
      if (dist < 0.35) {
        const done = this.walkGoal.onArrive
        this.walkGoal = null
        this.goalRing?.setVisible(false)
        done?.()
      } else {
        vx = dx / dist
        vy = dy / dist
      }
    }

    const speed = 5.6
    let moved = false
    if (vx !== 0 || vy !== 0) {
      const nextX = this.myX + vx * speed * dt
      const nextY = this.myY + vy * speed * dt
      if (isPointWalkable(nextX, this.myY, this.world.colliders)) {
        this.myX = nextX
        moved = true
      }
      if (isPointWalkable(this.myX, nextY, this.world.colliders)) {
        this.myY = nextY
        moved = true
      }
      if (Math.abs(vx) > Math.abs(vy)) {
        this.myFacing = vx < 0 ? 'left' : 'right'
      } else {
        this.myFacing = vy < 0 ? 'up' : 'down'
      }
      if (!moved && this.walkGoal) {
        // Unstick auto-walk if obstructed
        const done = this.walkGoal.onArrive
        this.walkGoal = null
        this.goalRing?.setVisible(false)
        done?.()
      }
    }

    const me = this.actorsMap.get(this.meId)
    if (me) {
      me.x = this.myX
      me.y = this.myY
      me.facing = this.myFacing
      me.isMoving = moved
      me.sprite.setPosition(this.myX * TILE, this.myY * TILE)
      const animKey = `${me.sprite.texture.key}_${this.myFacing}`
      if (moved) {
        if (me.sprite.anims.currentAnim?.key !== animKey || !me.sprite.anims.isPlaying) {
          me.sprite.play(animKey, true)
        }
      } else {
        me.sprite.anims.stop()
        const dirRow = ['down', 'left', 'right', 'up'].indexOf(this.myFacing)
        me.sprite.setFrame(Math.max(0, dirRow) * 4)
      }
      this.positionWearables(me, nowMs / 1000)
    }

    if (moved && nowMs - this.lastEmitMoveAt > 110) {
      this.lastEmitMoveAt = nowMs
      const dist = detectDistrict(this.myX, this.myY)
      if (dist !== this.myDistrict) {
        this.myDistrict = dist
        this.cb.onDistrictChange(dist)
      }
      this.cb.onMoveMe(Number(this.myX.toFixed(2)), Number(this.myY.toFixed(2)), this.myFacing, dist)
    }

    this.checkNearbyInteractable()
  }

  private updateOtherActors(dt: number, nowMs: number, timeSec: number) {
    for (const [id, vis] of this.actorsMap) {
      if (id === this.meId && !this.cb.spectator) continue

      // Offline AI Twins autonomously stroll along Main Street patrol waypoints!
      if (vis.actor.kind === 'twin') {
        const dx = vis.targetX - vis.x
        const dy = vis.targetY - vis.y
        const dist = Math.hypot(dx, dy)
        if (dist < 0.25) {
          vis.isMoving = false
          if (nowMs > vis.pauseUntil) {
            vis.patrolIdx = (vis.patrolIdx + 1 + Math.floor(Math.random() * 3)) % this.world.patrolPoints.length
            const pt = this.world.patrolPoints[vis.patrolIdx]
            vis.targetX = pt.x + (Math.random() - 0.5) * 1.4
            vis.targetY = pt.y + (Math.random() - 0.5) * 0.9
            vis.pauseUntil = nowMs + 2800 + Math.random() * 4500
          }
        } else {
          const step = 1.9 * dt
          const nx = vis.x + (dx / dist) * Math.min(step, dist)
          const ny = vis.y + (dy / dist) * Math.min(step, dist)
          if (isPointWalkable(nx, ny, this.world.colliders, 0.1)) {
            vis.x = nx
            vis.y = ny
            vis.isMoving = true
            vis.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'
          } else {
            vis.pauseUntil = nowMs + 800
            vis.targetX = vis.x
            vis.targetY = vis.y
            vis.isMoving = false
          }
        }
      } else {
        // Smooth interpolation for live remote players, MCP agents, and shopkeepers
        const dx = vis.targetX - vis.x
        const dy = vis.targetY - vis.y
        const dist = Math.hypot(dx, dy)
        if (dist > 0.05) {
          const lerp = Math.min(1, dt * 8)
          vis.x += dx * lerp
          vis.y += dy * lerp
          vis.isMoving = dist > 0.12
        } else {
          vis.isMoving = false
        }
      }

      vis.sprite.setPosition(vis.x * TILE, vis.y * TILE)
      const animKey = `${vis.sprite.texture.key}_${vis.facing}`
      if (vis.isMoving) {
        if (vis.sprite.anims.currentAnim?.key !== animKey || !vis.sprite.anims.isPlaying) {
          vis.sprite.play(animKey, true)
        }
      } else {
        vis.sprite.anims.stop()
        const dirRow = ['down', 'left', 'right', 'up'].indexOf(vis.facing)
        vis.sprite.setFrame(Math.max(0, dirRow) * 4)
      }
      this.positionWearables(vis, timeSec)
    }
  }

  private updateAmbientFx(dt: number, timeSec: number) {
    const worldW = MAP_COLS * TILE
    const worldH = MAP_ROWS * TILE

    // Butterflies & Fireflies
    for (const b of this.butterflies) {
      if (b.s.visible) {
        b.s.setPosition(b.hx + Math.cos(timeSec * b.sp + b.phase) * 28, b.hy + Math.sin(timeSec * b.sp * 1.4 + b.phase) * 18)
      }
    }
    for (const f of this.fireflies) {
      if (f.s.visible) {
        f.s.setPosition(f.hx + Math.sin(timeSec * f.sp + f.phase) * 34, f.hy + Math.cos(timeSec * f.sp * 1.2 + f.phase) * 22)
        f.s.setAlpha(0.35 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * 3.1 + f.phase)))
      }
    }

    // Drifting sakura petals
    for (const p of this.petals) {
      p.s.x += (p.vx + Math.sin(timeSec * 1.8 + p.s.y * 0.02) * 10) * dt
      p.s.y += p.vy * dt
      if (p.s.x > worldW) p.s.x = -12
      if (p.s.y > worldH - 180) {
        p.s.y = -12
        p.s.x = Math.random() * worldW
      }
    }

    // Water shimmer glints
    if (this.waterOverlay) {
      this.waterOverlay.clear()
      const glintColor = this.timeOfDay === 'night' ? 0x7ce0ff : 0xfffdf6
      this.waterOverlay.fillStyle(glintColor, this.timeOfDay === 'night' ? 0.35 : 0.55)
      for (let i = 0; i < 18; i += 1) {
        const gx = ((i * 97 + Math.sin(timeSec * 0.8 + i) * 16) % (worldW - 60)) + 30
        const gy = 33.4 * TILE + (i % 4) * 28
        const w = 6 + Math.sin(timeSec * 3 + i * 1.7) * 4
        if (w > 4) this.waterOverlay.fillRect(Math.round(gx), Math.round(gy), Math.round(w), 2)
      }
    }

    // Floating emotes
    for (let i = this.emotes.length - 1; i >= 0; i -= 1) {
      const e = this.emotes[i]
      e.age += dt
      const t = e.age / e.duration
      if (t >= 1) {
        e.text.destroy()
        this.emotes.splice(i, 1)
      } else {
        e.text.setPosition(e.baseX + Math.sin(t * 7) * 6, e.baseY - t * 38)
        e.text.setAlpha(1 - t * t)
      }
    }

    // Fountain coin arcs
    for (let i = this.coins.length - 1; i >= 0; i -= 1) {
      const c = this.coins[i]
      c.age += dt
      const dur = 0.7
      const t = c.age / dur
      c.gfx.clear()
      if (t >= 1.35) {
        c.gfx.destroy()
        this.coins.splice(i, 1)
      } else if (t < 1) {
        const x = c.sx + (c.ex - c.sx) * t
        const y = c.sy + (c.ey - c.sy) * t - Math.sin(t * Math.PI) * 64
        c.gfx.fillStyle(0xffd447, 1)
        c.gfx.fillCircle(x, y, 4.5)
        c.gfx.fillStyle(0xfffdf6, 1)
        c.gfx.fillCircle(x - 1, y - 1, 2)
      } else {
        const st = (t - 1) / 0.35
        c.gfx.lineStyle(2, 0x7ce0ff, 1 - st)
        c.gfx.strokeCircle(c.ex, c.ey, 6 + st * 22)
      }
    }
  }

  private updateCamera(dt: number) {
    const cam = this.cameras.main
    if (this.cb.spectator) {
      // Gentle scenic director tour across Main Street for 16:9 /screen mode
      this.directorTimer += dt
      const points = [
        { x: 28, y: 21 },
        { x: 13, y: 18 },
        { x: 43, y: 18 },
        { x: 28, y: 27 },
      ]
      if (this.directorTimer > 9) {
        this.directorTimer = 0
        this.directorSpotIdx = (this.directorSpotIdx + 1) % points.length
      }
      const target = points[this.directorSpotIdx]
      const cx = cam.scrollX + cam.width / 2
      const cy = cam.scrollY + cam.height / 2
      cam.centerOn(cx + (target.x * TILE - cx) * dt * 0.9, cy + (target.y * TILE - cy) * dt * 0.9)
      return
    }

    const tx = this.myX * TILE
    const ty = this.myY * TILE - 20
    const cx = cam.scrollX + cam.width / 2
    const cy = cam.scrollY + cam.height / 2
    cam.centerOn(cx + (tx - cx) * Math.min(1, dt * 8), cy + (ty - cy) * Math.min(1, dt * 8))
  }

  private checkNearbyInteractable() {
    let bestDist = 2.6
    let found: NearbyPrompt | null = null
    let foundKey = ''

    for (const slot of MAIN_STREET_SLOTS) {
      const d = Math.hypot(this.myX - slot.doorX, this.myY - slot.doorY)
      if (d < bestDist) {
        bestDist = d
        const shop = SHOP_BY_SLOT.get(slot.id)
        if (shop) {
          found = { kind: 'shop', shop }
          foundKey = `shop:${shop.id}`
        } else {
          found = { kind: 'open_lot', slotId: slot.id, labelEn: slot.lotLabel.en, labelZh: slot.lotLabel.zh }
          foundKey = `lot:${slot.id}`
        }
      }
    }

    for (const spot of Object.values(TOWN_SPOTS)) {
      const d = Math.hypot(this.myX - spot.walkX, this.myY - spot.walkY)
      if (d < Math.min(bestDist, spot.radius)) {
        bestDist = d
        found = {
          kind: 'spot',
          spotId: spot.id,
          emoji: spot.emoji,
          labelEn: spot.title.en,
          labelZh: spot.title.zh,
        }
        foundKey = `spot:${spot.id}`
      }
    }

    if (foundKey !== this.lastNearbyKey) {
      this.lastNearbyKey = foundKey
      this.cb.onNearbyChange(found)
    }
  }

  triggerNearbyInteraction() {
    if (!this.lastNearbyKey) return
    const [kind, id] = this.lastNearbyKey.split(':')
    if (kind === 'shop') this.cb.onSelectShop(id)
    else if (kind === 'lot') this.cb.onSelectOpenLot(id)
    else if (kind === 'spot') this.cb.onSelectSpot(id as TownSpotId)
  }

  private worldToCss(wx: number, wy: number): OverlayPos {
    const cam = this.cameras.main
    const screenX = (wx - cam.worldView.x) * cam.zoom
    const screenY = (wy - cam.worldView.y) * cam.zoom
    return { x: screenX / this.cb.dpr, y: screenY / this.cb.dpr }
  }

  private emitOverlays(nowMs: number) {
    const lang = this.cb.getLang()
    const positions = new Map<string, OverlayPos>()
    const tags: OverlayTag[] = []

    // Storefront floating signs
    for (const slot of MAIN_STREET_SLOTS) {
      const shop = SHOP_BY_SLOT.get(slot.id)
      const pos = this.worldToCss(slot.x * TILE, (slot.y - 4.35) * TILE)
      const tagId = shop ? `shop:${shop.id}` : `lot:${slot.id}`
      positions.set(tagId, pos)
      if (shop) {
        tags.push({
          id: tagId,
          kind: 'shop',
          name: lang === 'zh' ? shop.name.zh : shop.name.en,
          icon: shop.facade.icon,
          accentHex: shop.facade.accentHex,
          shopId: shop.id,
          x: pos.x,
          y: pos.y,
        })
      } else {
        tags.push({
          id: tagId,
          kind: 'open_lot',
          name: lang === 'zh' ? slot.lotLabel.zh : slot.lotLabel.en,
          icon: '✨',
          slotId: slot.id,
          x: pos.x,
          y: pos.y,
        })
      }
    }

    // Landmark spots
    const labeledSpots: TownSpotId[] = ['wishing_fountain', 'harbor_pier', 'campfire', 'bulletin_board', 'agent_pad', 'street_stage']
    for (const sid of labeledSpots) {
      const sp = TOWN_SPOTS[sid]
      const pos = this.worldToCss(sp.x * TILE, (sp.y - 2.3) * TILE)
      const tagId = `spot:${sid}`
      positions.set(tagId, pos)
      tags.push({
        id: tagId,
        kind: 'spot',
        name: lang === 'zh' ? sp.title.zh : sp.title.en,
        icon: sp.emoji,
        spotId: sid,
        x: pos.x,
        y: pos.y,
      })
    }

    // Actors (humans, strolling twins, shopkeepers, MCP agents)
    for (const [id, vis] of this.actorsMap) {
      const pos = this.worldToCss(vis.sprite.x, vis.sprite.y - (vis.hatSprite ? 54 : 46))
      const tagId = `actor:${id}`
      positions.set(tagId, pos)
      const bubble = vis.actor.bubbleText && (!vis.actor.bubbleUntil || vis.actor.bubbleUntil > nowMs)
        ? vis.actor.bubbleText
        : undefined
      tags.push({
        id: tagId,
        kind: 'actor',
        name: vis.actor.name,
        bubble,
        isSelf: id === this.meId,
        actorKind: vis.actor.kind,
        actorId: id,
        shopId: vis.actor.shopId,
        x: pos.x,
        y: pos.y,
      })
    }

    this.cb.onOverlayPositions(positions)

    const metaHash = tags.map((t) => `${t.id}|${t.name}|${t.bubble ?? ''}|${t.isSelf ? 1 : 0}`).join(';')
    if (metaHash !== this.lastMetaHash) {
      this.lastMetaHash = metaHash
      this.cb.onOverlayMeta(tags)
    }
  }
}

export { MAIN_STREET_SHOPS }
