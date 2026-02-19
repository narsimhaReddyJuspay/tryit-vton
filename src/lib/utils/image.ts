/**
 * Common image-manipulation utilities.
 *
 * Pure functions for converting between base64 strings, data-URIs,
 * and Node.js Buffers.  These are intentionally framework-agnostic so
 * they can be used by providers, storage helpers, API routes, or
 * anywhere else in the codebase.
 */

/* ------------------------------------------------------------------ */
/*  Data-URI helpers                                                  */
/* ------------------------------------------------------------------ */

/**
 * Parse a data-URI (e.g. `data:image/png;base64,iVBOR…`) into its
 * MIME type and raw base64 payload.
 *
 * If the input is already plain base64 (no `data:` prefix), it is
 * returned as-is with a default MIME of `image/jpeg`.
 */
export function parseDataUri(input: string): { mime: string; data: string } {
  if (input.startsWith("data:")) {
    const [header, data] = input.split(",");
    const mime = header.split(":")[1].split(";")[0];
    return { mime, data };
  }
  return { mime: "image/jpeg", data: input };
}

/**
 * Build a data-URI from raw base64 and an optional MIME type.
 */
export function toDataUri(
  base64: string,
  mime = "image/jpeg"
): string {
  return `data:${mime};base64,${base64}`;
}

/* ------------------------------------------------------------------ */
/*  base64 ↔ Buffer                                                   */
/* ------------------------------------------------------------------ */

/**
 * Convert a base64-encoded string (raw or data-URI) to a Node Buffer.
 *
 * If `input` is a data-URI the prefix is stripped automatically.
 */
export function base64ToBuffer(input: string): Buffer {
  const { data } = parseDataUri(input);
  return Buffer.from(data, "base64");
}

/**
 * Convert a Node Buffer to a raw base64 string (no data-URI prefix).
 */
export function bufferToBase64(buf: Buffer): string {
  return buf.toString("base64");
}

/**
 * Convert a Node Buffer to a full data-URI string.
 */
export function bufferToDataUri(buf: Buffer, mime = "image/jpeg"): string {
  return toDataUri(bufferToBase64(buf), mime);
}

/* ------------------------------------------------------------------ */
/*  Quick type guards                                                  */
/* ------------------------------------------------------------------ */

/** Returns `true` when the string is a data-URI. */
export function isDataUri(input: string): boolean {
  return input.startsWith("data:");
}

/** Returns `true` when the string looks like an HTTP(S) URL or protocol-relative URL. */
export function isHttpUrl(input: string): boolean {
  return input.startsWith("http://") || input.startsWith("https://") || input.startsWith("//");
}
