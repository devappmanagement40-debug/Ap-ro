import "./_group.css";
import { ChevronRight } from "lucide-react";

export function ReferenceMatch() {
  return (
    <main className="company-profile-preview">
      <section className="company-profile-card company-profile-card--reference" aria-labelledby="company-profile-reference-title">
        <div className="company-profile-card__heading">
          <h2 id="company-profile-reference-title">Profil de l’entreprise</h2>
          <a className="company-profile-card__cta" href="#" aria-label="Lire la présentation">
            <ChevronRight size={26} aria-hidden="true" />
          </a>
        </div>
        <p>
          Bienvenue sur la plateforme Axiom Group. Cette page présente les informations générales
          et les fonctionnalités accessibles depuis votre espace. Parcourez les différentes
          rubriques pour découvrir les services disponibles et retrouver les informations utiles.
          Chaque section vous guide vers les détails liés à ses fonctionnalités. Vous pouvez revenir
          à l’accueil à tout moment pour poursuivre votre navigation.
        </p>
      </section>
    </main>
  );
}
