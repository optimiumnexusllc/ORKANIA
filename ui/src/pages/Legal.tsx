// Plain router Link: legal pages are instance-wide, never company-prefixed.
import { Link, useParams, useSearchParams } from "react-router-dom";
import { MarkdownBody } from "../components/MarkdownBody";
import { PaperclipLockup } from "../components/PaperclipLockup";

// Legal documents live in the repository's legal/ folder (one source of truth)
// and are bundled as raw markdown.
const SOURCES = import.meta.glob<string>("../../../legal/{en,fr}/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

export const LEGAL_DOCUMENTS = [
  { slug: "terms", en: "Terms of Service", fr: "Conditions d'utilisation" },
  { slug: "privacy", en: "Privacy Policy", fr: "Confidentialité" },
  { slug: "dpa", en: "Data Processing Agreement", fr: "Traitement des données" },
  { slug: "international", en: "International Addendum", fr: "Addendum international" },
  { slug: "subprocessors", en: "Sub-processors", fr: "Sous-traitants" },
  { slug: "acceptable-use", en: "Acceptable Use", fr: "Usage acceptable" },
  { slug: "cookies", en: "Cookies", fr: "Cookies" },
  { slug: "legal-notice", en: "Legal Notice", fr: "Mentions légales" },
] as const;

type Lang = "en" | "fr";

function pickLang(param: string | null): Lang {
  if (param === "en" || param === "fr") return param;
  return typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("fr") ? "fr" : "en";
}

/** Point the documents' relative links (`privacy.md`) at the in-app routes. */
function withAppLinks(markdown: string, lang: Lang) {
  return markdown.replace(/\]\(([a-z-]+)\.md\)/g, `](/legal/$1?lang=${lang})`);
}

export function legalHref(slug: string, lang?: Lang) {
  return lang ? `/legal/${slug}?lang=${lang}` : `/legal/${slug}`;
}

export function LegalPage() {
  const { doc = "terms" } = useParams();
  const [searchParams] = useSearchParams();
  const lang = pickLang(searchParams.get("lang"));
  const source = SOURCES[`../../../legal/${lang}/${doc}.md`];

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" aria-label="ORKANIA home">
            <PaperclipLockup className="h-6 w-auto text-foreground" />
          </Link>
          <nav className="flex gap-3 text-sm" aria-label="Language">
            {(["fr", "en"] as const).map((code) => (
              <Link
                key={code}
                to={legalHref(doc, code)}
                aria-current={code === lang ? "true" : undefined}
                className={code === lang ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}
              >
                {code.toUpperCase()}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <div className="mx-auto grid max-w-5xl gap-8 px-6 py-8 md:grid-cols-[200px_1fr]">
        <nav aria-label={lang === "fr" ? "Documents juridiques" : "Legal documents"}>
          <ul className="space-y-1 text-sm">
            {LEGAL_DOCUMENTS.map((entry) => (
              <li key={entry.slug}>
                <Link
                  to={legalHref(entry.slug, lang)}
                  aria-current={entry.slug === doc ? "page" : undefined}
                  className={
                    entry.slug === doc
                      ? "block rounded-md bg-accent px-2 py-1 font-medium text-accent-foreground"
                      : "block rounded-md px-2 py-1 text-muted-foreground hover:text-foreground"
                  }
                >
                  {entry[lang]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <article>
          {source ? (
            <MarkdownBody linkIssueReferences={false}>{withAppLinks(source, lang)}</MarkdownBody>
          ) : (
            <p className="text-sm text-muted-foreground">
              {lang === "fr" ? "Document introuvable." : "Document not found."}
            </p>
          )}
        </article>
      </div>
    </div>
  );
}
