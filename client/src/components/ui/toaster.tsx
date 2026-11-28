import { useEffect, useRef } from "react"
import { useToast } from "@/hooks/use-toast"
import { useI18n } from "@/lib/i18n"
import "./feedback-popup.css"

export function Toaster() {
  const { toasts, dismiss } = useToast()
  const { t } = useI18n()
  const activeToast = toasts.find((toast) => toast.open)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (!activeToast) {
      if (dialog.open) dialog.close()
      return
    }

    if (!dialog.open) dialog.showModal()
  }, [activeToast])

  const dismissActiveToast = () => {
    if (activeToast) dismiss(activeToast.id)
  }

  return (
    <>
      <dialog
        ref={dialogRef}
        className="ielp-message-popup"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={activeToast?.title ? "ielp-message-popup-title" : undefined}
        aria-describedby={activeToast?.description ? "ielp-message-popup-description" : undefined}
        aria-label={!activeToast?.title ? "Message" : undefined}
        onCancel={(event) => {
          event.preventDefault()
          dismissActiveToast()
        }}
        data-testid="dialog-feedback-message"
      >
        {activeToast && (
          <>
            <div className="ielp-message-popup__message">
              {activeToast.title && <h2 id="ielp-message-popup-title">{activeToast.title}</h2>}
              {activeToast.description && (
                <p
                  id="ielp-message-popup-description"
                  className={!activeToast.title ? "ielp-message-popup__first-description" : undefined}
                >
                  {activeToast.description}
                </p>
              )}
              {activeToast.action}
            </div>
            <div className="ielp-message-popup__actions">
              <button
                type="button"
                autoFocus
                onClick={dismissActiveToast}
                data-testid="button-close-feedback-message"
              >
                {t.confirm}
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  )
}
