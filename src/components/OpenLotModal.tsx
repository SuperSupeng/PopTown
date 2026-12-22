import { templateShop } from '../../shops/_template'
import { useState } from 'react'
import { t } from '../core/i18n'
import type { Lang } from '../../shared/street'
import ModalDialog from './ModalDialog'

type Props = {
  slotId: string | null
  lang: Lang
  onClose: () => void
}

export default function OpenLotModal({ slotId, lang, onClose }: Props) {
  const [copied, setCopied] = useState(false)
  if (!slotId) return null
  const targetSlot = slotId
  const snippet = `import type { ShopPlugin } from '../shared/street'

export const myCoolShop: ShopPlugin = ${JSON.stringify({ ...templateShop, slot: targetSlot }, null, 2)}
`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={t(
        lang,
        `认领 ${targetSlot} 铺位 · 提 1 个 PR 开店`,
        `Claim Lot "${targetSlot}" · Open a Shop With 1 PR`,
      )}
      kicker={t(lang, 'OPEN-SOURCE MAIN STREET', 'OPEN-SOURCE MAIN STREET')}
      icon="🏗️"
      accentHex="#DFFF2F"
      wide
    >
      <p className="pt-lead">
        {t(
          lang,
          '给小店和店长各取一个独立的 ID，写好中英文招牌和对话。提交代码后，店铺会在合并并重新发布主街时开张。',
          'Choose unique IDs for your shop and keeper. Add bilingual signs and dialogue. The shop opens when the merged changes are deployed.',
        )}
      </p>

      <ol className="pt-steps-list">
        <li>
          {t(
            lang,
            '复制下方模板保存为 shops/my-cool-shop.ts',
            'Save the template below as shops/my-cool-shop.ts',
          )}
        </li>
        <li>
          {t(
            lang,
            '在 shops/index.ts 中导入并加入 MAIN_STREET_SHOPS',
            'Register it in shops/index.ts inside MAIN_STREET_SHOPS',
          )}
        </li>
        <li>
          {t(
            lang,
            '运行 pnpm test && pnpm dev 亲自走去门口验收，然后提 PR！',
            'Run pnpm test && pnpm dev to walk up to your door, then open a PR!',
          )}
        </li>
      </ol>

      <div className="pt-code-wrap">
        <div className="pt-code-bar">
          <span>shops/my-cool-shop.ts</span>
          <button type="button" className="pt-chip is-active" onClick={handleCopy}>
            {copied ? t(lang, '✅ 已复制', '✅ Copied') : t(lang, '📋 复制模板', '📋 Copy Snippet')}
          </button>
        </div>
        <pre className="pt-code-block">{snippet}</pre>
      </div>

      <div className="pt-modal-actions">
        <a
          href="https://github.com/SuperSupeng/PopTown"
          target="_blank"
          rel="noreferrer"
          className="pt-btn-primary"
        >
          ⭐ {t(lang, '前往 GitHub 提 PR 开店', 'Open GitHub Repo to Submit PR')}
        </a>
      </div>
    </ModalDialog>
  )
}
