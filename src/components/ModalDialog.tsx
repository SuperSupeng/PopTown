import { useEffect, useId, useRef, type ReactNode } from 'react'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  kicker?: string
  icon?: string
  accentHex?: string
  wide?: boolean
  children: ReactNode
}

/**
 * Accessible native <dialog> following Modern Web Guidance:
 * - Opened via showModal() into the top layer (built-in Esc, focus management & inert backdrop)
 * - Declarative closedby="any" light-dismiss + Safari pointer-outside fallback
 * - No redundant role="dialog" / aria-modal / manual Esc trap
 */
export default function ModalDialog({
  open,
  onClose,
  title,
  kicker,
  icon,
  accentHex,
  wide,
  children,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open) {
      dialog.returnValue = ''
      if (!dialog.open) {
        try {
          dialog.showModal()
        } catch {
          // Graceful fallback in jsdom/unit tests
        }
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open])

  // Safari fallback for light-dismiss when closedby="any" is not natively supported
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || typeof HTMLDialogElement === 'undefined' || 'closedBy' in HTMLDialogElement.prototype)
      return
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect()
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
    }
    let pressedOutside = false
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e)
    }
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close('')
      }
      pressedOutside = false
    }
    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown)
      dialog.removeEventListener('pointerup', onPointerUp)
    }
  }, [])

  const handleClose = () => {
    const dialog = dialogRef.current
    if (dialog) dialog.returnValue = ''
    onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className={`pt-modal ${wide ? 'pt-modal-wide' : ''}`}
      aria-labelledby={titleId}
      onClose={handleClose}
      style={accentHex ? ({ '--modal-accent': accentHex } as React.CSSProperties) : undefined}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {open ? (
        <div className="pt-modal-shell">
          <header className="pt-modal-head">
            <div className="pt-modal-title-wrap">
              {icon ? (
                <span className="pt-modal-icon" aria-hidden="true">
                  {icon}
                </span>
              ) : null}
              <div>
                {kicker ? <div className="pt-modal-kicker">{kicker}</div> : null}
                <h1 id={titleId} className="pt-modal-title">
                  {title}
                </h1>
              </div>
            </div>
            <button
              type="button"
              className="pt-modal-close"
              onClick={() => dialogRef.current?.close('close')}
              aria-label={
                typeof document !== 'undefined' && document.documentElement.lang.startsWith('zh')
                  ? '关闭'
                  : 'Close'
              }
            >
              ✕
            </button>
          </header>
          <div className="pt-modal-body">{children}</div>
        </div>
      ) : null}
    </dialog>
  )
}
