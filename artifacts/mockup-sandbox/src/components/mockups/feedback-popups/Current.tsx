import { useEffect, useRef } from "react";
import "./_group.css";
import "./Current.css";

export function Current() {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  return (
    <main className="feedback-preview">
      <header className="feedback-preview__header">
        <span className="feedback-preview__brand">AXIOM</span>
        <span>Accueil</span>
      </header>
      <div className="feedback-preview__content" aria-hidden="true">
        <div className="feedback-preview__banner" />
        {[0, 1, 2, 3].map((item) => (
          <div className="feedback-preview__row" key={item}>
            <span className="feedback-preview__icon" />
            <span className="feedback-preview__lines"><span /><span /></span>
            <span className="feedback-preview__badge" />
          </div>
        ))}
      </div>
      <dialog
        ref={dialogRef}
        className="ielp-message-popup"
        role="alertdialog"
        aria-label="Message d’information"
      >
        <div className="ielp-message-popup__message">
          <p className="ielp-message-popup__first-description">
            Votre demande a été prise en compte.
          </p>
        </div>
        <div className="ielp-message-popup__actions">
          <button type="button" autoFocus onClick={() => dialogRef.current?.close()}>
            OK
          </button>
        </div>
      </dialog>
    </main>
  );
}
