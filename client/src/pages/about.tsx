import { ChevronLeft } from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/lib/i18n";
import { FloatingSupport } from "@/components/floating-support";
import {
  AXIOM_PRESENTATION,
  DEFAULT_AXIOM_PRESENTATION_CONTENT,
  parseAxiomPresentationContent,
  type AxiomPresentationAccent,
  type AxiomPresentationBlock,
  type AxiomPresentationContent,
} from "@/lib/axiom-presentation";
import "./axiom-presentation.css";

const ACCENT_CLASS: Record<AxiomPresentationAccent, string> = {
  cyan: "axiom-presentation-accent--cyan",
  lime: "axiom-presentation-accent--lime",
  blue: "axiom-presentation-accent--blue",
};

function PresentationBlock({ block }: { block: AxiomPresentationBlock }) {
  if (block.type === "divider") {
    return <hr className="axiom-presentation-divider" />;
  }

  if (block.type === "image") {
    if (!block.url) return null;
    return (
      <figure className="axiom-presentation-image">
        <img
          src={block.url}
          alt={block.caption || "Image de présentation Axiom"}
          loading="lazy"
        />
        {block.caption && <figcaption>{block.caption}</figcaption>}
      </figure>
    );
  }

  if (block.type === "heading") {
    return (
      <h3 className={`axiom-presentation-section-title ${ACCENT_CLASS[block.accent]}`}>
        {block.title}
      </h3>
    );
  }

  if (block.type === "benefit") {
    return (
      <section className="axiom-presentation-benefit">
        <h3 className={`axiom-presentation-section-title ${ACCENT_CLASS[block.accent]}`}>
          {block.title}
        </h3>
        {block.text && <p>{block.text}</p>}
      </section>
    );
  }

  return (
    <p className={block.type === "lead" ? "axiom-presentation-lead" : undefined}>
      {block.text}
    </p>
  );
}

export default function AboutPage() {
  const { lang } = useI18n();
  const { data: savedContent } = useQuery<AxiomPresentationContent>({
    queryKey: ["/api/axiom-presentation"],
  });
  const copy = AXIOM_PRESENTATION[lang];
  const content = parseAxiomPresentationContent(
    savedContent ?? DEFAULT_AXIOM_PRESENTATION_CONTENT,
  )[lang];

  return (
    <main
      className="ielp-home-page axiom-home-page axiom-presentation-page"
      lang={lang}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      <div className="ielp-home-shell axiom-home-shell axiom-presentation-shell">
        <header className="axiom-presentation-header">
          <Link
            href="/"
            className="axiom-presentation-back"
            aria-label={copy.backLabel}
          >
            <ChevronLeft
              size={22}
              aria-hidden="true"
              className={lang === "ar" ? "rotate-180" : undefined}
            />
          </Link>
          <span className="axiom-presentation-header-title">{content.pageTitle}</span>
          <span className="axiom-presentation-header-spacer" aria-hidden="true" />
        </header>

        <article className="axiom-presentation-content">
          <section className="axiom-presentation-card" aria-label={content.pageTitle}>
            <h1>{content.pageTitle}</h1>
            <div className="axiom-presentation-copy">
              {content.blocks.map((block) => (
                <PresentationBlock key={block.id} block={block} />
              ))}
            </div>
          </section>
        </article>
      </div>
      <FloatingSupport placement="home" />
    </main>
  );
}
