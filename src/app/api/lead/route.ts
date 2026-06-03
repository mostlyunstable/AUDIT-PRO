import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db/client";
import { checkRateLimit, getRateLimitHeaders } from "@/lib/rate-limit";
import { sanitizeEmail, sanitizeInput } from "@/lib/sanitize";

const leadSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  website: z.string().url(),
});

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";

  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { success: false, error: "Too many requests" },
      { status: 429, headers: getRateLimitHeaders(ip) }
    );
  }

  try {
    const body = await request.json();
    const parsed = leadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const { name, email, website } = parsed.data;

    const existingLead = await db.lead.findFirst({
      where: { email: sanitizeEmail(email) },
    });

    if (existingLead) {
      return NextResponse.json(
        { success: true, data: { id: existingLead.id } },
        { headers: getRateLimitHeaders(ip) }
      );
    }

    const lead = await db.lead.create({
      data: {
        name: sanitizeInput(name),
        email: sanitizeEmail(email),
        businessType: "",
        website: sanitizeInput(website),
      },
    });

    return NextResponse.json(
      { success: true, data: { id: lead.id } },
      { headers: getRateLimitHeaders(ip) }
    );
  } catch (error) {
    console.error("Lead capture error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to save lead" },
      { status: 500 }
    );
  }
}
