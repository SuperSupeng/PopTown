import { signedIn } from './game/account'
import { ScoutContext, useTownScout } from './game/useTownScout'
import { TrailArtSource } from './game/trails/trailArtSource'
import { townGazette } from './core/townGazette'
import { loadShelf } from './game/trails/trailMap'
import { KeepsakeContext, CupPortal, useTownKeepsakes } from './game/TownKeepsakes'
import { space } from './game/bayIdentity'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MAIN_STREET_SHOPS, SHOP_BY_ID } from '../shops'
import AgentModal from './components/AgentModal'
import BigScreenHud from './components/BigScreenHud'
import GazetteModal from './components/GazetteModal'
import OpenLotModal from './components/OpenLotModal'
import PocketModal from './components/PocketModal'
import ResidentModal from './components/ResidentModal'
import ShopModal from './components/ShopModal'
import SpotModal from './components/SpotModal'
import WelcomeModal, { type ResidentPage, type Shortcut } from './components/WelcomeModal'
import { firstVisit, loadProfile, profileKey, rememberWelcome, type SavedProfile } from './game/profile'
import { generateOvernightGazette } from './core/gazette'
import { DISTRICT_META, QUICK_EMOTES, pickText, t } from './core/i18n'
import { getPocketItem, POCKET_CATALOG } from './core/pocket'
import { soundEngine } from './core/sound'
import type {
  BeadArtwork,
  BulletinNote,
  ClaySculpture,
  ClaySticker,
  DistrictId,
  Facing,
  Lang,
  OvernightGazette,
  TimeOfDay,
  TownActor,
  TownSnapshot,
  TownSpotId,
  WishLantern,
} from '../shared/street'
import type { NearbyPrompt, TownCanvasHandle } from './game/TownCanvas'
import {
  apiEmote,
  apiFetchSnapshot,
  apiFireClay,
  apiHangWish,
  apiJoinTown,
  apiLikeBead,
  apiLikeClay,
  apiPostNote,
  apiPublishBead,
  apiSay,
  apiUpdateProfile,
  buildSoloFallbackSnapshot,
  createDefaultLocalActor,
  createTownSocket,
} from './lib/townClient'
import { vacantLots } from './core/shop-plugin'
import { MAIN_STREET_SLOTS, SLOT_BY_ID } from './packs/main-street'

// Each street loads only its own renderer and artwork.
const [openLot] = vacantLots(MAIN_STREET_SLOTS, MAIN_STREET_SHOPS)
const TownCanvas = lazy(() => import('./game/TownCanvas'))
const StreetView = lazy(() => import('./game/street/StreetView'))

