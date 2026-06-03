import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getRateLimitHeaders } from "@/lib/rate-limit";
import { sanitizeUrl } from "@/lib/sanitize";
import { runAudit } from "@/services/audit-service";

const auditSchema = z.object({
  url: z.string().url("Please provide a valid URL"),
});

const AUDIT_TIMEOUT_MS = 60_000;

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(message)), ms)
    ),
  ]);
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";

  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please try again later." },
      { status: 429, headers: getRateLimitHeaders(ip) }
    );
  }

  try {
    const body = await request.json();
    const parsed = auditSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const sanitizedUrl = sanitizeUrl(parsed.data.url);
    if (!sanitizedUrl) {
      return NextResponse.json(
        { success: false, error: "Invalid URL provided" },
        { status: 400 }
      );
    }

    const audit = await withTimeout(
      runAudit(sanitizedUrl),
      AUDIT_TIMEOUT_MS,
      "Audit timed out. The website may be too slow to respond or temporarily unavailable."
    );

    return NextResponse.json(
      { success: true, data: audit },
      { headers: getRateLimitHeaders(ip) }
    );
  } catch (error) {
    console.error("Audit error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Failed to analyze website. Please try again.";

    const status =
      error instanceof Error && error.message.includes("timed out") ? 504 : 500;

    return NextResponse.json(
      { success: false, error: message },
      { status }
    );
  }
}
