import "./_group.css";
import { ChevronLeft } from "lucide-react";

export function Current() {
  return (
    <main className="axiom-presentation-current">
      <div className="axiom-presentation-current__shell">
        <header className="axiom-presentation-current__header">
          <a href="#" aria-label="Axiom Group">
            <img
              className="axiom-presentation-current__logo"
              src="/__mockup/images/axiom-group-logo-transparent.png"
              alt="Axiom Group"
            />
          </a>
          <a href="#" className="axiom-presentation-current__back">
            <ChevronLeft size={18} aria-hidden="true" />
            Retour à l’accueil
          </a>
        </header>
        <article className="axiom-presentation-current__content">
          <section className="axiom-presentation-current__card">
            <span className="axiom-presentation-current__eyebrow">AXIOM GROUP</span>
            <h1>Présentation d’Axiom</h1>
            <div className="axiom-presentation-current__copy">
              <p>
                Bienvenue sur la plateforme Axiom Group. Cette page présente les informations
                générales et les fonctionnalités accessibles depuis votre espace.
              </p>
              <p>
                Parcourez les différentes rubriques pour découvrir les services disponibles et
                retrouver les informations utiles.
              </p>
              <p>
                Chaque section vous guide vers les détails liés à ses fonctionnalités. Vous pouvez
                revenir à l’accueil à tout moment pour poursuivre votre navigation.
              </p>
            </div>
          </section>
          <a href="#" className="axiom-presentation-current__home">
            <ChevronLeft size={18} aria-hidden="true" />
            Retour à l’accueil
          </a>
        </article>
      </div>
    </main>
  );
}
