import { db } from "@/db/client";
import { analyzeWebsite } from "@/services/auditor";
import { calculateScores, generateIssues, generateRecommendations } from "@/services/scoring";
import { generateAiAnalysis } from "@/services/ai";
import type { AuditScores, AuditIssue, AuditRecommendation, RawAuditData } from "@/types/audit";
import { CONFIDENCE_THRESHOLD } from "@/types/audit";

interface AuditRecord {
  id: string;
  url: string;
  scores: AuditScores;
  issues: AuditIssue[];
  recommendations: AuditRecommendation[];
  createdAt: string;
}

export async function runAudit(url: string): Promise<AuditRecord> {
  const { raw: rawResults, evidence } = await analyzeWebsite(url);
  const scores = calculateScores(rawResults, evidence);
  const ruleBasedIssues = generateIssues(rawResults, scores, evidence);
  const ruleBasedRecommendations = generateRecommendations(rawResults, scores, ruleBasedIssues);

  const aiResult = await generateAiAnalysis(url, rawResults, scores);

  const filteredAiIssues = aiResult
    ? filterAiIssues(aiResult.issues, rawResults)
    : [];

  const issues = filteredAiIssues.length > 0
    ? mergeIssues(ruleBasedIssues, filteredAiIssues)
    : ruleBasedIssues;

  const filteredAiRecommendations = aiResult
    ? filterAiRecommendations(aiResult.recommendations, rawResults)
    : [];

  const recommendations = filteredAiRecommendations.length > 0
    ? mergeRecommendations(ruleBasedRecommendations, filteredAiRecommendations)
    : ruleBasedRecommendations;

  const finalIssues = issues.filter((i) => i.confidence >= CONFIDENCE_THRESHOLD);
  const finalRecommendations = recommendations.filter((r) => r.confidence >= CONFIDENCE_THRESHOLD);

  const audit = await db.audit.create({
    data: {
      url,
      overallScore: scores.overall,
      seoScore: scores.seo,
      performanceScore: scores.performance,
      uxScore: scores.ux,
      accessibilityScore: scores.accessibility,
      conversionScore: scores.conversion,
      rawResults: JSON.parse(JSON.stringify(rawResults)),
      recommendations: JSON.parse(JSON.stringify(finalRecommendations)),
    },
  });

  return {
    id: audit.id,
    url: audit.url,
    scores,
    issues: finalIssues,
    recommendations: finalRecommendations,
    createdAt: audit.createdAt.toISOString(),
  };
}

function filterAiIssues(
  issues: AuditIssue[],
  raw: RawAuditData
): AuditIssue[] {
  return issues.filter((issue) => {
    const lower = issue.description.toLowerCase() + " " + issue.fix.toLowerCase();
    if ((lower.includes("image") || lower.includes("img")) && raw.performance.totalImages === 0) return false;
    if (lower.includes("alt text") && raw.seo.missingAltText === 0) return false;
    if (lower.includes("meta description") && raw.seo.metaDescription) return false;
    if (lower.includes("title tag") && raw.seo.titleTag && raw.seo.titleTagLength >= 30) return false;
    if (lower.includes("h1") && raw.seo.h1Count === 1) return false;
    if (lower.includes("sitemap") && raw.seo.hasSitemap) return false;
    if (lower.includes("robots.txt") && raw.seo.hasRobotsTxt) return false;
    if (lower.includes("open graph") && raw.seo.hasOpenGraph) return false;
    if (lower.includes("compression") && raw.performance.hasCompression) return false;
    if (lower.includes("caching") && raw.performance.hasCaching) return false;
    if (lower.includes("cta") && raw.ux.hasCtaAboveFold) return false;
    if (lower.includes("trust") && raw.ux.hasTrustSignals) return false;
    if (lower.includes("form") && raw.conversion.formFriction === 0) return false;
    return true;
  });
}

function filterAiRecommendations(
  recs: AuditRecommendation[],
  raw: RawAuditData
): AuditRecommendation[] {
  return recs.filter((rec) => {
    const lower = rec.issue.toLowerCase() + " " + rec.exactFix.toLowerCase();
    if ((lower.includes("image") || lower.includes("img")) && raw.performance.totalImages === 0) return false;
    if (lower.includes("alt text") && raw.seo.missingAltText === 0) return false;
    if (lower.includes("meta description") && raw.seo.metaDescription) return false;
    if (lower.includes("title tag") && raw.seo.titleTag && raw.seo.titleTagLength >= 30) return false;
    if (lower.includes("h1") && raw.seo.h1Count === 1) return false;
    if (lower.includes("sitemap") && raw.seo.hasSitemap) return false;
    if (lower.includes("robots.txt") && raw.seo.hasRobotsTxt) return false;
    if (lower.includes("open graph") && raw.seo.hasOpenGraph) return false;
    if (lower.includes("compression") && raw.performance.hasCompression) return false;
    if (lower.includes("caching") && raw.performance.hasCaching) return false;
    if (lower.includes("cta") && raw.ux.hasCtaAboveFold) return false;
    if (lower.includes("trust") && raw.ux.hasTrustSignals) return false;
    if (lower.includes("form") && raw.conversion.formFriction === 0) return false;
    return true;
  });
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isDuplicate(a: string, b: string): boolean {
  const na = normalizeTitle(a);
  const nb = normalizeTitle(b);
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;
  const wordsA = new Set(na.split(" "));
  const wordsB = nb.split(" ");
  const overlap = wordsB.filter((w) => wordsA.has(w)).length;
  return overlap >= Math.ceil(wordsB.length * 0.6);
}

function mergeIssues(ruleBased: AuditIssue[], ai: AuditIssue[]): AuditIssue[] {
  const merged = [...ruleBased];

  for (const aiIssue of ai) {
    const isDupe = merged.some((existing) => isDuplicate(existing.title, aiIssue.title));
    if (!isDupe) {
      merged.push({ ...aiIssue, id: `ai-${aiIssue.id}` });
    }
  }

  return merged.sort((a, b) => {
    const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
    return (severityOrder[a.severity] ?? 4) - (severityOrder[b.severity] ?? 4);
  });
}

function mergeRecommendations(ruleBased: AuditRecommendation[], ai: AuditRecommendation[]): AuditRecommendation[] {
  const merged = [...ruleBased];

  for (const aiRec of ai) {
    const isDupe = merged.some((existing) => isDuplicate(existing.title, aiRec.title));
    if (!isDupe) {
      merged.push({ ...aiRec, id: `ai-${aiRec.id}` });
    }
  }

  return merged.sort((a, b) => {
    const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
    return (priorityOrder[a.priority] ?? 4) - (priorityOrder[b.priority] ?? 4);
  });
}

export async function getAudit(id: string): Promise<AuditRecord | null> {
  const audit = await db.audit.findUnique({ where: { id } });
  if (!audit) return null;

  return {
    id: audit.id,
    url: audit.url,
    scores: {
      seo: audit.seoScore,
      performance: audit.performanceScore,
      ux: audit.uxScore,
      accessibility: audit.accessibilityScore,
      conversion: audit.conversionScore,
      overall: audit.overallScore,
    },
    issues: audit.rawResults as unknown as AuditIssue[],
    recommendations: audit.recommendations as unknown as AuditRecommendation[],
    createdAt: audit.createdAt.toISOString(),
  };
}
