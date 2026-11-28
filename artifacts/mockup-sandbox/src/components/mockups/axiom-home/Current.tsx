import "./_group.css";
import { Globe2, MessageSquare } from "lucide-react";

export function Current() {
  return (
    <main className="current-home">
      <div className="current-home__shell">
        <header className="current-home__header">
          <div className="current-home__brand">
            <img src="/__mockup/images/axiom-group-favicon-192.png" alt="" />
            <span>AXIOM</span>
          </div>
          <div className="current-home__tools" aria-hidden="true">
            <span><MessageSquare size={18} /></span>
            <span><Globe2 size={22} /></span>
          </div>
        </header>
        <div className="current-home__content">
          <div className="current-home__banner">
            <img src="/__mockup/images/axiom-group-favicon-192.png" alt="Bannière actuelle" />
          </div>
          <section className="current-home__balances" aria-label="Résumé du compte">
            <div className="current-home__balance"><span>Solde de Recharge</span><strong>USDT ••••</strong></div>
            <div className="current-home__balance"><span>Solde de Retrait</span><strong>USDT ••••</strong></div>
            <div className="current-home__balance"><span>Revenu total</span><strong>USDT ••••</strong></div>
          </section>
          <section className="current-home__actions" aria-label="Raccourcis">
            <span>Recharger</span><span>Retirer</span><span>Équipe</span><span>Preuves</span>
          </section>
          <h2 className="current-home__section-title">Produits populaires</h2>
          <article className="current-home__product">
            <strong>Produit actif</strong>
            <span>La page actuelle affiche les produits configurés dans le catalogue.</span>
          </article>
        </div>
        <nav className="current-home__nav" aria-label="Navigation principale">
          <span>⌂<br />Maison</span><span>▣<br />Investir</span><span>♧<br />Équipe</span><span>●<br />Moi</span>
        </nav>
      </div>
    </main>
  );
}
