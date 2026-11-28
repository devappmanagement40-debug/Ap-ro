import { useLocation } from "wouter";
import type { Lang } from "@/lib/i18n";
import "./balance-action-card.css";

export interface BalanceActionCardProps {
  totalBalance: number;
  depositBalance: number;
  lang: Lang;
  labels: {
    totalBalance: string;
    depositBalance: string;
    deposit: string;
    withdraw: string;
    actionsLabel: string;
  };
  testIdPrefix: string;
  className?: string;
}

export function BalanceActionCard({
  totalBalance,
  depositBalance,
  lang,
  labels,
  testIdPrefix,
  className = "",
}: BalanceActionCardProps) {
  const [, navigate] = useLocation();
  const formatBalance = (value: number) =>
    (Number.isFinite(value) ? value : 0).toLocaleString(lang, {
      maximumFractionDigits: 8,
    });

  return (
    <section
      className={`axiom-balance-card ${className}`.trim()}
      aria-label={labels.totalBalance}
    >
      <div className="axiom-balance-card__stat axiom-balance-card__stat--total">
        <strong>{formatBalance(totalBalance)}</strong>
        <span>{labels.totalBalance}</span>
      </div>
      <div className="axiom-balance-card__stat axiom-balance-card__stat--deposit">
        <strong>{formatBalance(depositBalance)}</strong>
        <span>{labels.depositBalance}</span>
      </div>
      <nav className="axiom-balance-card__actions" aria-label={labels.actionsLabel}>
        <button
          type="button"
          className="axiom-balance-card__action axiom-balance-card__action--deposit"
          onClick={() => navigate("/deposit")}
          data-testid={`${testIdPrefix}-shortcut-deposit`}
        >
          {labels.deposit}
        </button>
        <button
          type="button"
          className="axiom-balance-card__action axiom-balance-card__action--withdraw"
          onClick={() => navigate("/withdrawal")}
          data-testid={`${testIdPrefix}-shortcut-withdrawal`}
        >
          {labels.withdraw}
        </button>
      </nav>
    </section>
  );
}
