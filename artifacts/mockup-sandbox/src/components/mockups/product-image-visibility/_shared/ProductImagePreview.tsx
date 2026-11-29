const productImage = "/__mockup/images/diamant-product-bike-card.jpg";

export function ProductImagePreview({ clearer = false }: { clearer?: boolean }) {
  return (
    <main className={`product-image-preview${clearer ? " is-clearer" : ""}`}>
      <div className="product-image-preview__content">
        <p className="product-image-preview__heading">Axiom · Visibilité des images</p>

        <section className="product-image-preview__section">
          <h2>Catalogue des produits</h2>
          <article className="diamant-invest-product-card product-image-preview__card is-catalog">
            <div className="diamant-invest-product-main is-catalog">
              <div className="diamant-invest-product-visual">
                <img src={productImage} alt="Produit Axiom du catalogue" />
              </div>
              <div className="product-image-preview__copy">
                <div className="product-image-preview__title">
                  <span className="product-image-preview__grade">
                    <small>Grade</small>
                    LEVEL G1 ★
                  </span>
                  <button className="product-image-preview__buy" type="button">Buy</button>
                </div>
                <dl className="product-image-preview__details">
                  <div><dt>Duration</dt><dd>360 days</dd></div>
                  <div><dt>Daily benefit</dt><dd>0.25 <small>USDT</small></dd></div>
                  <div><dt>Price</dt><dd>10.00 <small>USDT</small></dd></div>
                </dl>
              </div>
            </div>
          </article>
        </section>

        <section className="product-image-preview__section">
          <h2>Acquisitions</h2>
          <article className="diamant-invest-product-card product-image-preview__card is-order-compact">
            <div className="diamant-invest-product-main">
              <div className="product-image-preview__copy">
                <div className="product-image-preview__title">LEVEL G1</div>
                <dl className="product-image-preview__details">
                  <div><dt>Daily revenue</dt><dd>0.25 <small>USDT</small></dd></div>
                  <div><dt>Total revenue</dt><dd>90.00 <small>USDT</small></dd></div>
                  <div><dt>Days remaining</dt><dd>360 days</dd></div>
                  <div><dt>Purchased</dt><dd>29/11/2026</dd></div>
                </dl>
              </div>
              <div className="diamant-invest-product-visual">
                <img src={productImage} alt="Produit Axiom acheté" />
                <span className="product-image-preview__brand">AXIOM</span>
              </div>
            </div>
            <p className="product-image-preview__status">Active · Collectible every 24 h</p>
          </article>
        </section>
      </div>
    </main>
  );
}
