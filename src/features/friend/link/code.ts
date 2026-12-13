/**
 * Match codes for Friend Link. A code is a compressed, URL-safe text blob that two people
 * copy and paste to connect. No server is involved.
 */

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  const binary = atob(base64);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function transform(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  await writer.write(bytes as unknown as BufferSource);
  await writer.close();
  const buffer = await new Response(stream.readable).arrayBuffer();
  return new Uint8Array(buffer);
}

/** Compresses a text payload into a code the other player can paste. */
export async function packCode(payload: string): Promise<string> {
  const bytes = new TextEncoder().encode(payload);
  if (typeof CompressionStream === "undefined") return "p" + toBase64Url(bytes);
  // Some browsers expose CompressionStream but do not implement the deflate-raw format.
  // Plain base64url is larger, but keeps code exchange usable on those browsers.
  try {
    return "z" + toBase64Url(await transform(bytes, new CompressionStream("deflate-raw")));
  } catch {
    return "p" + toBase64Url(bytes);
  }
}

/** Reverses packCode. Returns null for anything that is not a valid code. */
export async function unpackCode(code: string): Promise<string | null> {
  const trimmed = code.trim().replace(/\\[rn]/g, "").replace(/\s+/g, "");
  if (!trimmed) return null;
  try {
    if (trimmed[0] === "p") return new TextDecoder().decode(fromBase64Url(trimmed.slice(1)));
    if (trimmed[0] === "z" && typeof DecompressionStream !== "undefined") {
      const bytes = await transform(fromBase64Url(trimmed.slice(1)), new DecompressionStream("deflate-raw"));
      return new TextDecoder().decode(bytes);
    }
  } catch {
    return null;
  }
  return null;
}