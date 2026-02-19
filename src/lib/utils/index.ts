/**
 * Barrel re-exports for @/lib/utils.
 *
 * Import everything you need from `@/lib/utils`:
 *
 * ```ts
 * import {
 *   parseDataUri,
 *   base64ToBuffer,
 *   bufferToBase64,
 *   downloadToBuffer,
 *   normalizeImageInput,
 * } from "@/lib/utils";
 * ```
 */

export {
  parseDataUri,
  toDataUri,
  base64ToBuffer,
  bufferToBase64,
  bufferToDataUri,
  isDataUri,
  isHttpUrl,
} from "./image";

export {
  downloadToBuffer,
  downloadToBase64,
  downloadToDataUri,
  normalizeImageInput,
} from "./download";
