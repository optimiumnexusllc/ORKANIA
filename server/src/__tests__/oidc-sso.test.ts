import { describe, expect, it } from "vitest";
import {
  isEmailDomainAllowed,
  resolveAllowedEmailDomains,
  resolveOidcSsoConfig,
} from "../auth/oidc-sso.js";
import { buildOidcSsoPlugin } from "../auth/better-auth.js";

describe("OIDC SSO configuration", () => {
  it("is off when nothing is set", () => {
    expect(resolveOidcSsoConfig({})).toBeNull();
  });

  it("refuses a half-configured or insecure provider", () => {
    expect(() => resolveOidcSsoConfig({ PAPERCLIP_AUTH_OIDC_ISSUER: "https://login.example.com" })).toThrow(/CLIENT_ID/);
    expect(() => resolveOidcSsoConfig({ PAPERCLIP_AUTH_OIDC_CLIENT_ID: "abc" })).toThrow(/ISSUER/);
    expect(() => resolveOidcSsoConfig({ PAPERCLIP_AUTH_OIDC_ISSUER: "http://idp.example.com", PAPERCLIP_AUTH_OIDC_CLIENT_ID: "abc" }))
      .toThrow(/https/);
  });

  it("derives discovery from the issuer and applies defaults", () => {
    expect(resolveOidcSsoConfig({
      PAPERCLIP_AUTH_OIDC_ISSUER: "https://login.microsoftonline.com/tenant-id/v2.0/",
      PAPERCLIP_AUTH_OIDC_CLIENT_ID: "client",
      PAPERCLIP_AUTH_OIDC_CLIENT_SECRET: " secret ",
    })).toEqual({
      providerId: "sso",
      displayName: "Single sign-on",
      discoveryUrl: "https://login.microsoftonline.com/tenant-id/v2.0/.well-known/openid-configuration",
      clientId: "client",
      clientSecret: "secret",
      scopes: ["openid", "email", "profile"],
    });
  });

  it("allows a loopback issuer over http for local testing", () => {
    expect(resolveOidcSsoConfig({
      PAPERCLIP_AUTH_OIDC_ISSUER: "http://localhost:9000",
      PAPERCLIP_AUTH_OIDC_CLIENT_ID: "client",
      PAPERCLIP_AUTH_OIDC_DISPLAY_NAME: "Okta",
    })?.displayName).toBe("Okta");
  });

  it("builds a generic OAuth plugin", () => {
    const plugin = buildOidcSsoPlugin(resolveOidcSsoConfig({
      PAPERCLIP_AUTH_OIDC_ISSUER: "https://idp.example.com",
      PAPERCLIP_AUTH_OIDC_CLIENT_ID: "client",
    })!, false);
    expect(plugin.id).toBe("generic-oauth");
  });
});

describe("email domain restriction", () => {
  it("parses a comma-separated list", () => {
    expect(resolveAllowedEmailDomains({ PAPERCLIP_AUTH_ALLOWED_EMAIL_DOMAINS: " Acme.com, @bank.fr ,," })).toEqual(["acme.com", "bank.fr"]);
    expect(resolveAllowedEmailDomains({})).toEqual([]);
  });

  it("allows everything when no domain is listed", () => {
    expect(isEmailDomainAllowed("anyone@gmail.com", [])).toBe(true);
  });

  it("matches the exact domain only", () => {
    const allowed = ["acme.com"];
    expect(isEmailDomainAllowed("Jane@ACME.com", allowed)).toBe(true);
    expect(isEmailDomainAllowed("jane@evil-acme.com", allowed)).toBe(false);
    expect(isEmailDomainAllowed("jane@sub.acme.com", allowed)).toBe(false);
    expect(isEmailDomainAllowed("acme.com", allowed)).toBe(false);
    expect(isEmailDomainAllowed(null, allowed)).toBe(false);
  });
});
