/**
 * Match codes for Friend Link. A code is a compressed, URL-safe text blob that two people
 * copy and paste to connect. No server is involved.
 */

const MAX_CODE_CHARS = 64_000;
const MAX_PAYLOAD_BYTES = 64_000;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  const binary = atob(base64);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function transform(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  // Write and read must run concurrently. The stream's readable side has no buffer, so in
  // browsers `write()` does not settle until something is reading; awaiting it first deadlocks.
  const writing = writer.write(bytes as unknown as BufferSource).then(() => writer.close());
  writing.catch(() => undefined); // surfaced below, once reading has finished or failed

  // Read incrementally so a small compressed input cannot expand without a bound.
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_PAYLOAD_BYTES) {
      await reader.cancel();
      throw new Error("Friend Link code is too large.");
    }
    chunks.push(value);
  }
  await writing;
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

/** Compresses a text payload into a code the other player can paste. */
export async function packCode(payload: string): Promise<string> {
  const bytes = new TextEncoder().encode(payload);
  if (bytes.byteLength > MAX_PAYLOAD_BYTES) throw new Error("Friend Link payload is too large.");
  if (typeof CompressionStream === "undefined") return "p" + toBase64Url(bytes);
  // Some browsers expose CompressionStream but do not implement the deflate-raw format.
  // Plain base64url is larger, but keeps code exchange usable on those browsers.
  try {
    return "z" + toBase64Url(await transform(bytes, new CompressionStream("deflate-raw")));
  } catch {
    return "p" + toBase64Url(bytes);
  }
}

/** Reverses packCode. Returns null for anything that is not a valid, bounded code. */
export async function unpackCode(code: string): Promise<string | null> {
  if (typeof code !== "string" || code.length > MAX_CODE_CHARS) return null;
  const trimmed = code.trim().replace(/\\[rn]/g, "").replace(/\s+/g, "");
  if (!trimmed || trimmed.length > MAX_CODE_CHARS) return null;
  try {
    if (trimmed[0] === "p") {
      const bytes = fromBase64Url(trimmed.slice(1));
      if (bytes.byteLength > MAX_PAYLOAD_BYTES) return null;
      return new TextDecoder().decode(bytes);
    }
    if (trimmed[0] === "z" && typeof DecompressionStream !== "undefined") {
      const bytes = await transform(fromBase64Url(trimmed.slice(1)), new DecompressionStream("deflate-raw"));
      return new TextDecoder().decode(bytes);
    }
  } catch {
    return null;
  }
  return null;
}
