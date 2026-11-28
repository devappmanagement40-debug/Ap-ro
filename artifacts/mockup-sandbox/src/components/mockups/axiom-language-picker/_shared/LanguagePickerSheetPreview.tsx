import { CheckCircle2, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { LANGUAGES, useI18n, type Lang } from "./PreviewSupport";

const pickerOrder: Lang[] = ["en", "ar", "zh", "fr"];

export function LanguagePickerSheetPreview() {
  const { lang, setLang, t } = useI18n();
  const [search, setSearch] = useState("");
  const labels: Record<Lang, { search: string; empty: string }> = {
    fr: { search: "Rechercher une langue", empty: "Aucune langue trouvée" },
    en: { search: "Search languages", empty: "No languages found" },
    ar: { search: "ابحث عن لغة", empty: "لم يتم العثور على لغة" },
    zh: { search: "搜索语言", empty: "未找到语言" },
  };
  const options = useMemo(() => {
    const normalized = search
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase();
    return [...LANGUAGES]
      .sort((a, b) => pickerOrder.indexOf(a.code) - pickerOrder.indexOf(b.code))
      .filter((language) =>
        [language.nativeName, language.label, language.code].some((value) =>
          value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().includes(normalized),
        ),
      );
  }, [search]);

  return (
    <div className="language-picker-overlay" aria-hidden="false">
      <section
        id="language-picker-dialog"
        className="language-picker-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t.languageLabel}
      >
        <label className="language-picker-search">
          <Search size={19} strokeWidth={2.2} aria-hidden="true" />
          <span className="sr-only">{labels[lang].search}</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={labels[lang].search}
            aria-label={labels[lang].search}
            dir={lang === "ar" ? "rtl" : "auto"}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <div className="language-picker-grid" role="listbox" aria-label={t.languageLabel}>
          {options.map((language, index) => {
            const isSelected = language.code === lang;
            return (
              <button
                key={language.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`language-picker-option${isSelected ? " is-selected" : ""}`}
                style={options.length === 4 && index === 3 ? { gridColumn: "2" } : undefined}
                onClick={() => setLang(language.code)}
              >
                <span className="language-picker-option-name" dir="auto">{language.nativeName}</span>
                {isSelected && <CheckCircle2 className="language-picker-check" size={19} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        {!options.length && <p className="language-picker-empty" role="status">{labels[lang].empty}</p>}
      </section>
    </div>
  );
}
