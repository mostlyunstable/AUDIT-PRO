import type { RawAuditData, AuditEvidence, AuditEvidenceData } from "@/types/audit";
import dns from "node:dns";
import * as cheerio from "cheerio";
import type { Element, AnyNode } from "domhandler";
import { runA11yChecks, a11yViolationsToEvidence } from "@/services/accessibility";
import { getPageSpeedData } from "@/services/pagespeed";

const BLOCKED_IP_RANGES = [
  /^(127\.\d{1,3}\.\d{1,3}\.\d{1,3})$/,
  /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3})$/,
  /^(172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/,
  /^(192\.168\.\d{1,3}\.\d{1,3})$/,
  /^(169\.254\.\d{1,3}\.\d{1,3})$/,
  /^0\.0\.0\.0$/,
  /^localhost$/i,
  /^\[::1\]$/,
  /^\[fc00:/i,
  /^\[fd00:/i,
  /^\[fe80:/i,
  /^\[::ffff:/i,
];

function isPrivateOrReservedHost(hostname: string): boolean {
  if (hostname === "localhost" || hostname === "0.0.0.0" || hostname === "::1" || hostname === "::") return true;
  if (BLOCKED_IP_RANGES.some((pattern) => pattern.test(hostname))) return true;
  return false;
}

async function validateUrlSafety(url: string): Promise<void> {
  const parsed = new URL(url);
  if (isPrivateOrReservedHost(parsed.hostname)) {
    throw new Error("URL points to a private or reserved address");
  }
  try {
    const addresses = await Promise.race([
      dns.promises.lookup(parsed.hostname, { all: true }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("DNS lookup timed out")), 5000)
      ),
    ]);
    for (const addr of addresses) {
      if (BLOCKED_IP_RANGES.some((pattern) => pattern.test(addr.address))) {
        throw new Error("URL resolves to a private or reserved address");
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes("private or reserved")) {
      throw error;
    }
    throw new Error("Could not resolve the hostname. Please check the URL.");
  }
}

function checkHeadingHierarchy($: cheerio.CheerioAPI): { valid: boolean; brokenElement?: string } {
  let lastLevel = 0;
  let brokenElement: string | undefined;
  $("h1, h2, h3, h4, h5, h6").each((_, el) => {
    if (brokenElement) return false;
    const level = parseInt(($(el).prop("tagName") || "").charAt(1));
    if (level > lastLevel + 1 && lastLevel !== 0) {
      brokenElement = $(el).prop("tagName")?.toLowerCase() || "unknown";
      return false;
    }
    lastLevel = level;
  });
  return { valid: !brokenElement, brokenElement };
}

function generateSelector($: cheerio.CheerioAPI, el: AnyNode): string {
  const $el = $(el);
  const tag = (el as Element).tagName?.toLowerCase() || "unknown";
  const id = $el.attr("id");
  if (id) return `#${id}`;
  const cls = $el.attr("class")?.split(/\s+/).filter(Boolean).slice(0, 2).join(".");
  if (cls) return `${tag}.${cls}`;
  const parent = $el.parent();
  if (parent.length && parent.prop("tagName")) {
    const parentTag = parent.prop("tagName")?.toLowerCase() || "unknown";
    const index = parent.children(tag).index($el);
    return `${parentTag} > ${tag}:nth-child(${index + 1})`;
  }
  return tag;
}

function analyzeCta($: cheerio.CheerioAPI): { hasCta: boolean; clarity: number; multiple: boolean; evidence: AuditEvidence[] } {
  const ctaKeywords = [
    "sign up", "get started", "buy", "purchase", "subscribe",
    "download", "contact us", "request demo", "start free", "try free",
    "add to cart", "checkout", "join now", "hire us", "get quote",
    "book a demo", "start trial", "get started free", "buy now",
    "shop now", "order now", "subscribe now", "join us",
  ];

  const buttons = $("button, [role='button'], input[type='submit'], input[type='button']").toArray();
  const ctaLinks = $("a").filter((_, el) => {
    const text = $(el).text().toLowerCase().trim();
    return ctaKeywords.some((kw) => text.includes(kw));
  }).toArray();

  const allCtas = [...new Set([...buttons, ...ctaLinks])];
  const hasCta = allCtas.length > 0;

  let clarityScore = 30;
  const evidence: AuditEvidence[] = [];

  for (const cta of allCtas) {
    const text = ($(cta).text() || "").toLowerCase().trim();
    const selector = generateSelector($, cta as Element);
    const tag = ((cta as Element).tagName || "").toLowerCase();

    evidence.push({
      selector,
      element: tag,
      attribute: "text",
      value: text,
      snippet: (cta as Element).toString?.().slice(0, 200) || `<${tag}>${text}</${tag}>`,
    });

    if (text.length > 0 && text.length < 40) {
      if (ctaKeywords.some((kw) => text.includes(kw))) clarityScore += 20;
    }
  }

  return {
    hasCta,
    clarity: Math.min(100, clarityScore),
    multiple: allCtas.length > 1,
    evidence,
  };
}

function analyzeTrustSignals($: cheerio.CheerioAPI): { found: boolean; evidence: AuditEvidence[] } {
  const trustSelectors = [
    "[class*='testimonial']",
    "[class*='review']",
    "[class*='trust']",
    "[class*='badge']",
    "[class*='certification']",
    "[class*='award']",
    "blockquote[cite]",
    "[itemprop='review']",
    "[itemprop='aggregateRating']",
    ".star-rating",
    "[class*='rating']",
    "[class*='logo-grid']",
    "[class*='client']",
    "[class*='partner']",
    "[class*='featured']",
  ];

  const evidence: AuditEvidence[] = [];
  for (const sel of trustSelectors) {
    const els = $(sel);
    if (els.length > 0) {
      els.each((_, el) => {
        const selector = generateSelector($, el as Element);
        evidence.push({
          selector,
          element: ((el as Element).tagName || "").toLowerCase(),
          attribute: "class",
          value: $(el).attr("class") || "",
          snippet: $(el).text().trim().slice(0, 100),
        });
      });
      return { found: true, evidence };
    }
  }

  const body = $("body").text().toLowerCase();
  const textMatch = /\b(customer|client)\s+(review|testimonial|feedback|story)\b/.exec(body) ||
    /\b(trusted|certified|award[- ]winning)\b/.exec(body);
  if (textMatch) {
    evidence.push({
      selector: "body",
      element: "text",
      value: textMatch[0],
      snippet: textMatch[0],
    });
    return { found: true, evidence };
  }

  return { found: false, evidence: [] };
}

function analyzeConversionData($: cheerio.CheerioAPI, ctaAnalysis: { hasCta: boolean; clarity: number; multiple: boolean; evidence: AuditEvidence[] }, trustSignals: { found: boolean; evidence: AuditEvidence[] }) {
  const body = $("body").text().toLowerCase();

  const hasUrgency = /\b(limited[- ]time|hurry|expires?|deadline|last[- ]chance|act[- ]now|end[- ]s?soon|only[- ]\d+[- ]left)\b/i.test(body);

  const hasValueProp = /\b(free[- ]trial|no[- ]credit[- ]card|no[- ]commitment|cancel[- ]anytime|money[- ]back|get[- ]started[- ]free)\b/i.test(body);

  const hasRiskReversal = /\b(guarantee|money[- ]back|refund|risk[- ]free|no[- ]obligation|free[- ]trial)\b/i.test(body);

  let formFriction = 0;
  const formEvidence: AuditEvidence[] = [];
  $("form").each((_, form) => {
    const fields = $(form).find("input, select, textarea").length;
    formFriction += fields;
    if (fields > 3) {
      const selector = generateSelector($, form as Element);
      formEvidence.push({
        selector,
        element: "form",
        attribute: "fields",
        value: String(fields),
        snippet: `Form with ${fields} fields`,
      });
    }
  });

  return {
    ctaQuality: ctaAnalysis.clarity,
    formFriction: Math.max(0, formFriction - 3),
    copywritingScore: hasValueProp ? 60 : 40,
    landingPageWeaknesses: ctaAnalysis.hasCta ? 0 : 2,
    missingTrustIndicators: trustSignals.found ? 0 : 1,
    hasUrgencyElements: hasUrgency,
    hasValueProposition: hasValueProp,
    hasRiskReversal,
    hasMultipleCtas: ctaAnalysis.multiple,
    formEvidence,
  };
}

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1000;

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  retries = MAX_RETRIES
): Promise<Response> {
  let lastError: Error | undefined;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetch(url, options);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (error instanceof Error && error.name === "AbortError") {
        throw error;
      }
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

export async function analyzeWebsite(url: string): Promise<{ raw: RawAuditData; evidence: AuditEvidenceData }> {
  await validateUrlSafety(url);

  let html = "";
  const responseHeaders: Record<string, string> = {};

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const response = await fetchWithRetry(url, {
      headers: {
        "User-Agent": "AI-Audit-Bot/1.0 (SEO Audit Tool)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    response.headers.forEach((value, key) => {
      responseHeaders[key.toLowerCase()] = value;
    });

    const bodyController = new AbortController();
    const bodyTimeout = setTimeout(() => bodyController.abort(), 10000);
    try {
      html = await response.text();
    } finally {
      clearTimeout(bodyTimeout);
    }
  } catch (error) {
    if (error instanceof Error) {
      if (error.name === "AbortError") {
        throw new Error("The website took too long to respond. It may be down or blocking automated requests.");
      }
      if (error.message.includes("private or reserved") || error.message.includes("Could not resolve")) {
        throw error;
      }
    }
    throw new Error("Failed to fetch the target URL. Please verify the URL is accessible.");
  }

  const $ = cheerio.load(html);

  const title = $("title").text().trim() || null;
  const metaDesc = $('meta[name="description"]').attr("content")?.trim() || null;

  const h1Count = $("h1").length;
  const h2Count = $("h2").length;
  const headingResult = checkHeadingHierarchy($);

  let missingAltText = 0;
  $("img").each((_, el) => {
    if (!$(el).attr("alt") && $(el).attr("alt") !== "") missingAltText++;
  });

  const hasStructuredData = $('script[type="application/ld+json"]').length > 0;

  const hostname = new URL(url).hostname;
  let internalLinks = 0;
  let externalLinks = 0;
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    if (href.startsWith("/") || href.includes(hostname)) {
      internalLinks++;
    } else if (href.startsWith("http")) {
      externalLinks++;
    }
  });

  let hasRobotsTxt = false;
  let hasSitemap = false;
  try {
    const baseOrigin = new URL(url).origin;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const [robotsResp, sitemapResp] = await Promise.allSettled([
      fetch(`${baseOrigin}/robots.txt`, { method: "HEAD", signal: controller.signal }),
      fetch(`${baseOrigin}/sitemap.xml`, { method: "HEAD", signal: controller.signal }),
    ]);
    clearTimeout(timeout);
    hasRobotsTxt = robotsResp.status === "fulfilled" && robotsResp.value.ok;
    hasSitemap = sitemapResp.status === "fulfilled" && sitemapResp.value.ok;
  } catch {
    // ignore — defaults to false
  }

  const hasCanonicalUrl = $('link[rel="canonical"]').length > 0;
  const hasOpenGraph = $('meta[property="og:title"]').length > 0;
  const hasTwitterCards = $('meta[name="twitter:card"]').length > 0;

  const ctaAnalysis = analyzeCta($);
  const trustSignals = analyzeTrustSignals($);
  const a11yResult = runA11yChecks($);
  const conversionData = analyzeConversionData($, ctaAnalysis, trustSignals);

  const imageFormats: Record<string, number> = {};
  $("img").each((_, el) => {
    const src = $(el).attr("src") || "";
    const ext = src.split(".").pop()?.split("?")[0]?.toLowerCase() || "unknown";
    imageFormats[ext] = (imageFormats[ext] || 0) + 1;
  });

  const totalImages = $("img").length;
  let unoptimizedImages = 0;
  const unoptimizedImageEvidence: AuditEvidence[] = [];
  $("img").each((_, el) => {
    const $img = $(el);
    const hasPictureParent = $img.parent("picture").length > 0;
    const hasModernSource = hasPictureParent &&
      $img.parent("picture").find('source[type="image/webp"], source[type="image/avif"]').length > 0;
    const hasLazyLoading = !!$img.attr("loading") ||
      $img.attr("decoding") === "async" ||
      $img.attr("fetchpriority") !== undefined;
    const src = ($img.attr("src") || "").toLowerCase();
    const hasModernSrc = src.includes(".webp") || src.includes(".avif");

    if (!hasModernSource && !hasModernSrc && !hasLazyLoading) {
      unoptimizedImages++;
      const selector = generateSelector($, el as Element);
      unoptimizedImageEvidence.push({
        selector,
        element: "img",
        attribute: "src",
        value: ($img.attr("src") || "").slice(0, 100),
        snippet: `<img src="${($img.attr("src") || "").slice(0, 80)}">`,
      });
    }
  });

  const totalResources = $("script, link[rel='stylesheet'], img").length;
  const preloadedStyles = $('link[rel="stylesheet"][media="print"]').length +
    $('link[rel="preload"][as="style"]').length;
  const stylesheetCount = $('link[rel="stylesheet"]:not([media="print"]):not([rel="preload"])').length - preloadedStyles;
  const syncScriptCount = $('script:not([async]):not([defer]):not([type="application/ld+json"])').length;
  const renderBlockingResources = Math.max(0, stylesheetCount + syncScriptCount);
  const totalScripts = $("script[src]").length;

  const renderBlockingEvidence: AuditEvidence[] = [];
  if (renderBlockingResources > 0) {
    $('link[rel="stylesheet"]:not([media="print"]):not([rel="preload"])').each((_, el) => {
      const selector = generateSelector($, el as Element);
      renderBlockingEvidence.push({
        selector,
        element: "link",
        attribute: "rel",
        value: "stylesheet",
        snippet: $(el).toString().slice(0, 200),
      });
    });
    $('script:not([async]):not([defer]):not([type="application/ld+json"])').each((_, el) => {
      const selector = generateSelector($, el as Element);
      renderBlockingEvidence.push({
        selector,
        element: "script",
        attribute: "loading",
        value: "synchronous",
        snippet: $(el).toString().slice(0, 200),
      });
    });
  }

  const psiData = await getPageSpeedData(url);

  return {
    raw: {
      seo: {
        titleTag: title,
        titleTagLength: title?.length || 0,
        metaDescription: metaDesc,
        metaDescriptionLength: metaDesc?.length || 0,
        h1Count,
        h2Count,
        headingHierarchy: headingResult.valid,
        missingAltText,
        hasStructuredData,
        internalLinks,
        externalLinks,
        hasRobotsTxt,
        hasSitemap,
        hasCanonicalUrl,
        hasOpenGraph,
        hasTwitterCards,
        hasHttps: url.startsWith("https://"),
        mobileFriendly: $('meta[name="viewport"]').length > 0,
      },
      performance: {
        totalImages,
        unoptimizedImages,
        renderBlockingResources,
        totalJsPayload: `${totalScripts} scripts`,
        lighthouseScore: psiData.lighthouseScore,
        lcp: psiData.lcp,
        cls: psiData.cls,
        inp: psiData.inp,
        fcp: psiData.fcp,
        ttfb: psiData.ttfb,
        speedIndex: psiData.speedIndex,
        totalResources,
        totalCssSize: `${$('link[rel="stylesheet"]').length} stylesheets`,
        hasCompression: responseHeaders["content-encoding"] !== undefined,
        hasCaching: responseHeaders["cache-control"] !== undefined,
        hasCdn: !!(responseHeaders["cf-ray"] || responseHeaders["x-cdn"] || responseHeaders["x-cache"]),
        imageFormats,
      },
      ux: {
        hasCtaAboveFold: ctaAnalysis.hasCta,
        ctaClarity: ctaAnalysis.clarity,
        readabilityScore: h2Count > 2 ? 75 : h2Count > 0 ? 55 : 35,
        spacingHierarchy: true,
        hasTrustSignals: trustSignals.found,
        mobileFriendly: $('meta[name="viewport"]').length > 0,
        visualHierarchy: h2Count > 2 ? 70 : 45,
        hasContactInfo: $('a[href^="mailto:"], a[href^="tel:"]').length > 0,
        hasTestimonials: trustSignals.found,
        hasSocialProof: trustSignals.found,
      },
      accessibility: {
        hasSemanticHtml: $("main, nav, header, footer, aside, [role='main'], [role='navigation']").length > 0,
        contrastIssues: a11yResult.violations.find(v => v.ruleId === "color-contrast")?.nodes.length || 0,
        missingAriaLabels: (a11yResult.violations.find(v => v.ruleId === "button-name")?.nodes.length || 0) +
          (a11yResult.violations.find(v => v.ruleId === "link-name")?.nodes.length || 0),
        keyboardNavigationIssues: a11yResult.violations.some(v => v.ruleId === "tabindex") ? 1 : 0,
        missingAltAttributes: a11yResult.violations.find(v => v.ruleId === "image-alt")?.nodes.length || 0,
        hasSkipNavigation: $("a[href='#main'], a[href='#content'], a[href='#maincontent'], a[href='#skip-nav'], [class*='skip-to'], [id*='skip-to']").length > 0,
        hasLanguageAttr: !!$("html").attr("lang"),
        hasFocusIndicators: a11yResult.passes.includes("tabindex"),
        formLabelsMissing: a11yResult.violations.find(v => v.ruleId === "label")?.nodes.length || 0,
        hasLandmarkRegions: $("main, nav, header, footer, aside, [role='main'], [role='navigation']").length > 0,
      },
      conversion: {
        ctaQuality: conversionData.ctaQuality,
        formFriction: conversionData.formFriction,
        copywritingScore: conversionData.copywritingScore,
        landingPageWeaknesses: conversionData.landingPageWeaknesses,
        missingTrustIndicators: conversionData.missingTrustIndicators,
        hasUrgencyElements: conversionData.hasUrgencyElements,
        hasValueProposition: conversionData.hasValueProposition,
        hasRiskReversal: conversionData.hasRiskReversal,
        hasMultipleCtas: conversionData.hasMultipleCtas,
      },
    },
    evidence: {
      missingAltImages: a11yResult.violations.find(v => v.ruleId === "image-alt")?.nodes.map(n => ({
        selector: n.selector,
        element: "img",
        attribute: "alt",
        value: "(missing)",
        snippet: n.message,
      })) || [],
      missingAriaLabels: [
        ...(a11yResult.violations.find(v => v.ruleId === "button-name")?.nodes.map(n => ({
          selector: n.selector,
          element: "button",
          attribute: "aria-label",
          value: "(missing)",
          snippet: n.message,
        })) || []),
        ...(a11yResult.violations.find(v => v.ruleId === "link-name")?.nodes.map(n => ({
          selector: n.selector,
          element: "a",
          attribute: "aria-label",
          value: "(missing)",
          snippet: n.message,
        })) || []),
      ],
      formLabelsMissing: a11yResult.violations.find(v => v.ruleId === "label")?.nodes.map(n => ({
        selector: n.selector,
        element: "form",
        attribute: "label",
        value: "(missing)",
        snippet: n.message,
      })) || [],
      unoptimizedImages: unoptimizedImageEvidence,
      renderBlockingResources: renderBlockingEvidence,
      trustSignals: trustSignals.evidence,
      ctaElements: ctaAnalysis.evidence,
      formFields: conversionData.formEvidence,
      headingHierarchy: a11yResult.violations.find(v => v.ruleId === "heading-order")?.nodes.map(n => ({
        selector: n.selector,
        element: "heading",
        attribute: "order",
        value: "(skipped)",
        snippet: n.message,
      })) || [],
      axeViolations: a11yViolationsToEvidence(a11yResult.violations),
      axeViolationSummaries: a11yResult.violations.map(v => ({
        ruleId: v.ruleId,
        impact: v.impact,
        description: v.description,
        help: v.help,
        nodeCount: v.nodes.length,
      })),
    },
  };
}
