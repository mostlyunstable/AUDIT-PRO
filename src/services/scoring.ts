import type {
  RawAuditData,
  AuditScores,
  AuditIssue,
  AuditRecommendation,
  AuditEvidence,
  AuditEvidenceData,
} from "@/types/audit";
import { SCORE_WEIGHTS, CONFIDENCE_THRESHOLD, type AuditCategory } from "@/types/audit";

export function calculateScores(raw: RawAuditData, evidence: AuditEvidenceData): AuditScores {
  const seo = calculateSeoScore(raw);
  const performance = calculatePerformanceScore(raw);
  const ux = calculateUxScore(raw);
  const accessibility = calculateAccessibilityScore(raw, evidence);
  const conversion = calculateConversionScore(raw);

  const overall =
    seo * SCORE_WEIGHTS.seo +
    performance * SCORE_WEIGHTS.performance +
    ux * SCORE_WEIGHTS.ux +
    conversion * SCORE_WEIGHTS.conversion +
    accessibility * SCORE_WEIGHTS.accessibility;

  return {
    seo: Math.round(seo),
    performance: Math.round(performance),
    ux: Math.round(ux),
    accessibility: Math.round(accessibility),
    conversion: Math.round(conversion),
    overall: Math.round(overall),
  };
}

function calculateSeoScore(raw: RawAuditData): number {
  let score = 0;

  if (raw.seo.titleTag) score += 10;
  if (raw.seo.titleTagLength >= 30 && raw.seo.titleTagLength <= 60) score += 10;
  if (raw.seo.metaDescription) score += 10;
  if (raw.seo.metaDescriptionLength >= 120 && raw.seo.metaDescriptionLength <= 160) score += 10;
  if (raw.seo.h1Count === 1) score += 10;
  if (raw.seo.headingHierarchy) score += 8;
  if (raw.seo.missingAltText === 0) score += 8;
  if (raw.seo.hasStructuredData) score += 10;
  if (raw.seo.internalLinks > 3) score += 7;
  if (raw.seo.hasRobotsTxt) score += 5;
  if (raw.seo.hasSitemap) score += 5;
  if (raw.seo.hasCanonicalUrl) score += 5;
  if (raw.seo.hasOpenGraph) score += 5;
  if (raw.seo.hasHttps) score += 4;
  if (raw.seo.mobileFriendly) score += 3;

  return Math.min(100, score);
}

function calculatePerformanceScore(raw: RawAuditData): number {
  if (raw.performance.lighthouseScore !== null) {
    return raw.performance.lighthouseScore;
  }

  let score = 100;

  if (raw.performance.unoptimizedImages > 0) {
    score -= raw.performance.unoptimizedImages * 5;
  }
  if (raw.performance.renderBlockingResources > 0) {
    score -= raw.performance.renderBlockingResources * 8;
  }
  if (!raw.performance.hasCompression) score -= 15;
  if (!raw.performance.hasCaching) score -= 10;
  if (!raw.performance.hasCdn) score -= 5;

  return Math.max(0, Math.min(100, score));
}

function calculateUxScore(raw: RawAuditData): number {
  let score = 0;

  if (raw.ux.hasCtaAboveFold) score += 20;
  score += raw.ux.ctaClarity * 0.15;
  score += raw.ux.readabilityScore * 0.15;
  if (raw.ux.spacingHierarchy) score += 10;
  if (raw.ux.hasTrustSignals) score += 10;
  if (raw.ux.mobileFriendly) score += 15;
  score += raw.ux.visualHierarchy * 0.1;
  if (raw.ux.hasContactInfo) score += 5;
  if (raw.ux.hasTestimonials) score += 5;
  if (raw.ux.hasSocialProof) score += 5;

  return Math.min(100, score);
}

