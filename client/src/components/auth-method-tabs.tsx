export type AuthMethod = "email" | "phone";

interface AuthMethodTabsProps {
  value: AuthMethod;
  onChange: (value: AuthMethod) => void;
  emailLabel: string;
  phoneLabel: string;
  groupLabel: string;
}

export function AuthMethodTabs({
  value,
  onChange,
  emailLabel,
  phoneLabel,
  groupLabel,
}: AuthMethodTabsProps) {
  return (
    <div className="auth-method-tabs" role="group" aria-label={groupLabel}>
      <button
        type="button"
        aria-pressed={value === "email"}
        className="auth-method-tab"
        data-testid="auth-method-email"
        onClick={() => onChange("email")}
      >
        {emailLabel}
      </button>
      <button
        type="button"
        aria-pressed={value === "phone"}
        className="auth-method-tab"
        data-testid="auth-method-phone"
        onClick={() => onChange("phone")}
      >
        {phoneLabel}
      </button>
    </div>
  );
}
