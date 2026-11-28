import "./_group.css";
import { ChevronRight } from "lucide-react";

export function Current() {
  return (
    <main className="company-profile-preview">
      <section className="company-profile-card" aria-labelledby="company-profile-current-title">
        <div className="company-profile-card__heading">
          <h2 id="company-profile-current-title">Profil de l’entreprise</h2>
          <a className="company-profile-card__cta" href="#" aria-label="Lire la présentation">
            Lire la présentation
            <ChevronRight size={18} aria-hidden="true" />
          </a>
        </div>
        <p>
          Axiom Group réunit les informations et les fonctionnalités de sa plateforme dans un
          espace simple à parcourir.
        </p>
      </section>
    </main>
  );
}