function calculateAccessibilityScore(raw: RawAuditData, evidence: AuditEvidenceData): number {
  let score = 100;

  if (!raw.accessibility.hasSemanticHtml) score -= 15;

  const missingAltCount = evidence.missingAltImages.length;
  if (missingAltCount > 0) score -= Math.min(30, missingAltCount * 5);

  const missingNameCount = evidence.missingAriaLabels.length;
  if (missingNameCount > 0) score -= Math.min(25, missingNameCount * 5);

  const missingLabelCount = evidence.formLabelsMissing.length;
  if (missingLabelCount > 0) score -= Math.min(25, missingLabelCount * 5);

  const contrastViolation = evidence.axeViolationSummaries.find(v => v.ruleId === "color-contrast");
  if (contrastViolation) score -= Math.min(15, contrastViolation.nodeCount * 5);

  if (evidence.axeViolationSummaries.some(v => v.ruleId === "tabindex")) score -= 10;
  if (evidence.axeViolationSummaries.some(v => v.ruleId === "html-has-lang")) score -= 10;
  if (evidence.axeViolationSummaries.some(v => v.ruleId === "page-has-heading-one")) score -= 10;
  if (!evidence.axeViolationSummaries.some(v => v.ruleId === "landmark-one-main")) score -= 5;

  return Math.max(0, Math.min(100, score));
}

function calculateConversionScore(raw: RawAuditData): number {
  let score = 0;

  score += raw.conversion.ctaQuality * 0.2;
  if (raw.conversion.formFriction <= 3) score += 15;
  else if (raw.conversion.formFriction <= 6) score += 8;
  else score -= Math.min(15, (raw.conversion.formFriction - 6) * 3);
  score += raw.conversion.copywritingScore * 0.15;
  if (raw.conversion.landingPageWeaknesses === 0) score += 10;
  else score -= raw.conversion.landingPageWeaknesses * 4;
  if (raw.conversion.missingTrustIndicators === 0) score += 10;
  else score -= raw.conversion.missingTrustIndicators * 3;
  if (raw.conversion.hasUrgencyElements) score += 3;
  if (raw.conversion.hasValueProposition) score += 5;
  if (raw.conversion.hasRiskReversal) score += 3;
  if (raw.conversion.hasMultipleCtas) score += 4;

  return Math.max(0, Math.min(100, score));
}

function getScoreLevel(score: number): "critical" | "high" | "medium" | "low" {
  if (score < 40) return "critical";
  if (score < 60) return "high";
  if (score < 80) return "medium";
  return "low";
}

function getSelectorEvidence(evidence: AuditEvidence[], max: number = 5): AuditEvidence[] {
  return evidence.slice(0, max);
}

