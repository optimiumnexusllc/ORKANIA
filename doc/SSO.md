# Enterprise single sign-on (OIDC)

ORKANIA can offer "Continue with <your identity provider>" on the sign-in page,
through one OpenID Connect provider. Email and password sign-in stays available.

## Configure

| Variable | Required | Meaning |
|---|---|---|
| `PAPERCLIP_AUTH_OIDC_ISSUER` | yes | Issuer URL. Discovery is read from `<issuer>/.well-known/openid-configuration`. Must be https (http is accepted only for localhost testing). |
| `PAPERCLIP_AUTH_OIDC_CLIENT_ID` | yes | Client id of the app registered with the provider. |
| `PAPERCLIP_AUTH_OIDC_CLIENT_SECRET` | usually | Client secret. Omit only for public clients. |
| `PAPERCLIP_AUTH_OIDC_DISPLAY_NAME` | no | Button label, default `Single sign-on`. |
| `PAPERCLIP_AUTH_OIDC_SCOPES` | no | Space-separated, default `openid email profile`. |
| `PAPERCLIP_AUTH_ALLOWED_EMAIL_DOMAINS` | recommended | Comma-separated domains. When set, only these domains can create accounts, by SSO or by password. |

Register this redirect URI with the provider:

```
<public URL of ORKANIA>/api/auth/callback/sso
```

Sign-in uses PKCE and verified ID tokens. With `PAPERCLIP_AUTH_DISABLE_SIGN_UP=true`,
SSO only signs in people who already have an account, for example after an invite.

## Provider examples

| Provider | Issuer |
|---|---|
| Microsoft Entra ID | `https://login.microsoftonline.com/<tenant-id>/v2.0` |
| Google Workspace | `https://accounts.google.com` (set `PAPERCLIP_AUTH_ALLOWED_EMAIL_DOMAINS` to your domain: any Google account can otherwise sign in) |
| Okta | `https://<your-org>.okta.com/oauth2/default` |
| Keycloak | `https://<host>/realms/<realm>` |
