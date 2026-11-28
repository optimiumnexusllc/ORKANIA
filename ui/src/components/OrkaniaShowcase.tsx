import { PaperclipMark } from "./PaperclipLockup";

const DOMAINS = [
  "Banking",
  "EU Compliance",
  "Accounting",
  "E-commerce",
  "Real Estate",
  "Insurance Claims",
  "Clinic Admin",
  "Revenue",
  "Talent",
  "Customer Support",
  "Engineering",
  "Content",
];

const PILLARS = [
  { title: "Org charts for agents", body: "Hire agents into roles, wire reporting lines, delegate like a real company." },
  { title: "Governed by design", body: "Approval gates, budgets that hard-stop, and a full activity trail." },
  { title: "Any model, anywhere", body: "Cloud providers or your own on-premise models. Your data stays home." },
];

/** Brand panel for entry surfaces: what ORKANIA is, in one glance. */
export function OrkaniaShowcase() {
  return (
    <div className="orkania-aurora relative flex h-full flex-col justify-center overflow-hidden border-l border-border px-12 py-16">
      <div className="orkania-orbit pointer-events-none absolute -right-24 -top-24 size-96 opacity-25" aria-hidden="true">
        <PaperclipMark decorative className="size-full" />
      </div>
      <div className="relative max-w-lg">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">The AI Workforce OS</p>
        <h2 className="mt-3 text-4xl font-semibold leading-tight">
          Run your company with <span className="brand-gradient-text">teams of AI agents</span>.
        </h2>
        <p className="mt-4 text-base text-muted-foreground">
          Ready-made teams for every domain. Humans stay in charge of every decision that matters.
        </p>
        <ul className="mt-8 flex flex-wrap gap-2" aria-label="Domains">
          {DOMAINS.map((domain, index) => (
            <li
              key={domain}
              className="orkania-chip rounded-full border border-border bg-card/60 px-3 py-1 text-xs font-medium backdrop-blur"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              {domain}
            </li>
          ))}
        </ul>
        <div className="mt-10 grid gap-4">
          {PILLARS.map((pillar) => (
            <div key={pillar.title} className="rounded-xl border border-border bg-card/50 p-4 backdrop-blur">
              <p className="text-sm font-semibold">{pillar.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{pillar.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
