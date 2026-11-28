export const MIN_PASSWORD_LENGTH = 8;
const LETTER_PATTERN = new RegExp("\\p{L}", "u");
const NUMBER_PATTERN = new RegExp("\\p{N}", "u");
const SPECIAL_CHARACTER_PATTERN = new RegExp("[^\\p{L}\\p{N}\\s]", "u");

export type PasswordStrength = {
  level: 0 | 1 | 2 | 3;
  category: "empty" | "weak" | "medium" | "strong";
  meetsMinimum: boolean;
};

export function hasMinimumPasswordLength(value: string): boolean {
  return Array.from(value).length >= MIN_PASSWORD_LENGTH;
}

export function getPasswordStrength(value: string): PasswordStrength {
  if (!value) return { level: 0, category: "empty", meetsMinimum: false };

  const meetsMinimum = hasMinimumPasswordLength(value);
  if (!meetsMinimum) return { level: 1, category: "weak", meetsMinimum };

  const hasLetter = LETTER_PATTERN.test(value);
  const hasNumber = NUMBER_PATTERN.test(value);
  const hasSpecial = SPECIAL_CHARACTER_PATTERN.test(value);

  if (hasSpecial && (hasLetter || hasNumber)) {
    return { level: 3, category: "strong", meetsMinimum };
  }
  if (hasLetter && hasNumber) {
    return { level: 2, category: "medium", meetsMinimum };
  }
  return { level: 1, category: "weak", meetsMinimum };
}
