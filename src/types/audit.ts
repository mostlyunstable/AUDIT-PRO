export interface AuditEvidence {
  selector: string;
  element: string;
  attribute?: string;
  value?: string;
  snippet?: string;
}

export interface AuditIssue {
  id: string;
  category: string;
  severity: "critical" | "high" | "medium" | "low";
  title: string;
  description: string;
  whyItMatters: string;
  businessImpact: string;
  fix: string;
  evidence: AuditEvidence[];
  source: string;
  confidence: number;
}

export interface AuditScores {
  seo: number;
  performance: number;
  ux: number;
  accessibility: number;
  conversion: number;
  overall: number;
}

export interface AuditResult {
  id: string;
  url: string;
  scores: AuditScores;
  issues: AuditIssue[];
  recommendations: AuditRecommendation[];
  rawResults: RawAuditData;
  createdAt: string;
}

export interface AuditRecommendation {
  id: string;
  category: string;
  priority: "critical" | "high" | "medium" | "low";
  title: string;
  issue: string;
  whyItMatters: string;
  businessImpact: string;
  exactFix: string;
  evidence: AuditEvidence[];
  source: string;
  confidence: number;
}

export interface RawAuditData {
  seo: {
    titleTag: string | null;
    titleTagLength: number;
    metaDescription: string | null;
    metaDescriptionLength: number;
    h1Count: number;
    h2Count: number;
    headingHierarchy: boolean;
    missingAltText: number;
    hasStructuredData: boolean;
    internalLinks: number;
    externalLinks: number;
    hasRobotsTxt: boolean;
    hasSitemap: boolean;
    hasCanonicalUrl: boolean;
    hasOpenGraph: boolean;
    hasTwitterCards: boolean;
    hasHttps: boolean;
    mobileFriendly: boolean;
  };
  performance: {
    totalImages: number;
    unoptimizedImages: number;
    renderBlockingResources: number;
    totalJsPayload: string;
    lighthouseScore: number | null;
    lcp: number | null;
    cls: number | null;
    inp: number | null;
    fcp: number | null;
    ttfb: number | null;
    speedIndex: number | null;
    totalResources: number;
    totalCssSize: string;
    hasCompression: boolean;
    hasCaching: boolean;
    hasCdn: boolean;
    imageFormats: Record<string, number>;
  };
  ux: {
    hasCtaAboveFold: boolean;
    ctaClarity: number;
    readabilityScore: number;
    spacingHierarchy: boolean;
    hasTrustSignals: boolean;
    mobileFriendly: boolean;
    visualHierarchy: number;
    hasContactInfo: boolean;
    hasTestimonials: boolean;
    hasSocialProof: boolean;
  };
  accessibility: {
    hasSemanticHtml: boolean;
    contrastIssues: number;
    missingAriaLabels: number;
    keyboardNavigationIssues: number;
    missingAltAttributes: number;
    hasSkipNavigation: boolean;
    hasLanguageAttr: boolean;
    hasFocusIndicators: boolean;
    formLabelsMissing: number;
    hasLandmarkRegions: boolean;
  };
  conversion: {
    ctaQuality: number;
    formFriction: number;
    copywritingScore: number;
    landingPageWeaknesses: number;
    missingTrustIndicators: number;
    hasUrgencyElements: boolean;
    hasValueProposition: boolean;
    hasRiskReversal: boolean;
    hasMultipleCtas: boolean;
  };
}

export type AuditCategory = "seo" | "performance" | "ux" | "accessibility" | "conversion";

export const SCORE_WEIGHTS: Record<AuditCategory, number> = {
  seo: 0.25,
  performance: 0.25,
  ux: 0.20,
  conversion: 0.20,
  accessibility: 0.10,
};

export const CONFIDENCE_THRESHOLD = 60;

export interface AuditEvidenceData {
  missingAltImages: AuditEvidence[];
  missingAriaLabels: AuditEvidence[];
  formLabelsMissing: AuditEvidence[];
  unoptimizedImages: AuditEvidence[];
  renderBlockingResources: AuditEvidence[];
  trustSignals: AuditEvidence[];
  ctaElements: AuditEvidence[];
  formFields: AuditEvidence[];
  headingHierarchy: AuditEvidence[];
  axeViolations: AuditEvidence[];
  axeViolationSummaries: A11yViolationSummary[];
}

export interface A11yViolationSummary {
  ruleId: string;
  impact: "critical" | "serious" | "moderate" | "minor";
  description: string;
  help: string;
  nodeCount: number;
}
