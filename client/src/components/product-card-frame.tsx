import { type ReactNode } from "react";
import { Image as ImageIcon, Star } from "lucide-react";
import type { Product } from "@shared/schema";
import { getProductImageUrl } from "@/lib/product-visuals";
import "@/pages/products.css";

type ProductCardAppearance = Pick<Product, "imageUrl" | "cardColor">;

interface ProductCardFrameProps {
  product: ProductCardAppearance;
  displayName: string;
  details: ReactNode;
  footer: ReactNode;
  catalogLayout?: boolean;
  catalogGradeLabel?: string;
  compact?: boolean;
  onCardClick?: () => void;
  rootTestId?: string;
}

export function formatProductCardAmount(value: number) {
  return Number.isFinite(value)
    ? value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "0.00";
}

export function ProductCardFrame({
  product,
  displayName,
  details,
  footer,
  catalogLayout = false,
  catalogGradeLabel = "Grade",
  compact = false,
  onCardClick,
  rootTestId,
}: ProductCardFrameProps) {
  const imageUrl = getProductImageUrl(product.imageUrl);
  const useCatalogColorTreatment = catalogLayout || compact;

  return (
    <article
      className={`diamant-invest-product-card${catalogLayout ? " is-catalog" : ""}${compact ? " is-order-compact" : ""}${onCardClick ? " is-card-clickable" : ""}`}
      data-card-colored={!!product.cardColor}
      style={product.cardColor ? {
        backgroundColor: useCatalogColorTreatment
          ? `color-mix(in srgb, ${product.cardColor} 14%, #25283a)`
          : `color-mix(in srgb, ${product.cardColor} 38%, #f5f7ff)`,
        borderColor: useCatalogColorTreatment
          ? `color-mix(in srgb, ${product.cardColor} 58%, #3f5a60)`
          : `color-mix(in srgb, ${product.cardColor} 62%, #7885ac)`,
        ...(useCatalogColorTreatment ? {} : {
          borderInlineStartWidth: 5,
          borderInlineStartColor: product.cardColor,
        }),
      } : undefined}
      data-testid={rootTestId}
      onClick={onCardClick}
    >
      <div className={`diamant-invest-product-main${catalogLayout ? " is-catalog" : ""}`}>
        {catalogLayout && (
          <div
            className="diamant-invest-product-visual"
            style={product.cardColor ? { borderColor: `color-mix(in srgb, ${product.cardColor} 65%, #3f5a60)` } : undefined}
          >
            {imageUrl ? (
              <img src={imageUrl} alt={displayName} loading="lazy" />
            ) : (
              <div className="flex h-full items-center justify-center text-white/55" aria-label="Aucune image configurée">
                <ImageIcon size={30} aria-hidden="true" />
              </div>
            )}
          </div>
        )}
        <div className="diamant-invest-product-copy">
          <div className="diamant-invest-product-title-row">
            {catalogLayout ? (
              <div className="diamant-invest-product-grade">
                <span>{catalogGradeLabel}</span>
                <h3>
                  <span className="diamant-invest-product-name">{displayName}</span>
                  <Star size={15} fill="currentColor" aria-hidden="true" />
                </h3>
              </div>
            ) : (
              <h3>{displayName}</h3>
            )}
            {catalogLayout && (
              <div className="diamant-invest-product-catalog-action">{footer}</div>
            )}
          </div>
          <dl>{details}</dl>
        </div>
        {!catalogLayout && (
          <div
            className="diamant-invest-product-visual"
            style={product.cardColor ? { borderColor: `color-mix(in srgb, ${product.cardColor} 65%, #7784aa)` } : undefined}
          >
            {imageUrl ? (
              <img src={imageUrl} alt={displayName} loading="lazy" />
            ) : (
              <div className="flex h-full items-center justify-center text-[#42668b]" aria-label="Aucune image configurée">
                <ImageIcon size={34} aria-hidden="true" />
              </div>
            )}
            <span>Axiom</span>
          </div>
        )}
      </div>
      {!catalogLayout && <div className="diamant-invest-product-footer">{footer}</div>}
    </article>
  );
}
