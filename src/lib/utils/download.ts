/**
 * Download / fetch helpers.
 *
 * Utilities for fetching remote images and converting them into
 * formats the rest of the app expects (base64, data-URI, Buffer).
 */

import { bufferToBase64, isDataUri, isHttpUrl, toDataUri } from "./image";

// Default timeout for image downloads (30 seconds)
const DEFAULT_DOWNLOAD_TIMEOUT_MS = 30000;

/* ------------------------------------------------------------------ */
/*  Core download                                                      */
/* ------------------------------------------------------------------ */

/**
 * Fetch a remote URL and return the response body as a Node Buffer
 * along with the detected MIME type.
 *
 * Handles protocol-relative URLs (//domain.com/...) by prepending https:.
 * Throws if the request fails or returns a non-2xx status.
 *
 * @param url - The URL to download from
 * @param timeoutMs - Optional timeout in milliseconds (default: 30000)
 */
export async function downloadToBuffer(
  url: string,
  timeoutMs: number = DEFAULT_DOWNLOAD_TIMEOUT_MS
): Promise<{ buffer: Buffer; mime: string }> {
  // Handle protocol-relative URLs
  const fetchUrl = url.startsWith("//") ? `https:${url}` : url;

  // Create abort controller for timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(fetchUrl, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Failed to download image (${res.status}): ${fetchUrl}`);
    }
    const mime = res.headers.get("content-type") ?? "image/jpeg";
    const buffer = Buffer.from(await res.arrayBuffer());
    return { buffer, mime };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(`Download timeout after ${timeoutMs}ms: ${fetchUrl}`);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

/* ------------------------------------------------------------------ */
/*  Convenience wrappers                                               */
/* ------------------------------------------------------------------ */

/**
 * Download a URL and return a raw base64 string (no data-URI prefix).
 */
export async function downloadToBase64(url: string): Promise<string> {
  const { buffer } = await downloadToBuffer(url);
  return bufferToBase64(buffer);
}

/**
 * Download a URL and return a full data-URI string.
 *
 * Equivalent to the previous `urlToBase64()` in `providers/utils.ts`.
 */
export async function downloadToDataUri(url: string): Promise<string> {
  const { buffer, mime } = await downloadToBuffer(url);
  return toDataUri(bufferToBase64(buffer), mime);
}

/**
 * Normalize an image input — if it's an HTTP URL fetch-and-convert to
 * a data-URI; if it's already a data-URI or raw base64, return as-is.
 *
 * This is the go-to helper when you have a string that *might* be a
 * URL or *might* already be inline image data.
 */
export async function normalizeImageInput(input: string): Promise<string> {
  if (isDataUri(input) || !isHttpUrl(input)) {
    return input;
  }
  return downloadToDataUri(input);
}
