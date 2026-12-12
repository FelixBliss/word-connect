interface Env {
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TURN_CREDENTIALS_ENABLED?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

const json = (body: Record<string, unknown>, status: number): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, no-cache, must-revalidate",
      "x-content-type-options": "nosniff",
      "vary": "Origin",
    },
  });

export async function onRequestGet({ request, env }: PagesContext): Promise<Response> {
  const origin = request.headers.get("Origin");
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if ((origin !== null && origin !== new URL(request.url).origin)
    || (origin === null && fetchSite !== "same-origin")
    || fetchSite === "cross-site") {
    return json({ error: "Forbidden" }, 403);
  }

  if (env.TURN_CREDENTIALS_ENABLED !== "true"
    || !env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN) {
    return json({ error: "TURN relay is not configured" }, 503);
  }

  const accountSid = env.TWILIO_ACCOUNT_SID;
  const auth = btoa(`${accountSid}:${env.TWILIO_AUTH_TOKEN}`);
  let upstream: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    upstream = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Tokens.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "content-type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams(),
        signal: controller.signal,
      },
    );
  } catch {
    return json({ error: "TURN credential service unavailable" }, 502);
  } finally {
    clearTimeout(timeout);
  }

  if (!upstream.ok) return json({ error: "TURN credential service rejected the request" }, 502);

  let payload: unknown;
  try {
    payload = await upstream.json();
  } catch {
    return json({ error: "Invalid TURN credential response" }, 502);
  }

  const rawServers = payload && typeof payload === "object"
    ? (payload as { ice_servers?: unknown }).ice_servers
    : null;
  if (!Array.isArray(rawServers)) return json({ error: "No TURN servers were returned" }, 502);

  const iceServers = rawServers.flatMap((item): Array<{ urls: string[]; username: string; credential: string }> => {
    if (!item || typeof item !== "object") return [];
    const server = item as { url?: unknown; urls?: unknown; username?: unknown; credential?: unknown };
    const urls = Array.isArray(server.urls) ? server.urls : [server.urls ?? server.url];
    const turnUrls = urls.filter((url): url is string =>
      typeof url === "string" && /^(turn|turns):/i.test(url)
    );
    if (turnUrls.length === 0 || typeof server.username !== "string"
      || typeof server.credential !== "string" || !server.username || !server.credential) return [];
    return [{ urls: turnUrls, username: server.username, credential: server.credential }];
  });

  if (iceServers.length === 0) return json({ error: "Provider returned no usable TURN servers" }, 502);
  return json({ iceServers }, 200);
}
