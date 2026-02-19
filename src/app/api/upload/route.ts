import { NextRequest, NextResponse } from "next/server";
import { uploadBufferToGCS } from "@/lib/storage/gcs";
import { webhookClient } from "@/lib/webhooks";
import { v4 as uuid } from "uuid";

/**
 * POST /api/upload
 * Accepts multipart form-data with field "file".
 * Uploads directly to GCS and returns the public URL.
 */
export async function POST(req: NextRequest) {
  const uploadId = uuid();
  const startTime = Date.now();

  // Webhook context
  const context = {
    ip: req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown",
    userAgent: req.headers.get("user-agent") ?? undefined,
    requestId: uploadId,
  };

  // Get shop domain from referer or default
  const referer = req.headers.get("referer") ?? "";
  let shopDomain = "unknown";
  try {
    if (referer) {
      const url = new URL(referer);
      if (url.hostname.endsWith(".myshopify.com")) {
        shopDomain = url.hostname;
      }
    }
  } catch {
    // Invalid referer URL
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No file provided" },
        { status: 400 }
      );
    }

    const maxBytes = (Number(process.env.MAX_UPLOAD_SIZE_MB) || 10) * 1024 * 1024;
    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: `File too large. Max ${maxBytes / 1024 / 1024}MB` },
        { status: 413 }
      );
    }

    const ext = file.name.split(".").pop() ?? "jpg";
    const fileName = `user/${uuid()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const url = await uploadBufferToGCS(buffer, fileName, file.type);
    const durationMs = Date.now() - startTime;

    // Send: upload.completed
    webhookClient.uploadCompletedAsync(shopDomain, {
      uploadId,
      fileName,
      fileSizeBytes: file.size,
      fileType: file.type,
      gcsUrl: url,
      durationMs,
    }, context);

    return NextResponse.json({ ok: true, url, fileName });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[/api/upload]", message);

    // Send: upload.error
    webhookClient.uploadErrorAsync(shopDomain, {
      uploadId,
      error: {
        code: "UPLOAD_ERROR",
        message,
      },
    }, context);

    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}
