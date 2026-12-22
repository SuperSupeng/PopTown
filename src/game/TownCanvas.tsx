import Phaser from 'phaser'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { t } from '../core/i18n'
import type { DistrictId, EmoteBurst, Facing, Lang, TimeOfDay, TownActor, TownSpotId } from '../../shared/street'
import {
  PopTownScene,
  type NearbyPrompt,
  type OverlayPos,
  type OverlayTag,
} from './street/PopTownScene'

export type { NearbyPrompt }

export type TownCanvasHandle = {
  teleportToPoint: (tx: number, ty: number) => void
  walkToPoint: (tx: number, ty: number, onArrive?: () => void) => void
  applyRemoteMove: (id: string, x: number, y: number, facing: Facing) => void
  applyRemoteBubble: (id: string, text: string, until: number) => void
  spawnEmoteBurst: (emote: EmoteBurst) => void
  tossFountainCoin: () => void
  triggerNearby: () => void
}

type Props = {
  spectator: boolean
  lang: Lang
  modalOpen: boolean
  actors: TownActor[]
  meId: string
  timeOfDay: TimeOfDay
  onSelectShop: (shopId: string) => void
  onSelectOpenLot: (slotId: string) => void
  onSelectSpot: (spotId: TownSpotId) => void
  onSelectActor: (actorId: string) => void
  onMoveMe: (x: number, y: number, facing: Facing, district: DistrictId) => void
  onDistrictChange: (district: DistrictId) => void
  onNearbyChange: (nearby: NearbyPrompt | null) => void
  onReady: (handle: TownCanvasHandle | null) => void
}

