import { env } from "@/lib/env";
import type { RawAuditData, AuditScores, AuditIssue, AuditRecommendation } from "@/types/audit";
import { CONFIDENCE_THRESHOLD } from "@/types/audit";

const NIM_ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";
const NIM_MODEL = "meta/llama-3.1-8b-instruct";
const NIM_TIMEOUT_MS = 30_000;

interface NimResponse {
  choices: Array<{
    message: { content: string };
  }>;
}

interface AiAnalysisResult {
  issues: AuditIssue[];
  recommendations: AuditRecommendation[];
}

function buildPrompt(url: string, raw: RawAuditData, scores: AuditScores): string {
  return `You are a website audit expert. Analyze this website data and return a JSON object with issues and recommendations.

Website: ${url}

SCORES:
- Overall: ${scores.overall}/100
- SEO: ${scores.seo}/100
- Performance: ${scores.performance}/100
- UX: ${scores.ux}/100
- Accessibility: ${scores.accessibility}/100
- Conversion: ${scores.conversion}/100

RAW AUDIT DATA:
${JSON.stringify(raw, null, 2)}

Return ONLY a valid JSON object with this exact structure (no markdown, no explanation):
{
  "issues": [
    {
      "id": "ai-issue-1",
      "category": "seo|performance|ux|accessibility|conversion",
      "severity": "critical|high|medium|low",
      "title": "Short issue title",
      "description": "What's wrong on this specific website",
      "whyItMatters": "Why this matters for this business",
      "businessImpact": "How this affects the business (qualitative only)",
      "fix": "Exact steps to fix this specific issue",
      "evidence": [
        {
          "selector": "CSS selector or data path identifying the affected element",
          "element": "HTML element type or data source",
          "attribute": "what attribute is wrong (optional)",
          "value": "actual value found (optional)",
          "snippet": "actual HTML snippet or data excerpt (optional)"
        }
      ],
      "source": "Where this evidence was found (e.g. 'HTML <head> meta tags', 'HTTP response headers', 'DOM query for img elements')",
      "confidence": 85
    }
  ],
  "recommendations": [
    {
      "id": "ai-rec-1",
      "category": "seo|performance|ux|accessibility|conversion",
      "priority": "critical|high|medium|low",
      "title": "Recommendation title",
      "issue": "What the problem is on this site",
      "whyItMatters": "Why fixing this matters",
      "businessImpact": "How this helps the business (qualitative only)",
      "exactFix": "Step-by-step exact fix instructions",
      "evidence": [
        {
          "selector": "CSS selector or data path identifying the affected element",
          "element": "HTML element type or data source",
          "attribute": "what attribute is wrong (optional)",
          "value": "actual value found (optional)",
          "snippet": "actual HTML snippet or data excerpt (optional)"
        }
      ],
      "source": "Where this evidence was found",
      "confidence": 85
    }
  ]
}

RULES:
- Generate 3-8 issues focused on the WORST performing categories
- Generate 1-3 recommendations for the lowest-scoring categories
- Every issue and recommendation MUST include evidence array with at least one entry
- Every issue and recommendation MUST include a source describing where the evidence came from
- Every issue and recommendation MUST include a confidence score (0-100)
- confidence scoring: 95-100 = verified from HTML/data, 80-95 = strong evidence, 60-80 = likely, below 60 = do not include
- evidence must reference SPECIFIC selectors, elements, or data paths (e.g., 'meta[name="description"]', 'img[src*="hero.png"]', 'response-headers')
- Every issue and recommendation MUST reference SPECIFIC data from the raw audit (actual title tags, actual image counts, actual scores)
- Be concrete and actionable, not generic
- NEVER recommend fixing something if the count is 0 (e.g., don't recommend image optimization if totalImages=0, don't recommend alt text fixes if missingAltText=0)
- Only generate issues/recommendations for real problems that exist in the data
- severity/priority: critical = score < 40, high = score < 60, medium = score < 75, low = score >= 75
- Return ONLY the JSON object, nothing else`;
}

export async function generateAiAnalysis(
  url: string,
  raw: RawAuditData,
  scores: AuditScores
): Promise<AiAnalysisResult | null> {
  try {
    const prompt = buildPrompt(url, raw, scores);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), NIM_TIMEOUT_MS);

    const response = await fetch(NIM_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.NVIDIA_NIM_API_KEY}`,
      },
      body: JSON.stringify({
        model: NIM_MODEL,
        messages: [
          {
            role: "system",
            content: "You are a website audit expert. Return only valid JSON, no markdown fences or explanation. Every issue and recommendation must include evidence array, source, and confidence score.",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.3,
        max_tokens: 4096,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      console.error(`NVIDIA NIM API error: ${response.status}`);
      return null;
    }

    const data: NimResponse = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;

    const parsed = JSON.parse(content) as AiAnalysisResult;

    if (!Array.isArray(parsed.issues) || !Array.isArray(parsed.recommendations)) {
      return null;
    }

    const validCategories = ["seo", "performance", "ux", "accessibility", "conversion"];
    const validSeverities = ["critical", "high", "medium", "low"];

    const filteredIssues = parsed.issues.filter((i) => {
      if (!i.id || !i.category || !i.severity || !i.title || !i.description || !i.fix) return false;
      if (!validCategories.includes(i.category)) return false;
      if (!validSeverities.includes(i.severity)) return false;
      if (i.title.length < 5 || i.title.length > 100) return false;
      if (i.description.length < 20) return false;
      if (i.fix.length < 20) return false;
      if (!Array.isArray(i.evidence) || i.evidence.length === 0) return false;
      if (!i.source || i.source.length < 10) return false;
      if (typeof i.confidence !== "number" || i.confidence < CONFIDENCE_THRESHOLD) return false;
      return true;
    });

    const filteredRecommendations = parsed.recommendations.filter((r) => {
      if (!r.id || !r.category || !r.priority || !r.title || !r.issue || !r.exactFix) return false;
      if (!validCategories.includes(r.category)) return false;
      if (!validSeverities.includes(r.priority)) return false;
      if (r.title.length < 5 || r.title.length > 100) return false;
      if (r.issue.length < 20) return false;
      if (r.exactFix.length < 20) return false;
      if (!Array.isArray(r.evidence) || r.evidence.length === 0) return false;
      if (!r.source || r.source.length < 10) return false;
      if (typeof r.confidence !== "number" || r.confidence < CONFIDENCE_THRESHOLD) return false;
      return true;
    });

    return {
      issues: filteredIssues,
      recommendations: filteredRecommendations,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      console.error("NVIDIA NIM API timeout");
    } else {
      console.error("NVIDIA NIM API error:", err);
    }
    return null;
  }
}
