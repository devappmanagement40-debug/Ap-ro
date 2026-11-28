import { CheckCircle2, ChevronDown, Globe, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LANGUAGES, useI18n, type Lang } from "@/lib/i18n";
import "./language-picker.css";

interface LanguagePickerProps {
  global?: boolean;
  variant?: "default" | "auth" | "home";
}

export function LanguagePicker({ global = false, variant = "default" }: LanguagePickerProps) {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const selectedLanguage = LANGUAGES.find((language) => language.code === lang) ?? LANGUAGES[0];
  const selectedLabel = lang === "fr" ? "sélectionné" : lang === "ar" ? "محدد" : lang === "zh" ? "已选" : "selected";
  const searchCopy: Record<Lang, { placeholder: string; empty: string }> = {
    fr: { placeholder: "Rechercher une langue", empty: "Aucune langue trouvée" },
    en: { placeholder: "Search languages", empty: "No languages found" },
    ar: { placeholder: "ابحث عن لغة", empty: "لم يتم العثور على لغة" },
    zh: { placeholder: "搜索语言", empty: "未找到语言" },
  };
  const languageOrder: Lang[] = ["en", "ar", "zh", "fr"];
  const displayedLanguages = [...LANGUAGES].sort(
    (a, b) => languageOrder.indexOf(a.code) - languageOrder.indexOf(b.code),
  );
  const normalizedSearch = search
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
  const filteredLanguages = displayedLanguages.filter((language) =>
    [language.nativeName, language.label, language.code].some((value) =>
      value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().includes(normalizedSearch),
    ),
  );

  const close = useCallback(() => {
    setOpen(false);
    setSearch("");
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener("keydown", closeOnEscape);
    requestAnimationFrame(() => panelRef.current?.focus());
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [close, open]);

  const openPicker = () => {
    setSearch("");
    setOpen(true);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openPicker}
        aria-label={t.languageLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="language-picker-dialog"
        className={`flex items-center justify-center ${variant === "auth" ? "gap-1" : variant === "home" ? "gap-2" : "gap-0.5"} ${global ? "fixed z-[60]" : ""}`}
        style={variant === "auth"
          ? {
              position: "absolute",
              zIndex: 60,
              top: 2,
              right: 10,
              width: 36,
              height: 36,
              padding: 4,
              borderRadius: 8,
              color: "#16cfa1",
              background: "transparent",
              border: "none",
              boxShadow: "none",
            }
          : variant === "home"
          ? {
              position: "relative",
              width: 36,
              height: 36,
              padding: 4,
              borderRadius: 8,
              color: "#16cfa1",
              background: "transparent",
              border: "none",
              boxShadow: "none",
            }
          : global
          ? {
              top: 12,
              right: "max(12px, calc((100vw - 480px) / 2 + 16px))",
              minWidth: 48,
              height: 42,
              padding: "0 7px",
              borderRadius: 999,
              background: "rgba(255,255,255,.94)",
              border: "1px solid rgba(0,0,0,.09)",
              boxShadow: "0 4px 14px rgba(0,0,0,.18)",
            }
          : {
              width: 42,
              height: 42,
              borderRadius: 999,
              background: "rgba(255,255,255,.94)",
              border: "1px solid rgba(0,0,0,.09)",
            }}
      >
        {variant !== "default" ? (
            <Globe
              size={28}
              color="#16cfa1"
              strokeWidth={2.1}
              aria-hidden="true"
            />
        ) : (
          <>
            <span aria-hidden="true" className="text-[19px] leading-none">{selectedLanguage.flag}</span>
            <ChevronDown size={14} color="#087a38" strokeWidth={2.4} />
          </>
        )}
      </button>

      {open && createPortal(
        <div
          className="language-picker-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div
            ref={panelRef}
            id="language-picker-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={t.languageLabel}
            tabIndex={-1}
            onKeyDown={(event) => {
              if (event.key !== "Tab") return;
              const focusable = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(
                "input:not([disabled]), button:not([disabled])",
              ) || [],
              );
              if (!focusable.length) return;
              const first = focusable[0];
              const last = focusable[focusable.length - 1];
              if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
                event.preventDefault();
                last.focus();
              } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panelRef.current)) {
                event.preventDefault();
                first.focus();
              }
            }}
            className="language-picker-sheet"
          >
            <label className="language-picker-search">
              <Search size={19} strokeWidth={2.2} aria-hidden="true" />
              <span className="sr-only">{searchCopy[lang].placeholder}</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={searchCopy[lang].placeholder}
                aria-label={searchCopy[lang].placeholder}
                dir={lang === "ar" ? "rtl" : "auto"}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <div className="language-picker-grid" role="listbox" aria-label={t.languageLabel}>
              {filteredLanguages.map((language, index) => {
                const isSelected = language.code === lang;
                return (
                  <button
                    key={language.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setLang(language.code as Lang);
                      close();
                    }}
                    className={`language-picker-option${isSelected ? " is-selected" : ""}`}
                    style={filteredLanguages.length === 4 && index === 3 ? { gridColumn: "2" } : undefined}
                    data-testid={`language-option-${language.code}`}
                  >
                    <span className="language-picker-option-name" dir="auto">{language.nativeName}</span>
                    {isSelected && (
                      <CheckCircle2
                        className="language-picker-check"
                        size={19}
                        strokeWidth={2.2}
                        aria-label={`${language.nativeName} ${selectedLabel}`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            {!filteredLanguages.length && (
              <p className="language-picker-empty" role="status">{searchCopy[lang].empty}</p>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