export function generateIssues(raw: RawAuditData, scores: AuditScores, evidence: AuditEvidenceData): AuditIssue[] {
  const issues: AuditIssue[] = [];
  let id = 1;

  if (!raw.seo.titleTag) {
    issues.push({
      id: `issue-${id++}`,
      category: "seo",
      severity: "critical",
      title: "Missing Title Tag",
      description: "Your page has no title tag, which is one of the most important SEO elements.",
      whyItMatters: "Title tags are the first thing users see in search results and directly impact click-through rates.",
      businessImpact: "Without a title tag, your page may not appear in search results at all, losing potential customers.",
      fix: "Add a descriptive title tag between 30-60 characters that includes your primary keyword. Example: <title>AI Website Audit Tool | Free SEO Analysis</title>",
      evidence: [{ selector: "head > title", element: "title", value: "(missing)" }],
      source: "HTML <head> element",
      confidence: 100,
    });
  } else if (raw.seo.titleTagLength > 60 || raw.seo.titleTagLength < 30) {
    issues.push({
      id: `issue-${id++}`,
      category: "seo",
      severity: "medium",
      title: "Suboptimal Title Tag Length",
      description: `Your title tag is ${raw.seo.titleTagLength} characters. Optimal length is 30-60 characters.`,
      whyItMatters: "Titles that are too long get truncated in search results, while too short titles miss keyword opportunities.",
      businessImpact: "Truncated titles may reduce click-through rates in search results.",
      fix: `Revise your title tag to be between 30-60 characters. Current: "${raw.seo.titleTag}"`,
      evidence: [{ selector: "head > title", element: "title", attribute: "length", value: String(raw.seo.titleTagLength), snippet: raw.seo.titleTag || "" }],
      source: "HTML <head> element",
      confidence: 95,
    });
  }

  if (!raw.seo.metaDescription) {
    issues.push({
      id: `issue-${id++}`,
      category: "seo",
      severity: "critical",
      title: "Missing Meta Description",
      description: "Your page has no meta description.",
      whyItMatters: "Meta descriptions appear below your title in search results and influence whether users click.",
      businessImpact: "Pages without meta descriptions may have lower click-through rates in search results.",
      fix: "Add a compelling meta description between 120-160 characters. Include a call-to-action and primary keyword.",
      evidence: [{ selector: 'meta[name="description"]', element: "meta", value: "(missing)" }],
      source: "HTML <head> meta tags",
      confidence: 100,
    });
  } else if (raw.seo.metaDescriptionLength > 160 || raw.seo.metaDescriptionLength < 120) {
    issues.push({
      id: `issue-${id++}`,
      category: "seo",
      severity: "medium",
      title: "Suboptimal Meta Description Length",
      description: `Your meta description is ${raw.seo.metaDescriptionLength} characters. Optimal is 120-160.`,
      whyItMatters: "Incorrect length leads to truncation or missed opportunities in search results.",
      businessImpact: "Can reduce click-through rates by 5-10%.",
      fix: "Adjust your meta description to 120-160 characters. Make it compelling and include a CTA.",
      evidence: [{ selector: 'meta[name="description"]', element: "meta", attribute: "content", value: raw.seo.metaDescription || "", snippet: raw.seo.metaDescription?.slice(0, 160) || "" }],
      source: "HTML <head> meta tags",
      confidence: 95,
    });
  }

  if (raw.seo.h1Count === 0) {
    issues.push({
      id: `issue-${id++}`,
      category: "seo",
      severity: "critical",
      title: "Missing H1 Tag",
      description: "Your page has no H1 tag.",
      whyItMatters: "H1 tags tell search engines what your page is about and help with content structure.",
      businessImpact: "Missing H1 tags can make it harder for search engines to understand your page topic.",
      fix: "Add exactly one H1 tag at the top of your content that describes the page's main topic.",
      evidence: [{ selector: "body > h1", element: "h1", value: "(missing)" }],
      source: "HTML document body",
      confidence: 100,
    });
  } else if (raw.seo.h1Count > 1) {
    issues.push({
      id: `issue-${id++}`,
      category: "seo",
      severity: "medium",
      title: "Multiple H1 Tags Found",
      description: `Found ${raw.seo.h1Count} H1 tags. Best practice is exactly one.`,
      whyItMatters: "Multiple H1 tags confuse search engines about your page's primary topic.",
      businessImpact: "Can dilute your SEO authority and confuse ranking signals.",
      fix: "Keep one H1 tag and convert others to H2 or H3 tags.",
      evidence: [{ selector: "h1", element: "h1", attribute: "count", value: String(raw.seo.h1Count) }],
      source: "HTML document body",
      confidence: 95,
    });
  }

  if (raw.seo.missingAltText > 0) {
    issues.push({
      id: `issue-${id++}`,
      category: "seo",
      severity: "high",
      title: "Missing Image Alt Text",
      description: `${raw.seo.missingAltText} images are missing alt text.`,
      whyItMatters: "Alt text helps search engines understand images and improves accessibility.",
      businessImpact: "Missing alt text reduces image search visibility and hurts accessibility.",
      fix: "Add descriptive alt text to all images. Describe what the image shows, not just 'image'.",
      evidence: getSelectorEvidence(evidence.missingAltImages),
      source: "HTML <img> elements",
      confidence: 100,
    });
  }

  if (!raw.seo.hasRobotsTxt) {
    issues.push({
      id: `issue-${id++}`,
      category: "seo",
      severity: "medium",
      title: "Missing robots.txt",
      description: "Your site doesn't have a robots.txt file.",
      whyItMatters: "robots.txt guides search engine crawlers on which pages to index.",
      businessImpact: "Without it, crawlers may index irrelevant pages or miss important ones.",
      fix: "Create a robots.txt file that allows indexing of important pages and blocks admin/private areas.",
      evidence: [{ selector: "/robots.txt", element: "file", value: "(not found)" }],
      source: "HTTP HEAD request to /robots.txt",
      confidence: 90,
    });
  }

  if (!raw.seo.hasSitemap) {
    issues.push({
      id: `issue-${id++}`,
      category: "seo",
      severity: "high",
      title: "Missing XML Sitemap",
      description: "No XML sitemap found.",
      whyItMatters: "Sitemaps help search engines discover and index your pages faster.",
      businessImpact: "New pages may take weeks longer to be indexed without a sitemap.",
      fix: "Generate an XML sitemap and submit it to Google Search Console.",
      evidence: [{ selector: "/sitemap.xml", element: "file", value: "(not found)" }],
      source: "HTTP HEAD request to /sitemap.xml",
      confidence: 90,
    });
  }

  if (!raw.seo.hasOpenGraph) {
    issues.push({
      id: `issue-${id++}`,
      category: "seo",
      severity: "medium",
      title: "Missing Open Graph Tags",
      description: "No Open Graph meta tags found for social media sharing.",
      whyItMatters: "Open Graph tags control how your page appears when shared on social media.",
      businessImpact: "Poor social sharing appearance may reduce social media engagement.",
      fix: 'Add og:title, og:description, og:image, and og:url meta tags to your page head.',
      evidence: [{ selector: 'meta[property="og:*"]', element: "meta", value: "(missing)" }],
      source: "HTML <head> meta tags",
      confidence: 95,
    });
  }

  if (!raw.seo.hasHttps) {
    issues.push({
      id: `issue-${id++}`,
      category: "seo",
      severity: "critical",
      title: "Site Not Using HTTPS",
      description: "Your site is not using HTTPS encryption.",
      whyItMatters: "HTTPS is a ranking factor and builds user trust.",
      businessImpact: "Google penalizes non-HTTPS sites, and browsers show 'Not Secure' warnings.",
      fix: "Install an SSL certificate and redirect all HTTP traffic to HTTPS.",
      evidence: [{ selector: "url", element: "protocol", value: "http" }],
      source: "URL protocol check",
      confidence: 100,
    });
  }

  if (raw.performance.unoptimizedImages > 0) {
    issues.push({
      id: `issue-${id++}`,
      category: "performance",
      severity: "high",
      title: "Unoptimized Images",
      description: `${raw.performance.unoptimizedImages} images could be optimized.`,
      whyItMatters: "Large images slow down page loading, especially on mobile devices.",
      businessImpact: "Large images slow down page loading, especially on mobile devices.",
      fix: "Compress images, use modern formats (WebP/AVIF), and implement lazy loading.",
      evidence: getSelectorEvidence(evidence.unoptimizedImages),
      source: "HTML <img> element analysis",
      confidence: 95,
    });
  }

  if (raw.performance.renderBlockingResources > 0) {
    issues.push({
      id: `issue-${id++}`,
      category: "performance",
      severity: "high",
      title: "Render-Blocking Resources",
      description: `${raw.performance.renderBlockingResources} render-blocking resources found.`,
      whyItMatters: "These resources prevent the page from rendering quickly.",
      businessImpact: "Render-blocking resources can delay initial page rendering.",
      fix: "Defer non-critical CSS/JS, use async loading, and inline critical styles.",
      evidence: getSelectorEvidence(evidence.renderBlockingResources),
      source: "HTML <link> and <script> element analysis",
      confidence: 90,
    });
  }

  if (!raw.performance.hasCompression) {
    issues.push({
      id: `issue-${id++}`,
      category: "performance",
      severity: "high",
      title: "No Gzip/Brotli Compression",
      description: "Your server doesn't use compression.",
      whyItMatters: "Compression reduces file sizes by 60-80%, dramatically improving load times.",
      businessImpact: "Uncompressed resources transfer more data over the network.",
      fix: "Enable Gzip or Brotli compression on your server.",
      evidence: [{ selector: "response-headers", element: "header", attribute: "Content-Encoding", value: "(missing)" }],
      source: "HTTP response headers",
      confidence: 95,
    });
  }

  if (raw.performance.lcp !== null && raw.performance.lcp > 2500) {
    issues.push({
      id: `issue-${id++}`,
      category: "performance",
      severity: raw.performance.lcp > 4000 ? "critical" : "high",
      title: "Poor Largest Contentful Paint (LCP)",
      description: `LCP is ${(raw.performance.lcp / 1000).toFixed(1)}s. Target is under 2.5s.`,
      whyItMatters: "LCP measures how quickly the main content loads. It's a Core Web Vital.",
      businessImpact: "Slow LCP can lead to higher bounce rates as users wait for content to load.",
      fix: "Optimize hero images, use CDN, pre-load critical resources, and reduce server response time.",
      evidence: [{ selector: "performance-metrics", element: "metric", attribute: "LCP", value: `${(raw.performance.lcp / 1000).toFixed(1)}s` }],
      source: "PageSpeed Insights API (Lighthouse)",
      confidence: 95,
    });
  }

  if (raw.performance.cls !== null && raw.performance.cls > 0.1) {
    issues.push({
      id: `issue-${id++}`,
      category: "performance",
      severity: raw.performance.cls > 0.25 ? "critical" : "high",
      title: "High Cumulative Layout Shift (CLS)",
      description: `CLS is ${raw.performance.cls.toFixed(3)}. Target is under 0.1.`,
      whyItMatters: "CLS measures visual stability. High CLS frustrates users.",
      businessImpact: "High CLS frustrates users as content jumps around while reading.",
      fix: "Set explicit dimensions for images/videos, avoid dynamic content injection above the fold.",
      evidence: [{ selector: "performance-metrics", element: "metric", attribute: "CLS", value: raw.performance.cls.toFixed(3) }],
      source: "PageSpeed Insights API (Lighthouse)",
      confidence: 95,
    });
  }

  if (raw.performance.inp !== null && raw.performance.inp > 200) {
    issues.push({
      id: `issue-${id++}`,
      category: "performance",
      severity: raw.performance.inp > 500 ? "critical" : "high",
      title: "Poor Interaction to Next Paint (INP)",
      description: `INP is ${raw.performance.inp}ms. Target is under 200ms.`,
      whyItMatters: "INP measures responsiveness to user interactions. It's a Core Web Vital.",
      businessImpact: "Slow INP makes your site feel unresponsive, leading users to leave.",
      fix: "Reduce main thread work, break up long tasks, and defer non-critical JavaScript.",
      evidence: [{ selector: "performance-metrics", element: "metric", attribute: "INP", value: `${raw.performance.inp}ms` }],
      source: "PageSpeed Insights API (Lighthouse)",
      confidence: 95,
    });
  }

  if (raw.performance.lcp === null && raw.performance.cls === null && raw.performance.inp === null) {
    issues.push({
      id: `issue-${id++}`,
      category: "performance",
      severity: "medium",
      title: "Core Web Vitals Not Measured",
      description: "PageSpeed Insights was unable to measure Core Web Vitals for this URL.",
      whyItMatters: "Without real metrics, we cannot identify specific performance bottlenecks.",
      businessImpact: "Manual testing recommended to identify LCP, CLS, and INP issues.",
      fix: "Test your site manually at web.dev/measure or using Chrome DevTools Lighthouse tab.",
      evidence: [],
      source: "PageSpeed Insights API — metrics unavailable",
      confidence: 50,
    });
  }

  if (!raw.ux.hasCtaAboveFold) {
    issues.push({
      id: `issue-${id++}`,
      category: "conversion",
      severity: "high",
      title: "No Clear Call-to-Action",
      description: "No prominent call-to-action found on the page.",
      whyItMatters: "A clear CTA guides users toward the desired action and improves conversion.",
      businessImpact: "Without a clear CTA, users may not know what action to take next.",
      fix: "Add a prominent, action-oriented CTA button that stands out visually.",
      evidence: [{ selector: "button, [role='button'], a[class*='cta']", element: "interactive", value: "(no CTA found)" }],
      source: "DOM query for CTA elements",
      confidence: 85,
    });
  }

  if (!raw.ux.hasTrustSignals) {
    issues.push({
      id: `issue-${id++}`,
      category: "conversion",
      severity: "high",
      title: "Missing Trust Signals",
      description: "No trust badges, testimonials, or social proof visible.",
      whyItMatters: "Trust signals reduce buyer anxiety and increase confidence.",
      businessImpact: "Trust signals help establish credibility with potential customers.",
      fix: "Add customer logos, testimonials, security badges, or case studies.",
      evidence: [{ selector: "[class*='testimonial'], [class*='review'], [class*='trust']", element: "section", value: "(not found)" }],
      source: "DOM query for trust signal elements",
      confidence: 75,
    });
  }

  if (raw.accessibility.missingAltAttributes > 0) {
    issues.push({
      id: `issue-${id++}`,
      category: "accessibility",
      severity: "critical",
      title: "Images Missing Alt Text",
      description: `${raw.accessibility.missingAltAttributes} image(s) have no alt attribute. Screen readers cannot describe these images.`,
      whyItMatters: "Without alt text, visually impaired users cannot understand what the image shows.",
      businessImpact: "Excludes users who rely on screen readers. May violate WCAG 2.1 SC 1.1.1.",
      fix: 'Add alt="description" to informative images. Use alt="" for decorative images.',
      evidence: getSelectorEvidence(evidence.missingAltImages),
      source: "axe-core rule: image-alt",
      confidence: 100,
    });
  }

  if (raw.accessibility.missingAriaLabels > 0) {
    issues.push({
      id: `issue-${id++}`,
      category: "accessibility",
      severity: "critical",
      title: "Interactive Elements Missing Accessible Names",
      description: `${raw.accessibility.missingAriaLabels} button(s) or link(s) have no accessible name. Screen readers announce these as "blank".`,
      whyItMatters: "Screen reader users cannot determine the purpose of unlabeled interactive elements.",
      businessImpact: "Excludes users who rely on assistive technologies. May violate WCAG 2.1 SC 4.1.2.",
      fix: "Add visible text content, aria-label, or aria-labelledby to each button and link.",
      evidence: getSelectorEvidence(evidence.missingAriaLabels),
      source: "axe-core rules: button-name, link-name",
      confidence: 100,
    });
  }

  if (raw.accessibility.formLabelsMissing > 0) {
    issues.push({
      id: `issue-${id++}`,
      category: "accessibility",
      severity: "critical",
      title: "Form Inputs Missing Labels",
      description: `${raw.accessibility.formLabelsMissing} form input(s) have no associated label. Screen readers cannot announce what data to enter.`,
      whyItMatters: "Unlabeled form inputs make forms unusable for screen reader users.",
      businessImpact: "Leads to form abandonment for users with disabilities. May violate WCAG 2.1 SC 1.3.1.",
      fix: "Add a <label> element with for/id attributes, or add aria-label to each form input.",
      evidence: getSelectorEvidence(evidence.formLabelsMissing),
      source: "axe-core rule: label",
      confidence: 100,
    });
  }

  if (raw.accessibility.contrastIssues > 0) {
    issues.push({
      id: `issue-${id++}`,
      category: "accessibility",
      severity: "high",
      title: "Insufficient Color Contrast",
      description: `${raw.accessibility.contrastIssues} element(s) have insufficient color contrast.`,
      whyItMatters: "Low contrast text is difficult or impossible to read for users with low vision.",
      businessImpact: "Excludes users with low vision. May violate WCAG 2.1 SC 1.4.3.",
      fix: "Ensure text has at least 4.5:1 contrast ratio with its background. Use WebAIM contrast checker.",
      evidence: getSelectorEvidence(evidence.axeViolations.filter(e => e.attribute === "color-contrast")),
      source: "axe-core rule: color-contrast",
      confidence: 100,
    });
  }

  if (!raw.accessibility.hasLanguageAttr) {
    issues.push({
      id: `issue-${id++}`,
      category: "accessibility",
      severity: "high",
      title: "Missing Language Attribute",
      description: "The <html> element is missing a lang attribute.",
      whyItMatters: "Screen readers use the lang attribute to select the correct pronunciation.",
      businessImpact: "Screen readers may pronounce content in the wrong language. May violate WCAG 2.1 SC 3.1.1.",
      fix: 'Add lang="en" (or appropriate language code) to the <html> element.',
      evidence: [{ selector: "html", element: "html", attribute: "lang", value: "(missing)" }],
      source: "axe-core rule: html-has-lang",
      confidence: 100,
    });
  }

  if (raw.accessibility.keyboardNavigationIssues > 0) {
    issues.push({
      id: `issue-${id++}`,
      category: "accessibility",
      severity: "high",
      title: "Positive tabindex Values Found",
      description: "Elements with tabindex > 0 disrupt the natural tab order.",
      whyItMatters: "Positive tabindex values create an unpredictable tab order that confuses keyboard users.",
      businessImpact: "Makes keyboard navigation unreliable. May violate WCAG 2.1 SC 2.4.3.",
      fix: "Use tabindex='0' to add elements to natural tab order, or tabindex='-1' for programmatic focus only.",
      evidence: getSelectorEvidence(evidence.axeViolations.filter(e => e.attribute === "tabindex")),
      source: "axe-core rule: tabindex",
      confidence: 100,
    });
  }

  if (raw.conversion.formFriction > 6) {
    issues.push({
      id: `issue-${id++}`,
      category: "conversion",
      severity: "medium",
      title: "High Form Friction",
      description: `Forms have ${raw.conversion.formFriction} extra fields beyond the 3-field baseline.`,
      whyItMatters: "Every additional form field reduces completion rates.",
      businessImpact: "Excessive form fields can cause users to abandon the form.",
      fix: "Remove non-essential fields. Ask only for what you need at this stage.",
      evidence: getSelectorEvidence(evidence.formFields),
      source: "HTML <form> element field count",
      confidence: 80,
    });
  }

  return issues.filter((issue) => issue.confidence >= CONFIDENCE_THRESHOLD);
}

