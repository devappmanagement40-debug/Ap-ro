import type { ReactNode } from "react";
import { Clock3, Loader2, PackageCheck } from "lucide-react";
import type { Product } from "@shared/schema";
import { ProductCardFrame } from "@/components/product-card-frame";
import { localeForLang, useI18n } from "@/lib/i18n";
import {
  formatProductCollectionCountdown,
  PRODUCT_EARNINGS_COLLECTION_COPY,
} from "@/components/product-earnings-collection";

export interface ProductOrderCardDetail {
  label: string;
  value: ReactNode;
  className?: string;
}

interface ProductOrderCardProps {
  product: Pick<Product, "imageUrl" | "cardColor">;
  displayName: string;
  details: ProductOrderCardDetail[];
  statusLabel: string;
  active: boolean;
  rootTestId?: string;
  collection?: {
    amount: number;
    canCollect: boolean;
    nextCollectionAt: string | null;
    now: number;
    isCollecting: boolean;
    isBusy: boolean;
    onCollect: () => void;
  };
}

export function ProductOrderCard({
  product,
  displayName,
  details,
  statusLabel,
  active,
  rootTestId,
  collection,
}: ProductOrderCardProps) {
  const { lang } = useI18n();
  const collectionCopy = PRODUCT_EARNINGS_COLLECTION_COPY[lang];
  const nextCollectionTime = collection?.nextCollectionAt
    ? new Date(collection.nextCollectionAt).getTime()
    : Number.NaN;
  const canCollect = !!collection?.canCollect;

  return (
    <ProductCardFrame
      product={product}
      displayName={displayName}
      compact
      rootTestId={rootTestId}
      details={details.map((detail) => (
        <div className={detail.className} key={detail.label}>
          <dt>{detail.label}</dt>
          <dd>{detail.value}</dd>
        </div>
      ))}
      footer={
        <div className="diamant-order-card-footer">
          <div className="diamant-order-card-status-row">
            <span
              className={`diamant-order-status${active ? "" : " is-complete"}`}
              role="status"
            >
              {statusLabel}
            </span>
          </div>
          {collection && (
            <div className="diamant-order-collection" data-testid={`order-collection-${rootTestId ?? "item"}`}>
              <div className="diamant-order-collection__details">
                <p className="diamant-order-collection__amount">
                  {canCollect ? collectionCopy.available : collectionCopy.daily}
                  <strong>USDT {collection.amount.toLocaleString(localeForLang(lang), {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}</strong>
                </p>
                {canCollect ? (
                  <p className="diamant-order-collection__timer is-ready" role="status">
                    <PackageCheck size={14} aria-hidden="true" />
                    {collectionCopy.available}
                  </p>
                ) : Number.isFinite(nextCollectionTime) ? (
                  <p className="diamant-order-collection__timer" role="status">
                    <Clock3 size={14} aria-hidden="true" />
                    {collectionCopy.nextCollection}: {formatProductCollectionCountdown(
                      nextCollectionTime - (collection?.now ?? 0),
                      localeForLang(lang),
                    )}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={collection.onCollect}
                disabled={!canCollect || collection.isBusy}
                className="diamant-order-collect-button"
                data-testid={`button-collect-order-${rootTestId ?? "item"}`}
              >
                {collection.isCollecting && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                {collection.isCollecting ? collectionCopy.collecting : collectionCopy.collect}
              </button>
            </div>
          )}
        </div>
      }
    />
  );
}