export default function TownCanvas({
  spectator,
  lang,
  modalOpen,
  actors,
  meId,
  timeOfDay,
  onSelectShop,
  onSelectOpenLot,
  onSelectSpot,
  onSelectActor,
  onMoveMe,
  onDistrictChange,
  onNearbyChange,
  onReady,
}: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const sceneRef = useRef<PopTownScene | null>(null)
  const langRef = useRef(lang)
  const modalRef = useRef(modalOpen)
  const cbRef = useRef({
    onSelectShop,
    onSelectOpenLot,
    onSelectSpot,
    onSelectActor,
    onMoveMe,
    onDistrictChange,
    onNearbyChange,
    onReady,
  })

  const [tags, setTags] = useState<OverlayTag[]>([])
  const tagNodesRef = useRef<Map<string, HTMLDivElement>>(new Map())
  const latestPosRef = useRef<Map<string, OverlayPos>>(new Map())
  const lastTransformRef = useRef<Map<string, { x: number; y: number }>>(new Map())

  const applyPos = useCallback((id: string, el: HTMLDivElement, pos: OverlayPos) => {
    const tx = Math.round(pos.x)
    const ty = Math.round(pos.y)
    const last = lastTransformRef.current.get(id)
    if (last?.x === tx && last.y === ty) return
    lastTransformRef.current.set(id, { x: tx, y: ty })
    el.style.transform = `translate3d(${tx}px, ${ty}px, 0) translate(-50%, -100%)`
  }, [])

  const registerNode = useCallback(
    (id: string, el: HTMLDivElement | null) => {
      if (el) {
        tagNodesRef.current.set(id, el)
        const pos = latestPosRef.current.get(id)
        if (pos) {
          lastTransformRef.current.delete(id)
          applyPos(id, el, pos)
        }
      } else {
        tagNodesRef.current.delete(id)
        lastTransformRef.current.delete(id)
      }
    },
    [applyPos],
  )

  useEffect(() => {
    langRef.current = lang
  }, [lang])

  useEffect(() => {
    modalRef.current = modalOpen
    sceneRef.current?.setKeyboardPaused(modalOpen)
  }, [modalOpen])

  useEffect(() => {
    cbRef.current = {
      onSelectShop,
      onSelectOpenLot,
      onSelectSpot,
      onSelectActor,
      onMoveMe,
      onDistrictChange,
      onNearbyChange,
      onReady,
    }
  }, [
    onSelectShop,
    onSelectOpenLot,
    onSelectSpot,
    onSelectActor,
    onMoveMe,
    onDistrictChange,
    onNearbyChange,
    onReady,
  ])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const nodes = tagNodesRef.current
    const positions = latestPosRef.current
    const transforms = lastTransformRef.current
    nodes.clear()
    positions.clear()
    transforms.clear()

    const dpr = typeof window !== 'undefined' ? Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1))) : 1
    const initW = Math.max(1, Math.round(host.clientWidth || window.innerWidth))
    const initH = Math.max(1, Math.round(host.clientHeight || window.innerHeight))

    const scene = new PopTownScene({
      spectator,
      dpr,
      getLang: () => langRef.current,
      isModalOpen: () => modalRef.current,
      onSelectShop: (id) => cbRef.current.onSelectShop(id),
      onSelectOpenLot: (id) => cbRef.current.onSelectOpenLot(id),
      onSelectSpot: (id) => cbRef.current.onSelectSpot(id),
      onSelectActor: (id) => cbRef.current.onSelectActor(id),
      onMoveMe: (x, y, f, d) => cbRef.current.onMoveMe(x, y, f, d),
      onDistrictChange: (d) => cbRef.current.onDistrictChange(d),
      onNearbyChange: (n) => cbRef.current.onNearbyChange(n),
      onOverlayPositions: (next) => {
        positions.clear()
        for (const [id, pos] of next) {
          positions.set(id, pos)
          const el = nodes.get(id)
          if (el) applyPos(id, el, pos)
        }
      },
      onOverlayMeta: (nextTags) => setTags(nextTags),
    })

    sceneRef.current = scene
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host,
      width: initW * dpr,
      height: initH * dpr,
      pixelArt: true,
      antialias: false,
      roundPixels: true,
      backgroundColor: '#243442',
      audio: { noAudio: true },
      scale: { mode: Phaser.Scale.NONE, autoRound: true },
      scene: [scene],
    })

    const syncSize = () => {
      const cw = Math.max(1, Math.round(host.clientWidth || window.innerWidth))
      const ch = Math.max(1, Math.round(host.clientHeight || window.innerHeight))
      const pw = cw * dpr
      const ph = ch * dpr
      if (game.scale.width !== pw || game.scale.height !== ph) {
        game.scale.resize(pw, ph)
      }
    }

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null
    ro?.observe(host)
    window.addEventListener('resize', syncSize)

    cbRef.current.onReady({
      teleportToPoint: (tx, ty) => scene.teleportToPoint(tx, ty),
      walkToPoint: (tx, ty, onArrive) => scene.walkToPoint(tx, ty, onArrive),
      applyRemoteMove: (id, x, y, f) => scene.applyRemoteMove(id, x, y, f),
      applyRemoteBubble: (id, txt, until) => scene.applyRemoteBubble(id, txt, until),
      spawnEmoteBurst: (e) => scene.spawnEmoteBurst(e),
      tossFountainCoin: () => scene.tossFountainCoin(),
      triggerNearby: () => scene.triggerNearbyInteraction(),
    })

    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', syncSize)
      cbRef.current.onReady(null)
      sceneRef.current = null
      nodes.clear()
      positions.clear()
      transforms.clear()
      game.destroy(true)
    }
  }, [spectator, applyPos])

  useEffect(() => {
    sceneRef.current?.syncActors(actors, meId)
  }, [actors, meId])

  useEffect(() => {
    sceneRef.current?.setTimeOfDay(timeOfDay)
  }, [timeOfDay])

  const handleTagClick = useCallback(
    (tag: OverlayTag) => {
      if (spectator || modalRef.current) return
      if (tag.shopId) cbRef.current.onSelectShop(tag.shopId)
      else if (tag.slotId) cbRef.current.onSelectOpenLot(tag.slotId)
      else if (tag.spotId) cbRef.current.onSelectSpot(tag.spotId)
      else if (tag.actorId) cbRef.current.onSelectActor(tag.actorId)
    },
    [spectator],
  )

  const tagElements = useMemo(
    () =>
      tags.map((tag) => (
        <div
          key={tag.id}
          ref={(el) => registerNode(tag.id, el)}
          className={`pt-tag pt-tag-${tag.kind} ${tag.isSelf ? 'is-self' : ''} ${tag.actorKind ? `is-${tag.actorKind}` : ''}`}
          role={spectator ? undefined : 'button'}
          tabIndex={spectator || modalOpen ? -1 : 0}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            handleTagClick(tag)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              handleTagClick(tag)
            }
          }}
        >
          {tag.bubble ? <div className="pt-bubble">{tag.bubble}</div> : null}
          <div className="pt-nameplate">
            {tag.icon ? <span className="pt-tag-icon" aria-hidden="true">{tag.icon}</span> : null}
            <span className="pt-tag-name">{tag.name}</span>
            {tag.actorKind === 'twin' ? <em className="pt-pill-twin">{t(lang, '分身', 'TWIN')}</em> : null}
            {tag.actorKind === 'agent' ? <em className="pt-pill-agent">MCP</em> : null}
            {tag.actorKind === 'shopkeeper' ? <em className="pt-pill-host">{t(lang, '店长', 'HOST')}</em> : null}
          </div>
        </div>
      )),
    [tags, registerNode, spectator, modalOpen, handleTagClick, lang],
  )

  return (
    <div className="pt-stage">
      <div ref={hostRef} className="pt-canvas-host" />
      <div className="pt-tags-layer" inert={spectator || modalOpen}>
        {tagElements}
      </div>
    </div>
  )
}
