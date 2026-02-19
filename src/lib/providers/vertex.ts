import { GoogleAuth } from "google-auth-library";
import type {
  ImageProvider,
  GenerationRequest,
  GenerationResult,
} from "./base";
import { parseImageInput, normalizeImageInput } from "./utils";
import { uploadBase64ToGCS } from "../storage/gcs";
import { v4 as uuid } from "uuid";

/**
 * Vertex AI Virtual Try-On provider.
 *
 * Uses the dedicated Virtual Try-On API (virtual-try-on-001) which is
 * specifically designed for fashion try-on use cases.
 *
 * Supported products:
 * - Tops: shirts, hoodies, sweaters, tank tops, dresses, jackets, blouses
 * - Bottoms: Pants, leggings, shorts, skirts
 * - Footwear: Sneakers, boots, sandals, flats, heels, formal shoes
 * - Full-body garments: dresses, robes
 *
 * API: POST https://us-central1-aiplatform.googleapis.com/v1/projects/{PROJECT}/locations/us-central1/publishers/google/models/virtual-try-on-001:predict
 */
export class VertexProvider implements ImageProvider {
  readonly name = "vertex";
  private projectId: string;
  private location: string;

  constructor(
    projectId = process.env.VERTEX_PROJECT_ID ?? "",
    location = process.env.VERTEX_LOCATION ?? "us-central1"
  ) {
    this.projectId = projectId;
    // Virtual Try-On API only works in us-central1
    this.location = location === "global" ? "us-central1" : location;
  }

  /**
   * Get authenticated access token using google-auth-library.
   * Supports both service_account and authorized_user (ADC) credentials.
   * Can use either a file path or inline JSON credentials via VERTEX_IMAGE_GEN_CREDS.
   */
  private async getAccessToken(): Promise<string> {
    const credsEnv = process.env.VERTEX_IMAGE_GEN_CREDS;

    let authOptions: { keyFilename?: string; credentials?: Record<string, unknown>; scopes: string[] } = {
      scopes: ["https://www.googleapis.com/auth/cloud-platform"],
    };

    if (credsEnv) {
      // Check if it's a file path or inline JSON
      if (credsEnv.trim().startsWith("{")) {
        // Inline JSON credentials
        authOptions.credentials = JSON.parse(credsEnv);
      } else {
        // File path
        authOptions.keyFilename = credsEnv;
      }
    }

    const auth = new GoogleAuth(authOptions);
    const client = await auth.getClient();
    const accessToken = await client.getAccessToken();

    if (!accessToken.token) {
      throw new Error("Failed to obtain access token from Google Auth");
    }

    return accessToken.token;
  }

  /**
   * Build the Virtual Try-On API endpoint URL.
   * Note: Virtual Try-On only works in us-central1.
   */
  private getEndpointUrl(model: string): string {
    return `https://${this.location}-aiplatform.googleapis.com/v1/projects/${this.projectId}/locations/${this.location}/publishers/google/models/${model}:predict`;
  }

  /**
   * Sanitize base64 string to ensure it's valid for the Virtual Try-On API.
   * Removes whitespace, newlines, and any data URI prefix.
   */
  private sanitizeBase64(data: string): string {
    // Strip data URI prefix if present
    let base64 = data;
    if (base64.includes(",")) {
      base64 = base64.split(",").pop() || base64;
    }
    // Remove any whitespace/newlines that might have crept in
    base64 = base64.replace(/[\s\r\n]/g, "");
    return base64;
  }

