interface DiamantBrandProps {
  variant?: "on-dark" | "on-light";
  markSize?: number;
  className?: string;
  showWordmark?: boolean;
}

export function DiamantBrand({
  variant = "on-dark",
  markSize = 24,
  className = "",
  showWordmark = true,
}: DiamantBrandProps) {
  const wordmarkColor = variant === "on-dark" ? "#ffffff" : "#191c27";

  return (
    <span
      className={`inline-flex items-center justify-center gap-2 ${className}`.trim()}
      role="img"
      aria-label="Axiom Group"
    >
      <img
        src="/axiom-group-favicon-192.png"
        alt=""
        aria-hidden="true"
        width={markSize}
        height={markSize}
        className="shrink-0 object-contain"
      />
      {showWordmark && (
        <span
          className="font-bold uppercase tracking-[0.16em]"
          style={{ color: wordmarkColor }}
        >
          Axiom
        </span>
      )}
    </span>
  );
}