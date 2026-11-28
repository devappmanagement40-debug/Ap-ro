import { Loader2 } from "lucide-react";
import type { Product } from "@shared/schema";
import type { ProductCardCopy } from "@/lib/product-card-copy";
import { formatProductCardAmount, ProductCardFrame } from "@/components/product-card-frame";

interface ProductCatalogCardProps {
  product: Product;
  displayName: string;
  labels: ProductCardCopy;
  actionLabel: string;
  onAction: () => void;
  onCardClick?: () => void;
  actionStatusLabel?: string;
  actionAriaLabel?: string;
  disabled?: boolean;
  blocked?: boolean;
  pending?: boolean;
  rootTestId?: string;
  actionTestId?: string;
}

export function ProductCatalogCard({
  product,
  displayName,
  labels,
  actionLabel,
  onAction,
  onCardClick,
  actionStatusLabel,
  actionAriaLabel,
  disabled = false,
  blocked = false,
  pending = false,
  rootTestId,
  actionTestId,
}: ProductCatalogCardProps) {
  const isConfiguredForUsdt = product.currency === "USDT";

  return (
    <ProductCardFrame
      product={product}
      displayName={displayName}
      catalogLayout
      catalogGradeLabel={labels.grade}
      onCardClick={onCardClick}
      rootTestId={rootTestId}
      details={
        <>
          <div><dt>{labels.term}</dt><dd>{product.cycleDays} {labels.days}</dd></div>
          <div><dt>{labels.daily}</dt><dd>{isConfiguredForUsdt ? <>{formatProductCardAmount(Number(product.dailyEarnings))} <small>USDT</small></> : "—"}</dd></div>
          <div><dt>{labels.priceLabel}</dt><dd>{isConfiguredForUsdt ? <>{formatProductCardAmount(Number(product.price))} <small>USDT</small></> : "—"}</dd></div>
        </>
      }
      footer={
        <>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onAction();
          }}
          disabled={disabled}
          className={`diamant-invest-buy${blocked ? " is-disabled" : ""}`}
          aria-label={actionAriaLabel || `${actionLabel}: ${displayName}`}
          data-testid={actionTestId}
        >
          {pending
            ? <Loader2 size={19} className="animate-spin" />
            : actionStatusLabel || actionLabel}
        </button>
        </>
      }
    />
  );
}
