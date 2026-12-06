# ADR 45: Local HTTP Development Origin

## Status

Accepted. Amends [ADR 41](0041-direct-content-api-browser-calls.md).

## Context

ADR 41 moved local development to
`https://local.themostannoyingwebsite.com:3000` so browser-side Content API
calls use an allowlisted origin. `pnpm dev` ran with `--experimental-https`,
which generated a self-signed certificate and produced a browser warning on
every fresh profile. Production-build runs (`next build && next start`) already
used the same hostname over HTTP.

The Content API allowlist matches the origin hostname and ignores the scheme, so
HTTPS was never required for CORS. The self-signed certificate only existed to
put the page in a secure context. It did not provide a trusted certificate for
the custom hostname, so it could not reliably satisfy secure-context APIs without
a separate `mkcert` setup.

## Decision

1. **Local development uses HTTP.** `pnpm dev` no longer passes
   `--experimental-https`; the documented origin is
   `http://local.themostannoyingwebsite.com:3000`.
2. **The custom hostname stays.** Developers map
   `local.themostannoyingwebsite.com` to `127.0.0.1` in `/etc/hosts`. This keeps
   browser-side Content API calls on an allowlisted origin and matches the
   production-build origin.
3. **The dev server explicitly allows the hostname.** `allowedDevOrigins` in
   `next.config.mjs` lists `local.themostannoyingwebsite.com` so HMR and dev-only
   assets are not blocked as cross-origin.
4. **Playwright follows the same origin.** The default `baseURL` and
   `webServer.url` use `http://local.themostannoyingwebsite.com:3000`; CI maps the
   hostname before running the suite. `PLAYWRIGHT_BASE_URL` remains the override.
5. **Local deployment metadata uses the HTTP origin.** `deployment-meta.mjs`
   reports `http://local.themostannoyingwebsite.com:${PORT}` when
   `NEXT_PUBLIC_IS_DEV` is set, so canonicals and structured data match the page.

## Consequences

- **Pros**: No self-signed certificate warning or per-machine certificate trust
  step.
- **Pros**: One origin for dev, production builds, and Playwright; browser-side
  Content API calls keep working without a proxy.
- **Pros**: Faster startup and fewer moving parts in the dev server.
- **Cons**: Secure-context browser APIs (camera/microphone, clipboard writes,
  notifications, geolocation, service workers) are unavailable over the local
  HTTP origin. Features that depend on them must be tested on a
  production/preview deployment or through an HTTPS tunnel.
- **Cons**: Developers must add the hostname to `/etc/hosts`; CI must do the same.
- **Cons**: A future need to test secure-context features locally will require a
  separate trusted-HTTPS setup (for example, `mkcert` for the custom hostname)
  rather than the default dev command.