  async generate(req: GenerationRequest): Promise<GenerationResult[]> {
    const accessToken = await this.getAccessToken();

    // Get the first person image (VTON API takes single person image)
    const personImg = req.personImages[0];
    if (!personImg) {
      throw new Error("At least one person image is required");
    }

    // Normalize and parse person image
    const normalizedPerson = await normalizeImageInput(personImg);
    const personData = parseImageInput(normalizedPerson);
    // Sanitize base64 for API
    const personBase64 = this.sanitizeBase64(personData.data);
    
    console.log("[VertexProvider] Person image:", {
      originalLength: personImg.length,
      base64Length: personBase64.length,
      prefix: personBase64.slice(0, 20),
      isValidBase64: /^[A-Za-z0-9+/=]+$/.test(personBase64),
    });

    if (req.garmentImages.length === 0) {
      throw new Error("At least one garment image is required");
    }

    // Deduplicate garment images to avoid redundant API calls
    // Use a simple hash of the first 1000 chars + length as a quick fingerprint
    const seen = new Map<string, number>(); // fingerprint -> first index
    const uniqueGarments: Array<{ index: number; image: string }> = [];
    
    for (let i = 0; i < req.garmentImages.length; i++) {
      const img = req.garmentImages[i];
      // Quick fingerprint: length + first/last 500 chars
      const fingerprint = `${img.length}:${img.slice(0, 500)}:${img.slice(-500)}`;
      
      if (!seen.has(fingerprint)) {
        seen.set(fingerprint, i);
        uniqueGarments.push({ index: i, image: img });
      }
    }

    if (uniqueGarments.length < req.garmentImages.length) {
      console.log(`[VertexProvider] Deduplicated ${req.garmentImages.length} → ${uniqueGarments.length} unique garments`);
    }

    // Virtual Try-On API only accepts 1 product image per request
    // So we make separate calls for each unique garment
    const baseSteps = req.baseSteps ?? parseInt(process.env.DEFAULT_BASE_STEPS ?? "150", 10);
    const results: GenerationResult[] = [];
    const skipGcs = process.env.SKIP_GCS_UPLOAD === "true";

    for (let i = 0; i < uniqueGarments.length; i++) {
      const { index: originalIndex, image: garmentImg } = uniqueGarments[i];
      const normalizedGarment = await normalizeImageInput(garmentImg);
      const garmentData = parseImageInput(normalizedGarment);
      // Sanitize base64 for API
      const garmentBase64 = this.sanitizeBase64(garmentData.data);

      console.log("[VertexProvider] Garment image:", {
        garmentIndex: originalIndex + 1,
        base64Length: garmentBase64.length,
        prefix: garmentBase64.slice(0, 20),
        isValidBase64: /^[A-Za-z0-9+/=]+$/.test(garmentBase64),
      });

      // Build Virtual Try-On API request body (1 product per request)
      const requestBody = {
        instances: [
          {
            personImage: {
              image: {
                bytesBase64Encoded: personBase64,
              },
            },
            productImages: [
              {
                image: {
                  bytesBase64Encoded: garmentBase64,
                },
              },
            ],
          },
        ],
        parameters: {
          baseSteps: baseSteps,
        },
      };

      const url = this.getEndpointUrl(req.model);

      console.log(`[VertexProvider] Virtual Try-On API call ${i + 1}/${uniqueGarments.length}:`, {
        url,
        model: req.model,
        location: this.location,
        garmentIndex: originalIndex + 1,
        baseSteps,
      });

      // Make the REST API call with timeout
      const timeoutMs = 120000; // 2 minutes for image generation

      const fetchPromise = fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(new Error(`Virtual Try-On request timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      });

      const response = await Promise.race([fetchPromise, timeoutPromise]);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("[VertexProvider] API error:", {
          status: response.status,
          error: errorText,
          garmentIndex: originalIndex + 1,
        });
        throw new Error(`Virtual Try-On API error (${response.status}): ${errorText}`);
      }

      // Parse Virtual Try-On API response format
      const data = (await response.json()) as {
        predictions?: Array<{
          bytesBase64Encoded: string;
          mimeType?: string;
        }>;
      };

      const predictions = data.predictions ?? [];

      for (const prediction of predictions) {
        const imageData = prediction.bytesBase64Encoded;
        const mimeType = prediction.mimeType ?? "image/png";

        if (imageData) {
          let publicUrl: string | undefined;
          if (!skipGcs) {
            const ext = mimeType.includes("png") ? "png" : "jpg";
            const fileName = `results/${uuid()}.${ext}`;
            publicUrl = await uploadBase64ToGCS(imageData, fileName, mimeType);
          }

          results.push({
            imageUrl: publicUrl,
            imageBase64: imageData,
            provider: this.name,
            metadata: { mimeType, garmentIndex: originalIndex + 1 },
          });
        }
      }
    }

    console.log("[VertexProvider] Virtual Try-On complete:", {
      resultCount: results.length,
      model: req.model,
      totalGarments: req.garmentImages.length,
      uniqueGarments: uniqueGarments.length,
    });

    return results;
  }

  async healthCheck(): Promise<boolean> {
    try {
      // Just verify we can get an access token
      await this.getAccessToken();
      return true;
    } catch (error) {
      console.error("[VertexProvider] Health check failed:", error);
      return false;
    }
  }
}
