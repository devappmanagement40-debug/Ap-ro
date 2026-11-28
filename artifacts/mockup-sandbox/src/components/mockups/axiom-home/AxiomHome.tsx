import { useState } from "react";
import {
  BatteryCharging,
  Bell,
  ClipboardCheck,
  CircleUserRound,
  Globe2,
  House,
  MessageSquareText,
  Play,
  UsersRound,
} from "lucide-react";
import "./_group.css";

const NAV_ITEMS = [
  { id: "axiom-home-top", label: "Maison", Icon: House },
  { id: "axiom-home-company", label: "Tâche", Icon: ClipboardCheck },
  { id: "axiom-home-video", label: "VIP", Icon: BatteryCharging },
  { id: "axiom-home-community", label: "Équipe", Icon: UsersRound },
  { id: "axiom-home-information", label: "Moi", Icon: CircleUserRound },
];

export function AxiomHome() {
  const [activeSection, setActiveSection] = useState("axiom-home-top");

  function goToSection(id: string) {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <main className="axiom-home" id="axiom-home-top">
      <div className="axiom-home__shell">
        <header className="axiom-home__header">
          <a className="axiom-home__brand" href="#axiom-home-top" aria-label="Axiom Group home" onClick={(event) => {
            event.preventDefault();
            goToSection("axiom-home-top");
          }}>
            <img src="/__mockup/images/axiom-group-logo-transparent.png" alt="Axiom Group" />
          </a>
          <div className="axiom-home__header-actions">
            <button
              className="axiom-home__globe-button"
              type="button"
              aria-label="Choisir la langue"
              onClick={() => goToSection("axiom-home-information")}
            >
              <Globe2 size={21} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="axiom-home__content">
          <section className="axiom-home__banner" aria-label="Bannière Axiom">
            <img src="/__mockup/images/axiom-home-banner.jpg" alt="Ville connectée au crépuscule" />
          </section>

          <section className="axiom-home__announcement" aria-label="Annonces Axiom">
            <Bell size={17} aria-hidden="true" />
            <span>Les annonces Axiom seront affichées ici après publication.</span>
          </section>

          <section className="axiom-home__feature" aria-labelledby="axiom-feature-title">
            <div className="axiom-home__feature-copy">
              <span className="axiom-home__feature-kicker">AXIOM GROUP</span>
              <h2 id="axiom-feature-title">Axiom Group</h2>
              <p>Présentation à compléter.</p>
            </div>
            <div className="axiom-home__feature-image">
              <img src="/__mockup/images/axiom-home-feature.jpg" alt="Visuel technologique Axiom" />
            </div>
          </section>

          <section className="axiom-home__company" id="axiom-home-company" aria-labelledby="axiom-company-title">
            <div className="axiom-home__section-heading">
              <span className="axiom-home__section-index">PRÉSENTATION DE L’ENTREPRISE</span>
            </div>
            <h2 id="axiom-company-title">Axiom Group</h2>
            <p className="axiom-home__company-copy">La présentation officielle d’Axiom sera ajoutée ici après validation.</p>
            <span className="axiom-home__placeholder-note">CONTENU À COMPLÉTER</span>
          </section>

          <section className="axiom-home__video" id="axiom-home-video" aria-labelledby="axiom-video-title">
            <div className="axiom-home__section-heading">
              <span className="axiom-home__section-index">PRÉSENTATION VIDÉO</span>
            </div>
            <h2 id="axiom-video-title">Présentation de la plateforme</h2>
            <div className="axiom-home__video-empty">
              <div className="axiom-home__video-placeholder">
                <span className="axiom-home__video-orbit"><Play size={19} fill="currentColor" aria-hidden="true" /></span>
                <span className="axiom-home__video-status">VIDÉO NON TÉLÉVERSÉE</span>
              </div>
            </div>
          </section>

          <section className="axiom-home__community" id="axiom-home-community" aria-labelledby="axiom-community-title">
            <div className="axiom-home__section-heading">
              <span className="axiom-home__section-index">COMMUNAUTÉ</span>
            </div>
            <div className="axiom-home__community-title">
              <div>
                <h2 id="axiom-community-title">Communauté Axiom</h2>
                <p>Les informations publiques seront ajoutées après validation.</p>
              </div>
              <span className="axiom-home__community-icon"><UsersRound size={20} aria-hidden="true" /></span>
            </div>
            <div className="axiom-home__member-placeholders" aria-label="Aperçu de la liste des membres">
              {[1, 2, 3].map((item) => (
                <div className="axiom-home__member-placeholder" key={item}>
                  <span className="axiom-home__member-marker"><CircleUserRound size={19} aria-hidden="true" /></span>
                  <span className="axiom-home__member-line" />
                  <span className="axiom-home__member-pending">À VENIR</span>
                </div>
              ))}
            </div>
          </section>

          <section className="axiom-home__information" id="axiom-home-information" aria-labelledby="axiom-information-title">
            <div className="axiom-home__section-heading">
              <span className="axiom-home__section-index">INFORMATIONS</span>
            </div>
            <h2 id="axiom-information-title">Informations officielles</h2>
            <div className="axiom-home__information-card">
              <span className="axiom-home__information-icon"><MessageSquareText size={18} aria-hidden="true" /></span>
              <div>
                <strong>Contenu à compléter</strong>
                <p>Les coordonnées et documents vérifiés seront ajoutés ici.</p>
              </div>
            </div>
            <div className="axiom-home__footer-line">AXIOM GROUP <span /> ACCUEIL</div>
          </section>
        </div>
      </div>

      <nav className="axiom-home__nav" aria-label="Navigation principale">
        {NAV_ITEMS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={activeSection === id ? "is-active" : ""}
            aria-current={activeSection === id ? "page" : undefined}
            onClick={() => goToSection(id)}
          >
            <span className="axiom-home__nav-icon"><Icon size={20} strokeWidth={activeSection === id ? 2.3 : 1.8} aria-hidden="true" /></span>
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </main>
  );
}
