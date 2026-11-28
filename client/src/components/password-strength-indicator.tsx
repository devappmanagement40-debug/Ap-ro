import { getPasswordStrength } from "@shared/password-strength";
import { useI18n, type Lang } from "@/lib/i18n";

const STRENGTH_COPY: Record<Lang, {
  weak: string;
  medium: string;
  strong: string;
  minimum: string;
}> = {
  fr: { weak: "Faible", medium: "Moyen", strong: "Fort", minimum: "8 caractères minimum" },
  en: { weak: "Weak", medium: "Medium", strong: "Strong", minimum: "At least 8 characters" },
  ar: { weak: "ضعيف", medium: "متوسط", strong: "قوي", minimum: "8 أحرف على الأقل" },
  zh: { weak: "弱", medium: "中", strong: "强", minimum: "至少 8 个字符" },
};

const COLOR_CLASSES = {
  weak: "bg-red-500",
  medium: "bg-yellow-400",
  strong: "bg-green-500",
} as const;

export function PasswordStrengthIndicator({ value }: { value: string }) {
  const { lang } = useI18n();
  if (!value) return null;

  const strength = getPasswordStrength(value);
  const copy = STRENGTH_COPY[lang];
  const status = strength.category === "empty" ? copy.weak : copy[strength.category];

  return (
    <div className="mt-1.5 flex w-fit items-center gap-1.5" data-testid="password-strength">
      <div
        className="flex gap-1"
        role="meter"
        aria-label={`${status}. ${copy.minimum}`}
        aria-valuemin={0}
        aria-valuemax={3}
        aria-valuenow={strength.level}
        aria-valuetext={`${status}. ${copy.minimum}`}
        data-strength={strength.category}
      >
        {[0, 1, 2].map((index) => {
          const active = index < strength.level;
          return (
            <span
              key={index}
              className={`h-1 w-5 rounded-full ${
                active ? COLOR_CLASSES[strength.category === "empty" ? "weak" : strength.category] : "bg-gray-300"
              }`}
              aria-hidden="true"
            />
          );
        })}
      </div>
      <span className="sr-only">{copy.minimum}</span>
    </div>
  );
}
