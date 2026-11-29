/**
 * Enterprise single sign-on through one OpenID Connect provider (Microsoft
 * Entra ID, Google Workspace, Okta, Keycloak, ...). Configured from the
 * environment so each deployment supplies its own provider; Core hardcodes none.
 *
 *   PAPERCLIP_AUTH_OIDC_ISSUER         issuer URL; discovery is read from
 *                                      <issuer>/.well-known/openid-configuration
 *   PAPERCLIP_AUTH_OIDC_CLIENT_ID      client id registered with the provider
 *   PAPERCLIP_AUTH_OIDC_CLIENT_SECRET  client secret (optional for public clients)
 *   PAPERCLIP_AUTH_OIDC_DISPLAY_NAME   button label, default "Single sign-on"
 *   PAPERCLIP_AUTH_OIDC_SCOPES         space-separated, default "openid email profile"
 *   PAPERCLIP_AUTH_ALLOWED_EMAIL_DOMAINS  comma-separated; when set, only these
 *                                      domains can create accounts (any method)
 */

export const OIDC_SSO_PROVIDER_ID = "sso";

export interface OidcSsoConfig {
  providerId: string;
  displayName: string;
  discoveryUrl: string;
  clientId: string;
  clientSecret: string | undefined;
  scopes: string[];
}

type Env = Record<string, string | undefined>;

function clean(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/** Returns null when SSO is not configured; throws when it is half-configured. */
export function resolveOidcSsoConfig(env: Env = process.env): OidcSsoConfig | null {
  const issuer = clean(env.PAPERCLIP_AUTH_OIDC_ISSUER);
  const clientId = clean(env.PAPERCLIP_AUTH_OIDC_CLIENT_ID);
  if (!issuer && !clientId) return null;
  if (!issuer || !clientId) {
    throw new Error("SSO needs both PAPERCLIP_AUTH_OIDC_ISSUER and PAPERCLIP_AUTH_OIDC_CLIENT_ID.");
  }
  let issuerUrl: URL;
  try {
    issuerUrl = new URL(issuer);
  } catch {
    throw new Error("PAPERCLIP_AUTH_OIDC_ISSUER must be a URL.");
  }
  const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(issuerUrl.hostname);
  if (issuerUrl.protocol !== "https:" && !isLoopback) {
    throw new Error("PAPERCLIP_AUTH_OIDC_ISSUER must use https.");
  }
  const base = issuer.replace(/\/+$/, "");
  return {
    providerId: OIDC_SSO_PROVIDER_ID,
    displayName: clean(env.PAPERCLIP_AUTH_OIDC_DISPLAY_NAME) ?? "Single sign-on",
    discoveryUrl: `${base}/.well-known/openid-configuration`,
    clientId,
    clientSecret: clean(env.PAPERCLIP_AUTH_OIDC_CLIENT_SECRET),
    scopes: (clean(env.PAPERCLIP_AUTH_OIDC_SCOPES) ?? "openid email profile").split(/\s+/),
  };
}

export function resolveAllowedEmailDomains(env: Env = process.env): string[] {
  return (env.PAPERCLIP_AUTH_ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((domain) => domain.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

/** True when no restriction is set, or the email's domain is listed exactly. */
export function isEmailDomainAllowed(email: string | null | undefined, allowedDomains: string[]): boolean {
  if (allowedDomains.length === 0) return true;
  const domain = email?.trim().toLowerCase().split("@").at(-1);
  return Boolean(domain && email?.includes("@") && allowedDomains.includes(domain));
}
