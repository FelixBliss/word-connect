# Word Connect Friend Rooms (Cloudflare Worker)

This Worker is the cross-platform room authority for Word Connect. Android, iOS Safari,
desktop browsers and a future native iOS app use the same HTTPS/WebSocket API. The client
platform is not part of the room identity.

## API

- `POST /api/rooms`: create a room. Returns a six-character code and a private host token.
- `GET /api/rooms/:code`: inspect public presence and room settings.
- `GET /api/rooms/:code/connect?role=host|guest&token=...`: upgrade to a WebSocket.
- `POST /api/rooms/:code/end`: end a room with the host token.

The Durable Object stores room settings, the guest reconnect token and the latest client
snapshot. It relays bounded JSON events between connected clients and publishes presence.
A guest can connect while the host is away and wait for the host to return. Host and guest
reconnect using their respective private tokens. Only the host can end the invitation.

## Deploy

1. Install Wrangler in the worker workspace or use `npx wrangler`.
2. Deploy from this directory: `npx wrangler deploy`.
3. Configure `ALLOWED_ORIGINS` to the exact deployed web origins.
4. Set the web app build variable `VITE_FRIEND_ROOM_API_URL` to the deployed Worker HTTPS origin.
5. Never expose the host token in invitation URLs; store it only in the host's local session.
6. Configure Android App Links separately when the native Android package is ready. The same
   six-character room code remains usable in native apps without changing this API.

## Integration status

This service is an independent backend foundation. The existing Friend Link UI still uses its
PeerJS transport until the web client is switched to this API. Deploying this Worker alone does
not change live room behavior. Client transport integration and deployment configuration remain
required before this backend can be used by players.
