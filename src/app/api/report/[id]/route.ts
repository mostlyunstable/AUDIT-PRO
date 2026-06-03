import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const audit = await db.audit.findUnique({ where: { id } });

    if (!audit) {
      return NextResponse.json(
        { success: false, error: "Audit not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: audit.id,
        url: audit.url,
        scores: {
          overall: audit.overallScore,
          seo: audit.seoScore,
          performance: audit.performanceScore,
          ux: audit.uxScore,
          accessibility: audit.accessibilityScore,
          conversion: audit.conversionScore,
        },
        rawResults: audit.rawResults,
        recommendations: audit.recommendations,
        createdAt: audit.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Report fetch error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch report" },
      { status: 500 }
    );
  }
}