export function generateRecommendations(
  raw: RawAuditData,
  scores: AuditScores,
  issues: AuditIssue[]
): AuditRecommendation[] {
  const recommendations: AuditRecommendation[] = [];
  let id = 1;

  if (scores.seo < 70) {
    const seoIssues = issues.filter((i) => i.category === "seo");
    if (seoIssues.length > 0) {
      const allEvidence = seoIssues.flatMap((i) => i.evidence);
      const avgConfidence = Math.round(seoIssues.reduce((sum, i) => sum + i.confidence, 0) / seoIssues.length);
      recommendations.push({
        id: `rec-${id++}`,
        category: "seo",
        priority: getScoreLevel(scores.seo),
        title: "Comprehensive SEO Overhaul",
        issue: `Your SEO score is ${scores.seo}/100, indicating significant gaps in search optimization.`,
        whyItMatters: "SEO drives organic traffic to your website. Poor SEO makes your site harder to find in search results.",
        businessImpact: "Improving SEO can help increase organic traffic and reduce customer acquisition costs.",
        exactFix: seoIssues.map((i) => `- ${i.title}: ${i.fix}`).join("\n"),
        evidence: allEvidence.slice(0, 5),
        source: `Derived from ${seoIssues.length} SEO issues`,
        confidence: avgConfidence,
      });
    }
  }

  if (scores.performance < 70) {
    const perfIssues = issues.filter((i) => i.category === "performance");
    if (perfIssues.length > 0) {
      const allEvidence = perfIssues.flatMap((i) => i.evidence);
      const avgConfidence = Math.round(perfIssues.reduce((sum, i) => sum + i.confidence, 0) / perfIssues.length);
      recommendations.push({
        id: `rec-${id++}`,
        category: "performance",
        priority: getScoreLevel(scores.performance),
        title: "Speed Optimization Required",
        issue: `Performance score of ${scores.performance}/100 means your site loads slowly.`,
        whyItMatters: "Slow-loading sites frustrate users and can lead to higher bounce rates.",
        businessImpact: "Improving page load speed can improve user experience and engagement.",
        exactFix: perfIssues.map((i) => `- ${i.title}: ${i.fix}`).join("\n"),
        evidence: allEvidence.slice(0, 5),
        source: `Derived from ${perfIssues.length} performance issues`,
        confidence: avgConfidence,
      });
    }
  }

  if (scores.ux < 70) {
    const uxIssues = issues.filter((i) => i.category === "ux" || i.category === "conversion");
    if (uxIssues.length > 0) {
      const allEvidence = uxIssues.flatMap((i) => i.evidence);
      const avgConfidence = Math.round(uxIssues.reduce((sum, i) => sum + i.confidence, 0) / uxIssues.length);
      recommendations.push({
        id: `rec-${id++}`,
        category: "ux",
        priority: getScoreLevel(scores.ux),
        title: "User Experience Needs Improvement",
        issue: `UX score of ${scores.ux}/100 suggests users may struggle to navigate or convert.`,
        whyItMatters: "Good UX keeps users engaged and guides them toward conversion actions.",
        businessImpact: "Investing in UX can improve user satisfaction and reduce support costs.",
        exactFix: uxIssues.map((i) => `- ${i.title}: ${i.fix}`).join("\n"),
        evidence: allEvidence.slice(0, 5),
        source: `Derived from ${uxIssues.length} UX/conversion issues`,
        confidence: avgConfidence,
      });
    }
  }

  if (scores.accessibility < 70) {
    const a11yIssues = issues.filter((i) => i.category === "accessibility");
    if (a11yIssues.length > 0) {
      const allEvidence = a11yIssues.flatMap((i) => i.evidence);
      const avgConfidence = Math.round(a11yIssues.reduce((sum, i) => sum + i.confidence, 0) / a11yIssues.length);
      recommendations.push({
        id: `rec-${id++}`,
        category: "accessibility",
        priority: getScoreLevel(scores.accessibility),
        title: "Accessibility Compliance Needed",
        issue: `Accessibility score of ${scores.accessibility}/100 means your site excludes many users.`,
        whyItMatters: "Accessible sites serve everyone better, including users with disabilities.",
        businessImpact: "Non-compliant sites may lose potential customers and face legal risks.",
        exactFix: a11yIssues.map((i) => `- ${i.title}: ${i.fix}`).join("\n"),
        evidence: allEvidence.slice(0, 5),
        source: `Derived from ${a11yIssues.length} accessibility issues`,
        confidence: avgConfidence,
      });
    }
  }

  if (scores.conversion < 70) {
    const convIssues = issues.filter((i) => i.category === "conversion");
    if (convIssues.length > 0) {
      const allEvidence = convIssues.flatMap((i) => i.evidence);
      const avgConfidence = Math.round(convIssues.reduce((sum, i) => sum + i.confidence, 0) / convIssues.length);
      recommendations.push({
        id: `rec-${id++}`,
        category: "conversion",
        priority: getScoreLevel(scores.conversion),
        title: "Conversion Rate Optimization Required",
        issue: `Conversion score of ${scores.conversion}/100 indicates missed opportunities.`,
        whyItMatters: "Your website exists to convert visitors into customers. Optimizing conversion improves results.",
        businessImpact: "Optimizing conversions can help maximize the value of your existing traffic.",
        exactFix: convIssues.map((i) => `- ${i.title}: ${i.fix}`).join("\n"),
        evidence: allEvidence.slice(0, 5),
        source: `Derived from ${convIssues.length} conversion issues`,
        confidence: avgConfidence,
      });
    }
  }

  const criticalIssues = issues.filter((i) => i.severity === "critical");
  if (criticalIssues.length > 0) {
    const allEvidence = criticalIssues.flatMap((i) => i.evidence);
    const avgConfidence = Math.round(criticalIssues.reduce((sum, i) => sum + i.confidence, 0) / criticalIssues.length);
    recommendations.push({
      id: `rec-${id++}`,
      category: "general",
      priority: "critical",
      title: "Critical Issues Require Immediate Attention",
      issue: `Found ${criticalIssues.length} critical ${criticalIssues.length === 1 ? "issue" : "issues"} that ${criticalIssues.length === 1 ? "is" : "are"} worth addressing.`,
      whyItMatters: "Critical issues can significantly impact your site's functionality or user experience.",
      businessImpact: "Addressing critical issues can improve your site's performance and user trust.",
      exactFix: criticalIssues.map((i) => `- ${i.title}: ${i.fix}`).join("\n"),
      evidence: allEvidence.slice(0, 5),
      source: `Derived from ${criticalIssues.length} critical issues`,
      confidence: avgConfidence,
    });
  }

  return recommendations.filter((rec) => rec.confidence >= CONFIDENCE_THRESHOLD);
}
