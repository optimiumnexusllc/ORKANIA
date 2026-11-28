import { useId, type SVGProps } from "react";

interface PaperclipLockupProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  decorative?: boolean;
  title?: string;
}

/**
 * ORKANIA mark: an orchestration ring with three agent nodes wired to a
 * central coordinator. The gradient comes from the brand tokens
 * (--brand-from / --brand-to) so it follows light and dark themes.
 * Component names are kept from upstream so existing imports keep working.
 */
function MarkShapes({ gradientId }: { gradientId: string }) {
  const stroke = `url(#${gradientId})`;
  return (
    <>
      <defs>
        <linearGradient id={gradientId} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--brand-from, #7c5cff)" />
          <stop offset="1" stopColor="var(--brand-to, #22d3ee)" />
        </linearGradient>
      </defs>
      <path
        d="M12 3.2a8.8 8.8 0 1 1-7.62 4.4"
        fill="none"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M12 12 12 3.2M12 12l7.62 4.4M12 12l-7.62 4.4" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
      <circle cx="12" cy="3.2" r="2.1" fill={stroke} />
      <circle cx="19.62" cy="16.4" r="2.1" fill={stroke} />
      <circle cx="4.38" cy="16.4" r="2.1" fill={stroke} />
      <circle cx="12" cy="12" r="2.9" fill={stroke} />
    </>
  );
}

/** Full lockup: mark plus ORKANIA wordmark. Size it with a height class (`h-6 w-auto`). */
export function PaperclipLockup({
  decorative = false,
  title = "ORKANIA",
  className,
  ...rest
}: PaperclipLockupProps) {
  const gradientId = `ork-${useId().replace(/:/g, "")}`;
  return (
    <svg
      {...rest}
      className={className}
      viewBox="0 0 118 24"
      fill="currentColor"
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : title}
      focusable="false"
    >
      <MarkShapes gradientId={gradientId} />
      <text
        x="31"
        y="17.4"
        fontFamily="var(--font-display, 'Space Grotesk Variable', 'InterVariable', sans-serif)"
        fontSize="15.5"
        fontWeight="700"
        letterSpacing="2.2"
      >
        ORKANIA
      </text>
    </svg>
  );
}

/** The mark alone, square. */
export function PaperclipMark({
  decorative = false,
  title = "ORKANIA",
  className,
  ...rest
}: PaperclipLockupProps) {
  const gradientId = `ork-${useId().replace(/:/g, "")}`;
  return (
    <svg
      {...rest}
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : title}
      focusable="false"
    >
      <MarkShapes gradientId={gradientId} />
    </svg>
  );
}
