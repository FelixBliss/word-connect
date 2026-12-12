# Friend Link TURN relay setup

Friend Link keeps Google STUN for direct connectivity and requests short-lived TURN relay credentials from a same-origin Cloudflare Pages Function. The browser never receives the Twilio account secret.

## Required Cloudflare Pages configuration

Set these **Production** and **Preview** environment variables in the Cloudflare Pages project:

- `TURN_CREDENTIALS_ENABLED=true`
- `TWILIO_ACCOUNT_SID` — Twilio Account SID (secret)
- `TWILIO_AUTH_TOKEN` — Twilio Auth Token (secret)

Deploy the project so the `functions/api/turn-credentials.ts` Pages Function is included.

## Protect the credential endpoint

Before enabling the endpoint for public traffic, create a Cloudflare WAF rate-limiting rule scoped to:

- URI path equals `/api/turn-credentials`
- Method equals `GET`
- Recommended starting threshold: 20 requests per IP per minute
- Action: block or managed challenge after the threshold

The endpoint also rejects cross-origin browser requests and sends no-store headers. The WAF rate limit is required because an exposed credential-minting endpoint can consume the TURN provider's quota.

## Runtime behavior

- Google STUN remains configured on every peer connection.
- Valid temporary TURN URLs, usernames and credentials are added to the ICE server list.
- If the endpoint is not configured or temporarily unavailable, Friend Link falls back to STUN-only instead of blocking local/direct matches.
- ICE uses the browser's normal `iceTransportPolicy: "all"`, allowing direct candidates first and TURN relay candidates when needed.
- TURN traffic may incur provider charges. Configure provider spending alerts and limits.
- Do not put Twilio credentials in Vite `VITE_*` variables or client-side source code.

## Validation still required

A green CI run validates code paths, not relay connectivity. Verify host and guest devices on different networks (for example, Wi-Fi versus mobile data), then confirm the peer connection can reach the `connected` state when direct connectivity is unavailable. Also verify the Cloudflare WAF rule and provider billing limits before enabling the endpoint in production.
