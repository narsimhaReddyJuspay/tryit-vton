/**
 * Google Cloud Storage — direct upload (no presigned URLs).
 *
 * Uses the service-account key pointed to by GCS_CREDENTIALS.
 * Falls back to GOOGLE_APPLICATION_CREDENTIALS if GCS_CREDENTIALS is not set.
 */

import { Storage } from "@google-cloud/storage";

const bucket = process.env.GCS_BUCKET ?? "tryit-vton";
const prefix = process.env.GCS_PREFIX ?? "uploads";

let _storage: Storage | null = null;

function getStorage(): Storage {
  if (!_storage) {
    const credsEnv = process.env.GCS_CREDENTIALS || process.env.GOOGLE_APPLICATION_CREDENTIALS;
    
    if (credsEnv) {
      // Check if it's a file path or inline JSON
      if (credsEnv.trim().startsWith("{")) {
        // Inline JSON credentials
        _storage = new Storage({ credentials: JSON.parse(credsEnv) });
      } else {
        // File path
        _storage = new Storage({ keyFilename: credsEnv });
      }
    } else {
      // Use default credentials (ADC)
      _storage = new Storage();
    }
  }
  return _storage;
}

/**
 * Upload a base64 string directly to GCS and return the public URL.
 */
export async function uploadBase64ToGCS(
  base64Data: string,
  fileName: string,
  contentType = "image/jpeg"
): Promise<string> {
  const storage = getStorage();
  const objectPath = `${prefix}/${fileName}`;
  const file = storage.bucket(bucket).file(objectPath);

  const buffer = Buffer.from(base64Data, "base64");

  await file.save(buffer, {
    metadata: { contentType },
    resumable: false,
    public: true,
  });

  return `https://storage.googleapis.com/${bucket}/${objectPath}`;
}

/**
 * Upload a raw Buffer to GCS.
 */
export async function uploadBufferToGCS(
  data: Buffer,
  fileName: string,
  contentType = "image/jpeg"
): Promise<string> {
  const storage = getStorage();
  const objectPath = `${prefix}/${fileName}`;
  const file = storage.bucket(bucket).file(objectPath);

  await file.save(data, {
    metadata: { contentType },
    resumable: false,
    public: true,
  });

  return `https://storage.googleapis.com/${bucket}/${objectPath}`;
}

/**
 * Delete a file from GCS.
 */
export async function deleteFromGCS(objectPath: string): Promise<void> {
  const storage = getStorage();
  await storage.bucket(bucket).file(objectPath).delete({ ignoreNotFound: true });
}