export default function App() {
  const isBigScreen = typeof window !== 'undefined' && window.location.pathname.startsWith('/screen')
  const isWest = typeof window !== 'undefined' && /^\/west\/?$/.test(window.location.pathname)
  const isTown =
    typeof window !== 'undefined' && /^\/(?:town\/?|index\.html)?$/.test(window.location.pathname)
  const soloStreet = isWest || isTown
  const keepsakes = useTownKeepsakes(isTown)
  const travelRef = useRef<((shopId: string) => void) | null>(null)
  const [profile, setProfile] = useState<SavedProfile>(loadProfile)
  // Shared links can open in another language without overwriting the saved profile.
  const [linkLang, setLinkLang] = useState<Lang | undefined>(() => {
    const value = new URLSearchParams(window.location.search).get('lang')
    return value === 'zh' || value === 'en' ? value : undefined
  })
  const lang = linkLang ?? profile.lang
  const returnQuery = new URLSearchParams({
    lang,
    space: new URLSearchParams(location.search).get('returnSpace') ?? space,
  })
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('day')
  const [district, setDistrict] = useState<DistrictId>('harbor')
  const [nearby, setNearby] = useState<NearbyPrompt | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const [token, setToken] = useState<string | null>(null)
  const [connectedOnline, setConnectedOnline] = useState(false)
  const [snapshot, setSnapshot] = useState<TownSnapshot>(() => {
    const me = createDefaultLocalActor(profile.name, profile.avatar)
    me.id = profile.id
    me.headline = profile.headline
    me.mood = profile.mood
    me.equippedHat = profile.equippedHat
    me.equippedHandheld = profile.equippedHandheld
    me.customBeadGrid = profile.customBeadGrid
    return buildSoloFallbackSnapshot(me)
  })

  // Modal states
  const [activeShopId, setActiveShopId] = useState<string | null>(null)
  const [activeOpenLot, setActiveOpenLot] = useState<string | null>(null)
  const [activeSpotId, setActiveSpotId] = useState<TownSpotId | null>(null)
  const [activeActorId, setActiveActorId] = useState<string | null>(null)
  const [pocketOpen, setPocketOpen] = useState(false)
  const [gazetteOpen, setGazetteOpen] = useState(false)
  const [gazetteUnread, setGazetteUnread] = useState(true)
  const [gazette, setGazette] = useState<OvernightGazette | null>(null)
  const [agentOpen, setAgentOpen] = useState(false)
  const scout = useTownScout(isTown, snapshot, keepsakes.overview?.events, agentOpen)
  const [resident, setResident] = useState<ResidentPage>()
  const [intro, setIntro] = useState(() => isTown && firstVisit(location.search, location.hash))
  function openResident(page: ResidentPage = 'profile') {
    setIntro(false)
    rememberWelcome()
    setResident(page)
  }
  function visitOwn(destination: Shortcut) {
    setResident(undefined)
    if (destination === 'pocket') return setPocketOpen(true)
    if (destination === 'letters') return keepsakes.open('box')
    if (destination === 'works') return window.dispatchEvent(new Event('town:mine'))
    window.dispatchEvent(new CustomEvent('town:living', { detail: { tab: destination } }))
  }
  const [chatDraft, setChatDraft] = useState('')

  const canvasRef = useRef<TownCanvasHandle | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const meIdRef = useRef<string>(profile.id)

  const modalOpen =
    !!keepsakes.view ||
    Boolean(activeShopId) ||
    Boolean(activeOpenLot) ||
    Boolean(activeSpotId) ||
    Boolean(activeActorId) ||
    pocketOpen ||
    gazetteOpen ||
    agentOpen ||
    !!resident

  const collectedSet = useMemo(() => new Set(profile.collectedIds), [profile.collectedIds])

  const meActor = useMemo<TownActor>(() => {
    const found = snapshot.actors.find((a) => a.id === meIdRef.current)
    if (found)
      return {
        ...found,
        name: profile.name,
        avatar: profile.avatar,
        headline: profile.headline,
        mood: profile.mood,
      }
    return {
      id: meIdRef.current,
      name: profile.name,
      avatar: profile.avatar,
      kind: 'human',
      headline: profile.headline,
      mood: profile.mood,
      isOnline: true,
      x: 28,
      y: 31,
      facing: 'up',
      district,
      equippedHat: profile.equippedHat,
      equippedHandheld: profile.equippedHandheld,
      customBeadGrid: profile.customBeadGrid,
      lastSeenAt: Date.now(),
    }
  }, [snapshot.actors, profile, district])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur))
    }, 3200)
  }, [])

  // Acknowledge only after the receiving browser has persisted the token
  // and actually restarted. The temporary delivery expires on its own too.
  useEffect(() => {
    if (isBigScreen) return
    try {
      if (localStorage.getItem('poptown.passport.notice') === 'recovered')
        void import('./game/harbor/harborClient')
          .then(({ exchange }) => exchange({ action: 'received' }))
          .catch(() => {})
    } catch {
      /* Storage blocked. */
    }
  }, [isBigScreen])

  // Persist local profile & pocket
  useEffect(() => {
    try {
      localStorage.setItem(profileKey, JSON.stringify(profile))
    } catch {
      // ignore storage quota errors
    }
  }, [profile])

  // Connect to local realtime server / WS (or stay smoothly in solo fallback mode if static)
  useEffect(() => {
    // StreetView handles bay presence separately in world pixels. The courtyard stays local.
    if (isWest || (isTown && space !== 'town')) return
    let cancelled = false
    let socket: WebSocket | null = null

    let retryTimer: number | undefined
    let retries = 0

    function reconnect() {
      if (cancelled) return
      wsRef.current = null
      setConnectedOnline(false)
      setToken(null)
      retryTimer = window.setTimeout(boot, Math.min(30_000, 1000 * 2 ** retries++))
    }
    async function boot() {
      let credential: string | null = null
      if (isBigScreen) {
        const snap = await apiFetchSnapshot()
        if (cancelled) return
        if (snap) setSnapshot(snap)
      } else {
        const latest = retries ? loadProfile() : profile
        const joined = await apiJoinTown(
          {
            name: latest.name,
            avatar: latest.avatar,
            headline: latest.headline,
            mood: latest.mood,
            equippedHat: latest.equippedHat,
            equippedHandheld: latest.equippedHandheld,
            customBeadGrid: latest.customBeadGrid,
          },
          isTown ? 'bay' : 'main',
        )
        if (cancelled) return
        if (!joined) return reconnect()
        meIdRef.current = joined.actor.id
        credential = joined.token
        setSnapshot(joined.snapshot)
      }
      socket = createTownSocket(credential, (ev) => {
        if (cancelled) return
        if (ev.type === 'snapshot') {
          setSnapshot(ev.snapshot)
        } else if (ev.type === 'move') {
          if (isTown)
            setSnapshot((prev) =>
              prev.actors.some((a) => a.id === ev.id && a.kind === 'agent')
                ? {
                    ...prev,
                    actors: prev.actors.map((a) =>
                      a.id === ev.id ? { ...a, x: ev.x, y: ev.y, facing: ev.facing } : a,
                    ),
                  }
                : prev,
            )
          canvasRef.current?.applyRemoteMove(ev.id, ev.x, ev.y, ev.facing)
        } else if (ev.type === 'bubble') {
          if (isTown)
            setSnapshot((prev) => ({
              ...prev,
              actors: prev.actors.map((a) =>
                a.id === ev.id ? { ...a, bubbleText: ev.text, bubbleUntil: ev.until } : a,
              ),
            }))
          canvasRef.current?.applyRemoteBubble(ev.id, ev.text, ev.until)
          if (ev.chat) {
            setSnapshot((prev) => ({ ...prev, worldChat: [...prev.worldChat.slice(-39), ev.chat!] }))
          }
        } else if (ev.type === 'emote') {
          canvasRef.current?.spawnEmoteBurst(ev.emote)
        } else if (ev.type === 'clay_update') {
          setSnapshot((prev) => ({ ...prev, liveClay: ev.liveClay }))
        }
      })
      if (!socket) return reconnect()
      wsRef.current = socket
      socket.addEventListener('open', () => {
        if (cancelled) return
        retries = 0
        setToken(credential)
        setConnectedOnline(true)
      })
      socket.addEventListener('close', reconnect, { once: true })
    }

    void boot()
    return () => {
      cancelled = true
      window.clearTimeout(retryTimer)
      socket?.close()
      wsRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBigScreen, isWest, isTown])

  // Gentle ambient shopkeeper street chatter every 8.5 seconds so Main Street breathes!
  useEffect(() => {
    if (soloStreet) return
    const timer = window.setInterval(() => {
      const shop = MAIN_STREET_SHOPS[Math.floor(Math.random() * MAIN_STREET_SHOPS.length)]
      const bubble =
        shop.shopkeeper.ambientBubbles[Math.floor(Math.random() * shop.shopkeeper.ambientBubbles.length)]
      canvasRef.current?.applyRemoteBubble(shop.shopkeeper.id, pickText(lang, bubble), Date.now() + 6500)
    }, 8500)
    return () => window.clearInterval(timer)
  }, [lang, soloStreet])

  const handleMoveMe = useCallback((x: number, y: number, facing: Facing, nextDistrict: DistrictId) => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'move', x, y, facing, district: nextDistrict }))
    }
  }, [])

  const handleSayBubble = useCallback(
    (text: string) => {
      const clean = text.trim().slice(0, 72)
      if (!clean) return
      if (isTown) return showToast(clean)
      canvasRef.current?.applyRemoteBubble(meIdRef.current, clean, Date.now() + 8500)
      if (token) {
        void apiSay(token, clean)
      } else {
        setSnapshot((prev) => ({
          ...prev,
          worldChat: [
            ...prev.worldChat.slice(-39),
            {
              id: `local-chat-${Date.now()}`,
              actorId: meIdRef.current,
              actorName: profile.name,
              actorKind: 'human',
              text: clean,
              createdAt: Date.now(),
            },
          ],
        }))
      }
    },
    [token, profile.name, isTown, showToast],
  )

  const handleEmote = useCallback(
    (emoji: string) => {
      canvasRef.current?.spawnEmoteBurst({
        id: `em-${Date.now()}`,
        actorId: meIdRef.current,
        emoji,
        x: meActor.x,
        y: meActor.y,
        createdAt: Date.now(),
      })
      if (token) void apiEmote(token, emoji)
    },
    [token, meActor.x, meActor.y],
  )

  const syncProfilePatch = useCallback(
    (
      patch: Partial<
        Pick<
          TownActor,
          'name' | 'avatar' | 'headline' | 'mood' | 'equippedHat' | 'equippedHandheld' | 'customBeadGrid'
        >
      >,
    ) => {
      setProfile((prev) => ({
        ...prev,
        ...patch,
      }))
      setSnapshot((prev) => ({
        ...prev,
        actors: prev.actors.map((a) => (a.id === meIdRef.current ? { ...a, ...patch } : a)),
      }))
      if (token) {
        void apiUpdateProfile(token, patch).then((nextSnap) => {
          if (nextSnap) setSnapshot(nextSnap)
        })
      }
    },
    [token],
  )

  useEffect(()=>{
    const sync=(event:Event)=>syncProfilePatch((event as CustomEvent).detail)
    window.addEventListener('town:account-profile',sync)
    return ()=>window.removeEventListener('town:account-profile',sync)
  },[syncProfilePatch])

  const handleCollectItem = useCallback(
    (itemId: string, equipImmediately = false) => {
      const item = getPocketItem(itemId)
      if (!item) return
      const isNew = !collectedSet.has(itemId)

      setProfile((prev) => ({
        ...prev,
        collectedIds: prev.collectedIds.includes(itemId) ? prev.collectedIds : [...prev.collectedIds, itemId],
      }))

      if (equipImmediately && (item.slot === 'hat' || item.slot === 'handheld')) {
        syncProfilePatch(item.slot === 'hat' ? { equippedHat: itemId } : { equippedHandheld: itemId })
      }

      if (isNew) {
        showToast(
          t(
            lang,
            `🎒 解锁新好物：${item.emoji} ${item.name.zh}${equipImmediately ? '（已自动穿戴！）' : ''}`,
            `🎒 Unlocked: ${item.emoji} ${item.name.en}${equipImmediately ? ' (Equipped!)' : ''}`,
          ),
        )
      }
    },
    [collectedSet, lang, showToast, syncProfilePatch],
  )

  const handleEquip = useCallback(
    (slot: 'hat' | 'handheld', itemId: string | undefined) => {
      syncProfilePatch(slot === 'hat' ? { equippedHat: itemId } : { equippedHandheld: itemId })
      soundEngine.playPopSfx(700)
    },
    [syncProfilePatch],
  )

  async function publicTrail() {
    try {
      return (await loadShelf()).items
    } catch {
      return []
    }
  }

  const handleOpenGazette = useCallback(async () => {
    setGazetteUnread(false)
    handleCollectItem('stamp_gazette', false)
    if (isTown) {
      setGazette(
        townGazette(meActor, snapshot, keepsakes.overview?.events, profile.gazetteIssue, await publicTrail()),
      )
    } else if (!gazette) {
      const issue = await generateOvernightGazette({
        residentName: meActor.name,
        residentAvatar: meActor.avatar,
        equippedHat: meActor.equippedHat,
        equippedHandheld: meActor.equippedHandheld,
        neighbors: snapshot.actors,
        issueNumber: profile.gazetteIssue,
      })
      setGazette(issue)
    }
    setGazetteOpen(true)
  }, [gazette, handleCollectItem, meActor, isTown, keepsakes.overview, snapshot, profile.gazetteIssue])

  const handleRefreshGazette = useCallback(async () => {
    const nextIssue = profile.gazetteIssue + 1
    if (isTown) {
      const [news, trail] = await Promise.all([keepsakes.refresh(), publicTrail()])
      setGazette(townGazette(meActor, snapshot, news ?? keepsakes.overview?.events, nextIssue, trail))
      setProfile((prev) => ({ ...prev, gazetteIssue: nextIssue }))
      return
    }
    setProfile((prev) => ({ ...prev, gazetteIssue: nextIssue }))
    const issue = await generateOvernightGazette({
      residentName: meActor.name,
      residentAvatar: meActor.avatar,
      equippedHat: meActor.equippedHat,
      equippedHandheld: meActor.equippedHandheld,
      neighbors: snapshot.actors,
      issueNumber: nextIssue,
      seed: Date.now(),
    })
    setGazette(issue)
  }, [meActor, isTown, snapshot, keepsakes, profile.gazetteIssue])

  const handleHangWish = useCallback(
    async (text: string, color: WishLantern['color']) => {
      if (token) {
        const nextSnap = await apiHangWish(token, text, color)
        if (nextSnap) {
          setSnapshot(nextSnap)
          return
        }
      }
      const wish: WishLantern = {
        id: `wish-local-${Date.now()}`,
        authorName: meActor.name,
        authorAvatar: meActor.avatar,
        text,
        color,
        createdAt: Date.now(),
      }
      setSnapshot((prev) => ({ ...prev, wishes: [wish, ...prev.wishes] }))
    },
    [token, meActor.name, meActor.avatar],
  )

  const handlePostNote = useCallback(
    async (text: string, tag: BulletinNote['tag']) => {
      if (token) {
        const nextSnap = await apiPostNote(token, text, tag)
        if (nextSnap) {
          setSnapshot(nextSnap)
          return
        }
      }
      const note: BulletinNote = {
        id: `note-local-${Date.now()}`,
        authorId: meActor.id,
        authorName: meActor.name,
        tag,
        text,
        createdAt: Date.now(),
      }
      setSnapshot((prev) => ({ ...prev, notes: [note, ...prev.notes] }))
    },
    [token, meActor.id, meActor.name],
  )

  const handleWalkToShop = useCallback((shopId: string) => {
    const shop = SHOP_BY_ID.get(shopId)
    if (!shop) return
    if (travelRef.current) return travelRef.current(shopId)
    const slot = SLOT_BY_ID.get(shop.slot)
    if (slot && canvasRef.current) {
      canvasRef.current.walkToPoint(slot.doorX, slot.doorY, () => setActiveShopId(shopId))
    } else {
      setActiveShopId(shopId)
    }
  }, [])

  const handlePublishBead = useCallback(
    async (title: string, grid: string[], equipLive: boolean) => {
      syncProfilePatch({ customBeadGrid: grid, ...(equipLive ? { equippedHandheld: 'bead_charm' } : {}) })
      handleCollectItem('bead_charm', equipLive)
      handleCollectItem('stamp_bead_artist', false)
      handleEmote('🧩')
      handleSayBubble(
        t(
          lang,
          `我刚在拼豆屋烫好了「${title}」挂在身上逛街！🧩`,
          `Just ironed "${title}" at Pixel Bead Lab! 🧩`,
        ),
      )
      if (token) {
        const nextSnap = await apiPublishBead(token, title, grid, equipLive)
        if (nextSnap) {
          setSnapshot(nextSnap)
          return
        }
      }
      const localArt: BeadArtwork = {
        id: `bead-local-${Date.now()}`,
        title,
        authorName: meActor.name,
        grid,
        likes: 1,
        createdAt: Date.now(),
      }
      setSnapshot((prev) => ({ ...prev, beadGallery: [localArt, ...prev.beadGallery] }))
    },
    [token, lang, meActor.name, syncProfilePatch, handleCollectItem, handleEmote, handleSayBubble],
  )

  const handleLikeBead = useCallback(
    (id: string) => {
      soundEngine.playPopSfx(780)
      if (token && !id.includes('-local-')) {
        void apiLikeBead(token, id).then((next) => {
          if (next) setSnapshot(next)
        })
        return
      }
      setSnapshot((prev) => ({
        ...prev,
        beadGallery: prev.beadGallery.map((b) => (b.id === id ? { ...b, likes: b.likes + 1 } : b)),
      }))
    },
    [token],
  )

  const handleSyncCoopClay = useCallback(
    (patch: { radii: number[]; colorHex: string; stickers: ClaySticker[]; glazeFired: boolean }) => {
      setSnapshot((prev) => ({
        ...prev,
        liveClay: {
          ...prev.liveClay,
          ...patch,
          collaborators: Array.from(new Set([...prev.liveClay.collaborators, meActor.name])).slice(-4),
          updatedBy: meActor.name,
          updatedAt: Date.now(),
        },
      }))
      const ws = wsRef.current
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'clay_update', ...patch }))
      }
    },
    [meActor.name],
  )

  const handleFireClay = useCallback(
    async (payload: {
      title: string
      radii: number[]
      colorHex: string
      stickers: ClaySticker[]
      makers: string[]
      isCoop: boolean
    }) => {
      handleCollectItem('clay_friend', true)
      handleCollectItem('stamp_clay_potter', false)
      handleEmote('🏺')
      handleSayBubble(
        t(
          lang,
          `泥塑出窑啦！「${payload.title}」已摆上作品架 🏺🔥`,
          `Fired "${payload.title}" in the Cozy Clay kiln! 🏺🔥`,
        ),
      )
      if (token) {
        const nextSnap = await apiFireClay(token, payload)
        if (nextSnap) {
          setSnapshot(nextSnap)
          return
        }
      }
      const localPiece: ClaySculpture = {
        id: `clay-local-${Date.now()}`,
        title: payload.title,
        makers: payload.makers,
        radii: payload.radii,
        colorHex: payload.colorHex,
        stickers: payload.stickers,
        likes: 1,
        createdAt: Date.now(),
      }
      setSnapshot((prev) => ({ ...prev, clayShelf: [localPiece, ...prev.clayShelf] }))
    },
    [token, lang, handleCollectItem, handleEmote, handleSayBubble],
  )

  const handleLikeClay = useCallback(
    (id: string) => {
      soundEngine.playPopSfx(780)
      if (token && !id.includes('-local-')) {
        void apiLikeClay(token, id).then((next) => {
          if (next) setSnapshot(next)
        })
        return
      }
      setSnapshot((prev) => ({
        ...prev,
        clayShelf: prev.clayShelf.map((c) => (c.id === id ? { ...c, likes: c.likes + 1 } : c)),
      }))
    },
    [token],
  )

  const cycleTimeOfDay = () => {
    setTimeOfDay((cur) => (cur === 'day' ? 'sunset' : cur === 'sunset' ? 'night' : 'day'))
  }

  const toggleLang = () => {
    if (linkLang) {
      setLinkLang(linkLang === 'zh' ? 'en' : 'zh')
      return
    }
    setProfile((prev) => ({ ...prev, lang: prev.lang === 'zh' ? 'en' : 'zh' }))
  }

  const activeShop = activeShopId ? SHOP_BY_ID.get(activeShopId) || null : null
  const activeActor = activeActorId ? snapshot.actors.find((a) => a.id === activeActorId) || null : null
  const distMeta = DISTRICT_META[district]

  return (
    <ScoutContext.Provider value={scout}>
      <TrailArtSource.Provider value={snapshot}>
        <KeepsakeContext.Provider value={keepsakes}>
          <div className={`pt-app is-time-${timeOfDay}`}>
            <Suspense fallback={null}>
              {soloStreet ? (
                <StreetView
                  town={isTown}
                  actors={snapshot.actors}
                  onAgent={() => setAgentOpen(true)}
                  onHall={() => void handleOpenGazette()}
                  onProfile={openResident}
                  first={intro}
                  travelRef={travelRef}
                  lang={lang}
                  me={meActor}
                  timeOfDay={timeOfDay}
                  modalOpen={modalOpen}
                  onShop={setActiveShopId}
                  onSpot={setActiveSpotId}
                  onPocket={() => setPocketOpen(true)}
                  onTime={cycleTimeOfDay}
                  setTime={setTimeOfDay}
                  onLang={toggleLang}
                />
              ) : (
                <TownCanvas
                  spectator={isBigScreen}
                  lang={lang}
                  modalOpen={modalOpen}
                  actors={snapshot.actors}
                  meId={meIdRef.current}
                  timeOfDay={timeOfDay}
                  onSelectShop={(id) => setActiveShopId(id)}
                  onSelectOpenLot={(slotId) => setActiveOpenLot(slotId)}
                  onSelectSpot={(id) => setActiveSpotId(id)}
                  onSelectActor={(id) => {
                    if (id === meIdRef.current) openResident()
                    else setActiveActorId(id)
                  }}
                  onMoveMe={handleMoveMe}
                  onDistrictChange={setDistrict}
                  onNearbyChange={setNearby}
                  onReady={(h) => {
                    canvasRef.current = h
                  }}
                />
              )}
            </Suspense>

            {toast ? (
              <div className="pt-toast" role="status">
                {toast}
              </div>
            ) : null}
            {soloStreet ? null : isBigScreen ? (
              <BigScreenHud lang={lang} snapshot={snapshot} onToggleLang={toggleLang} />
            ) : (
              <>
                {/* TOP COMPACT COZY HUD */}
                <header className="pt-hud-top">
                  <div className="pt-hud-left">
                    <div className="pt-brand-pill">
                      <span className="pt-brand-dot" />
                      <strong>POPTOWN</strong>
                      <span className="pt-district-chip">
                        {distMeta.emoji} {pickText(lang, distMeta.name)}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="pt-me-pill"
                      onClick={() => openResident()}
                      title={t(lang, '我的 · 资料和镇民护照', 'Me · Profile and passport')}
                    >
                      <img src={`/assets/poptown/portraits/avatar_${meActor.avatar}.png`} alt="" />
                      <span>
                        {t(lang, '我的', 'Me')} · {meActor.name}
                      </span>
                      <em className="pt-live-badge">{connectedOnline ? 'LIVE' : 'SOLO'}</em>
                    </button>
                  </div>

                  <nav className="pt-hud-actions" aria-label="PopTown quick tools">
                    <button
                      type="button"
                      className="pt-hud-btn is-accent"
                      onClick={() => setPocketOpen(true)}
                    >
                      🎒 {t(lang, '口袋', 'Pocket')}{' '}
                      <b>
                        {collectedSet.size}/{POCKET_CATALOG.length}
                      </b>
                    </button>
                    <button
                      type="button"
                      className="pt-hud-btn is-warm"
                      onClick={() => void handleOpenGazette()}
                    >
                      📰 {t(lang, '昨夜小报', 'Gazette')}
                      {gazetteUnread ? <span className="pt-notif-dot" /> : null}
                    </button>
                    <button type="button" className="pt-hud-btn" onClick={() => setAgentOpen(true)}>
                      🤖 MCP
                    </button>
                    <button
                      type="button"
                      className={`pt-hud-btn ${timeOfDay === 'night' ? 'is-night' : ''}`}
                      onClick={cycleTimeOfDay}
                      title={t(lang, '切换白天/黄昏/夜晚', 'Switch Day / Sunset / Night')}
                    >
                      {timeOfDay === 'day' ? '☀️' : timeOfDay === 'sunset' ? '🌇' : '🌙'}
                    </button>
                    <button type="button" className="pt-hud-btn" onClick={toggleLang}>
                      {lang === 'zh' ? 'EN' : '中文'}
                    </button>
                  </nav>
                </header>

                {/* BOTTOM STREET DOCK */}
                <footer className="pt-hud-bottom">
                  {nearby ? (
                    <button
                      type="button"
                      className="pt-nearby-cta"
                      onClick={() => canvasRef.current?.triggerNearby()}
                    >
                      <kbd>E</kbd>
                      <span>
                        {nearby.kind === 'shop'
                          ? `${nearby.shop.facade.icon} ${t(lang, `进入 ${nearby.shop.name.zh}`, `Enter ${nearby.shop.name.en}`)}`
                          : nearby.kind === 'open_lot'
                            ? `🏗️ ${t(lang, nearby.labelZh, nearby.labelEn)}`
                            : nearby.kind === 'spot'
                              ? `${nearby.emoji} ${t(lang, nearby.labelZh, nearby.labelEn)}`
                              : nearby.actor.name}
                      </span>
                    </button>
                  ) : null}

                  {/* Quick Main Street Shop Hop Strip */}
                  <div className="pt-hop-strip">
                    <a className="pt-hop-pill" href={'/town?' + returnQuery}>
                      🏡 {t(lang, '樱花海湾全镇', 'Full town')}
                    </a>
                    <a className="pt-hop-pill" href={'/west?' + returnQuery}>
                      🌸 {t(lang, '西街', 'West Street')}
                    </a>
                    {MAIN_STREET_SHOPS.map((sh) => (
                      <button
                        key={sh.id}
                        type="button"
                        className="pt-hop-pill"
                        onClick={() => handleWalkToShop(sh.id)}
                      >
                        <span>{sh.facade.icon}</span>
                        <span>{lang === 'zh' ? sh.name.zh.slice(0, 4) : sh.facade.signText}</span>
                      </button>
                    ))}
                    {openLot && (
                      <button
                        type="button"
                        className="pt-hop-pill is-pr"
                        onClick={() =>
                          canvasRef.current?.walkToPoint(openLot.doorX, openLot.doorY, () =>
                            setActiveOpenLot(openLot.id),
                          )
                        }
                      >
                        ✨ {t(lang, '+1 PR开店', '+1 PR Shop')}
                      </button>
                    )}
                  </div>

                  {/* Slim Floating Speech Bubble & Emote Bar */}
                  <div className="pt-chat-dock">
                    <form
                      className="pt-say-form"
                      onSubmit={(e) => {
                        e.preventDefault()
                        if (!chatDraft.trim()) return
                        handleSayBubble(chatDraft)
                        setChatDraft('')
                      }}
                    >
                      <input
                        type="text"
                        className="pt-say-input"
                        maxLength={72}
                        value={chatDraft}
                        onChange={(e) => setChatDraft(e.target.value)}
                        placeholder={t(
                          lang,
                          'WASD / 点击路面散步 · 输入一句街上冒泡...',
                          'WASD or click to stroll · Say something on Main Street...',
                        )}
                      />
                      <button type="submit" className="pt-say-btn">
                        {t(lang, '冒泡', 'Say')}
                      </button>
                    </form>
                    <div className="pt-emote-strip">
                      {QUICK_EMOTES.map((em) => (
                        <button
                          key={em}
                          type="button"
                          className="pt-emote-btn"
                          onClick={() => handleEmote(em)}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>
                </footer>
              </>
            )}

            {/* NATIVE TOP-LAYER MODALS */}
            <ShopModal
              shop={activeShop}
              street={isTown ? 'town' : isWest ? 'west' : 'main'}
              lang={lang}
              me={meActor}
              actors={snapshot.actors}
              wishes={snapshot.wishes}
              beadGallery={snapshot.beadGallery}
              clayShelf={snapshot.clayShelf}
              liveClay={snapshot.liveClay}
              collectedIds={collectedSet}
              onClose={() => {
                setActiveShopId(null)
                keepsakes.feature(null)
              }}
              onCollectItem={handleCollectItem}
              onSayBubble={handleSayBubble}
              onEmote={handleEmote}
              onHangWish={handleHangWish}
              onPublishBead={handlePublishBead}
              onLikeBead={handleLikeBead}
              onSyncCoopClay={handleSyncCoopClay}
              onFireClay={handleFireClay}
              onLikeClay={handleLikeClay}
            />

            <OpenLotModal slotId={activeOpenLot} lang={lang} onClose={() => setActiveOpenLot(null)} />

            <PocketModal
              open={pocketOpen}
              lang={lang}
              me={meActor}
              collectedIds={collectedSet}
              onClose={() => setPocketOpen(false)}
              onEquip={handleEquip}
            />

            <GazetteModal
              open={gazetteOpen}
              gazette={gazette}
              lang={lang}
              collectedIds={collectedSet}
              onClose={() => setGazetteOpen(false)}
              onRefreshEdition={() => void handleRefreshGazette()}
              onClaimSouvenir={(id) => handleCollectItem(id, true)}
              onVisitShop={(id, event) => {
                if (id === 'town-trail' && event?.id) {
                  window.dispatchEvent(new CustomEvent('town:piece', { detail: event.id }))
                  return
                }
                if (event?.cupId) return keepsakes.open({ cup: event.cupId })
                keepsakes.feature(event?.id ?? null)
                handleWalkToShop(id)
              }}
            />

            <SpotModal
              spotId={activeSpotId}
              lang={lang}
              notes={snapshot.notes}
              onClose={() => setActiveSpotId(null)}
              onTossCoin={() => canvasRef.current?.tossFountainCoin()}
              onCollectStamp={(id) => handleCollectItem(id, false)}
              onSayBubble={isTown ? showToast : handleSayBubble}
              onEmote={handleEmote}
              onPostNote={handlePostNote}
              onOpenAgentModal={() => setAgentOpen(true)}
              onTeleport={(tx, ty) => canvasRef.current?.teleportToPoint(tx, ty)}
            />

            <ResidentModal
              actor={activeActor}
              lang={lang}
              onClose={() => setActiveActorId(null)}
              onWave={(target) => {
                handleEmote('👋')
                handleSayBubble(
                  t(
                    lang,
                    `嗨 ${target.name}！在主街偶遇啦 👋`,
                    `Hey ${target.name}! Nice bumping into you 👋`,
                  ),
                )
              }}
              onTreatCoffee={(target) => {
                handleEmote('☕')
                handleSayBubble(
                  t(
                    lang,
                    `请 @${target.name} 喝一杯晴光冰拿铁 ☕`,
                    `Sending an iced latte to @${target.name} ☕`,
                  ),
                )
              }}
            />

            <AgentModal
              open={agentOpen}
              lang={lang}
              onClose={() => setAgentOpen(false)}
              town={isTown}
              onVisit={(story) => {
                setAgentOpen(false)
                if (story.trailTo) {
                  window.dispatchEvent(new CustomEvent('town:piece', { detail: story.id }))
                  return
                }
                if (story.cupId) return keepsakes.open({ cup: story.cupId })
                keepsakes.feature(story.id)
                if (story.shopId) return handleWalkToShop(story.shopId)
                travelRef.current?.(story.place)
              }}
            />

            {resident && (
              <WelcomeModal
                initial={resident}
                town={isTown}
                lang={lang}
                me={profile}
                onVisit={visitOwn}
                onClose={() => setResident(undefined)}
                onSave={(patch) => {
                  try {
                    localStorage.setItem(profileKey, JSON.stringify({ ...profile, ...patch }))
                  } catch {
                    return false
                  }
                  syncProfilePatch(patch)
                  showToast(signedIn()?t(lang,'已同步账号资料','Profile synced'):t(lang, '资料已保存到本机', 'Profile saved on this device'))
                  return true
                }}
              />
            )}
            <CupPortal lang={lang} />
          </div>
        </KeepsakeContext.Provider>
      </TrailArtSource.Provider>
    </ScoutContext.Provider>
  )
}
