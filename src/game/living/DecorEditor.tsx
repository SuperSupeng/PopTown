import { useState } from 'react'
import type { Lang } from '../../../shared/street'
import {
  defaultDecor,
  palettes,
  furnitureKinds,
  type Decor,
  type FurnitureKind,
} from '../street/interior/layout'
import type { ShopSign } from './worldClient'
import type { Send } from './WorldPlace'
import './decor.css'

const names = {
  chair: ['木椅', 'Chair'],
  plant: ['盆栽', 'Plant'],
  table: ['圆桌', 'Table'],
  lamp: ['落地灯', 'Lamp'],
  shelf: ['书架', 'Shelf'],
  rug: ['地毯', 'Rug'],
}
const colors = {
  honey: ['蜂蜜', 'Honey'],
  sage: ['鼠尾草', 'Sage'],
  rose: ['蔷薇', 'Rose'],
  indigo: ['靛蓝', 'Indigo'],
}
export function DecorEditor({
  p,
  lang,
  send,
  busy = false,
  onSaved,
}: {
  p: ShopSign
  lang: Lang
  send: Send
  busy?: boolean
  onSaved?: () => void
}) {
  const i = lang === 'zh' ? 0 : 1
  const [draft, setDraft] = useState(() => p.decor ?? defaultDecor(p.rule.site))
  const [revision, setRevision] = useState(p.revision ?? 0)
  const [saving, setSaving] = useState(false)
  const [note, setNote] = useState('')
  function edit(next: Decor) {
    setDraft(next)
    setNote('')
  }
  function assign(slot: number, kind: FurnitureKind | '') {
    const furniture = draft.furniture.filter((item) => item.slot !== slot)
    if (kind) furniture.push({ slot, kind })
    edit({ ...draft, furniture: furniture.sort((a, b) => a.slot - b.slot) })
  }
  async function save() {
    if (saving || busy) return
    setSaving(true)
    setNote('')
    try {
      const data = await send({ action: 'decorate', id: p.id, decor: draft, revision })
      const updated = data?.places.find((place) => place.id === p.id)
      if (!updated?.revision) return
      setRevision(updated.revision)
      setNote(i ? 'Saved to your storefront.' : '店内和街边招牌已更新。')
      window.dispatchEvent(new Event('town:decor'))
      onSaved?.()
    } catch (error) {
      setNote(error instanceof Error ? error.message : i ? 'Unable to save.' : '保存失败，请重试。')
    } finally {
      setSaving(false)
    }
  }
  return (
    <fieldset className="shop-decor" disabled={busy || saving}>
      <legend>{i ? 'Shop decor' : '布置店铺'}</legend>
      <div className="decor-swatches">
        {palettes.map((key) => (
          <button
            key={key}
            data-palette={key}
            type="button"
            aria-pressed={draft.palette === key}
            onClick={() => edit({ ...draft, palette: key })}
          >
            {colors[key][i]}
          </button>
        ))}
      </div>
      <div className="decor-plan" data-palette={draft.palette}>
        <strong>{i ? 'Counter' : '柜台'}</strong>
        {Array.from({ length: 6 }, (_, slot) => {
          const label = i
            ? ['Back left', 'Back right', 'Middle left', 'Middle right', 'Front left', 'Front right'][slot]
            : ['后排左侧', '后排右侧', '中排左侧', '中排右侧', '门口左侧', '门口右侧'][slot]
          return (
            <label key={slot}>
              {label}
              <select
                value={draft.furniture.find((item) => item.slot === slot)?.kind ?? ''}
                onChange={(e) => assign(slot, e.target.value as FurnitureKind | '')}
              >
                <option value="">{i ? 'Empty' : '留空'}</option>
                {furnitureKinds.map((key) => (
                  <option key={key} value={key}>
                    {names[key][i]}
                  </option>
                ))}
              </select>
            </label>
          )
        })}
        <strong>{i ? 'Entrance' : '入口'}</strong>
      </div>
      <p>
        {i
          ? 'Visitors can see your furniture. The street sign matches the palette, plants and lamps.'
          : '访客进店后能看到家具，招牌也会随配色、绿植和灯饰变化。'}
      </p>
      <div className="lv-line">
        <button type="button" className="primary" onClick={save}>
          {saving ? '…' : i ? 'Save decor' : '保存布置'}
        </button>
        <button type="button" onClick={() => edit(defaultDecor(p.rule.site))}>
          {i ? 'Load defaults' : '恢复默认'}
        </button>
      </div>
      <small role="status">{note}</small>
    </fieldset>
  )
}
