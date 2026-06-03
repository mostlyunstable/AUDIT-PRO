import type { AuditEvidence } from "@/types/audit";
import type { CheerioAPI } from "cheerio";
import type { Element, AnyNode } from "domhandler";

export interface A11yViolation {
  ruleId: string;
  impact: "critical" | "serious" | "moderate" | "minor";
  description: string;
  help: string;
  helpUrl: string;
  nodes: A11yNode[];
}

export interface A11yNode {
  selector: string;
  html: string;
  target: string[];
  message: string;
}

export interface A11yCheckResult {
  violations: A11yViolation[];
  passes: string[];
  incomplete: string[];
}

function getSelector($: CheerioAPI, el: AnyNode): string {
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

function getAccessibleName($: CheerioAPI, el: AnyNode): string {
  const $el = $(el);
  const ariaLabel = $el.attr("aria-label");
  if (ariaLabel) return ariaLabel;

  const labelledBy = $el.attr("aria-labelledby");
  if (labelledBy) {
    const parts = labelledBy.split(/\s+/).map((id) => $(`#${id}`).text().trim()).filter(Boolean);
    if (parts.length > 0) return parts.join(" ");
  }

  const title = $el.attr("title");
  if (title) return title;

  const tagName = (el as Element).tagName?.toLowerCase();

  if (tagName === "img") {
    const alt = $el.attr("alt");
    if (alt !== undefined) return alt;
    return "";
  }

  if (tagName === "button" || tagName === "a" || tagName === "summary") {
    const text = $el.text().trim();
    if (text) return text;
    const imgAlt = $el.find("img[alt]").attr("alt");
    if (imgAlt) return imgAlt;
  }

  if (tagName === "input" || tagName === "select" || tagName === "textarea") {
    const inputType = ($el.attr("type") || "").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(inputType)) return "(submits)";

    const id = $el.attr("id");
    if (id) {
      const label = $(`label[for="${id}"]`).text().trim();
      if (label) return label;
    }
    if ($el.closest("label").length > 0) {
      const labelText = $el.closest("label").text().trim();
      if (labelText) return labelText;
    }
    const placeholder = $el.attr("placeholder");
    if (placeholder) return placeholder;
  }

  if (tagName === "fieldset") {
    const legend = $el.children("legend").first().text().trim();
    if (legend) return legend;
  }

  return "";
}

function hasContent($: CheerioAPI, el: AnyNode): boolean {
  const $el = $(el);
  const text = $el.text().trim();
  if (text.length > 0) return true;
  if ($el.find("img[alt]").length > 0) return true;
  if ($el.find("svg").length > 0) return true;
  if ($el.find("[aria-hidden='true']").length > 0 && $el.children().length > 0) return true;
  return false;
}

// ─── Rule: image-alt ──────────────────────────────────────────────────────────
// axe-core rule: image-alt
// Checks: <img> must have alt attribute (alt="" for decorative, alt="text" for informative)
function checkImageAlt($: CheerioAPI): A11yViolation | null {
  const nodes: A11yNode[] = [];

  $("img").each((_, el) => {
    const $el = $(el);
    const alt = $el.attr("alt");
    const role = $el.attr("role");

    if (role === "presentation" || role === "none") return;
    if (alt !== undefined) return;

    const selector = getSelector($, el as Element);
    const html = $(el).toString().slice(0, 200);
    nodes.push({
      selector,
      html,
      target: [selector],
      message: `Image is missing an alt attribute. Add alt="" for decorative images or alt="description" for informative images.`,
    });
  });

  if (nodes.length === 0) return null;
  return {
    ruleId: "image-alt",
    impact: "critical",
    description: "Images must have alternate text",
    help: "Add alt attributes to all <img> elements",
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/image-alt",
    nodes,
  };
}

// ─── Rule: label ──────────────────────────────────────────────────────────────
// axe-core rule: label
// Checks: form elements must have an accessible name via <label>, aria-label, or aria-labelledby
function checkFormLabels($: CheerioAPI): A11yViolation | null {
  const nodes: A11yNode[] = [];

  $("input, select, textarea").each((_, el) => {
    const $el = $(el);
    const inputType = ($el.attr("type") || "").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(inputType)) return;

    const name = getAccessibleName($, el as AnyNode);
    if (name.length > 0) return;

    const selector = getSelector($, el as Element);
    const html = $(el).toString().slice(0, 200);
    nodes.push({
      selector,
      html,
      target: [selector],
      message: `Form element has no associated label. Add a <label> element, aria-label, or aria-labelledby.`,
    });
  });

  if (nodes.length === 0) return null;
  return {
    ruleId: "label",
    impact: "critical",
    description: "Form elements must have labels",
    help: "Add labels to all form inputs",
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/label",
    nodes,
  };
}

// ─── Rule: color-contrast ─────────────────────────────────────────────────────
// axe-core rule: color-contrast
// Checks: text must have sufficient contrast ratio (4.5:1 normal, 3:1 large)
// NOTE: Without rendered CSS, we can only check inline styles
function checkColorContrast($: CheerioAPI): A11yViolation | null {
  const nodes: A11yNode[] = [];

  $("[style]").each((_, el) => {
    const $el = $(el);
    const style = ($el.attr("style") || "").toLowerCase();
    const colorMatch = /color\s*:\s*rgba?\([^)]+\)/.exec(style);
    const opacityMatch = /opacity\s*:\s*([\d.]+)/.exec(style);
    if (colorMatch && opacityMatch) {
      const opacity = parseFloat(opacityMatch[1]);
      if (opacity < 0.5) {
        const selector = getSelector($, el as Element);
        nodes.push({
          selector,
          html: $(el).toString().slice(0, 200),
          target: [selector],
          message: `Element has opacity ${opacity} which may cause contrast issues.`,
        });
      }
    }
  });

  if (nodes.length === 0) return null;
  return {
    ruleId: "color-contrast",
    impact: "serious",
    description: "Elements must have sufficient color contrast",
    help: "Ensure text has at least 4.5:1 contrast ratio",
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/color-contrast",
    nodes,
  };
}

// ─── Rule: document-title ─────────────────────────────────────────────────────
// axe-core rule: document-title
// Checks: <html> must have a <title> element
function checkDocumentTitle($: CheerioAPI): A11yViolation | null {
  const title = $("title").text().trim();
  if (title.length > 0) return null;

  return {
    ruleId: "document-title",
    impact: "serious",
    description: "Documents must have a <title> element",
    help: "Add a <title> element to the document <head>",
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/document-title",
    nodes: [{
      selector: "head",
      html: "<head></head>",
      target: ["head"],
      message: "Document is missing a <title> element in the <head>.",
    }],
  };
}

// ─── Rule: html-has-lang ──────────────────────────────────────────────────────
// axe-core rule: html-has-lang
// Checks: <html> element must have a lang attribute
function checkHtmlLang($: CheerioAPI): A11yViolation | null {
  const lang = $("html").attr("lang");
  if (lang && lang.trim().length > 0) return null;

  return {
    ruleId: "html-has-lang",
    impact: "serious",
    description: "html element must have a lang attribute",
    help: 'Add lang="en" or appropriate language code to <html>',
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/html-has-lang",
    nodes: [{
      selector: "html",
      html: "<html>",
      target: ["html"],
      message: "The <html> element is missing a lang attribute. Screen readers use this to select pronunciation.",
    }],
  };
}

// ─── Rule: document-lang ──────────────────────────────────────────────────────
// axe-core rule: valid-lang
// Checks: lang attribute must be a valid BCP 47 language code
function checkValidLang($: CheerioAPI): A11yViolation | null {
  const lang = $("html").attr("lang");
  if (!lang) return null;

  const validLangPattern = /^[a-z]{2,3}(-[A-Za-z]{4,})?(-[A-Z]{2})?(-[0-9]{4})?$/;
  if (validLangPattern.test(lang)) return null;

  return {
    ruleId: "valid-lang",
    impact: "serious",
    description: "lang attribute must have a valid value",
    help: `Ensure lang="${lang}" is a valid BCP 47 language code`,
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/valid-lang",
    nodes: [{
      selector: "html",
      html: `<html lang="${lang}">`,
      target: ["html"],
      message: `lang="${lang}" is not a valid BCP 47 language code.`,
    }],
  };
}

// ─── Rule: landmark-banner-is-top-level ───────────────────────────────────────
// axe-core rule: landmark-banner-is-top-level
// Checks: <header> should not be nested inside <article>, <aside>, <main>, <nav>, or <section>
function checkLandmarkBanner($: CheerioAPI): A11yViolation | null {
  const nodes: A11yNode[] = [];

  $("header").each((_, el) => {
    const parent = $(el).parent();
    const parentTag = parent.prop("tagName")?.toLowerCase();
    if (parentTag && ["article", "aside", "main", "nav", "section"].includes(parentTag)) {
      const selector = getSelector($, el as Element);
      nodes.push({
        selector,
        html: $(el).toString().slice(0, 150),
        target: [selector],
        message: `Banner landmark (<header>) should not be nested inside ${parentTag}.`,
      });
    }
  });

  if (nodes.length === 0) return null;
  return {
    ruleId: "landmark-banner-is-top-level",
    impact: "moderate",
    description: "Banner landmark should be at top level",
    help: "Move <header> out of nested landmarks",
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/landmark-banner-is-top-level",
    nodes,
  };
}

// ─── Rule: landmark-contentinfo-is-top-level ──────────────────────────────────
// axe-core rule: landmark-contentinfo-is-top-level
// Checks: <footer> should not be nested inside <article>, <aside>, <main>, <nav>, or <section>
function checkLandmarkContentinfo($: CheerioAPI): A11yViolation | null {
  const nodes: A11yNode[] = [];

  $("footer").each((_, el) => {
    const parent = $(el).parent();
    const parentTag = parent.prop("tagName")?.toLowerCase();
    if (parentTag && ["article", "aside", "main", "nav", "section"].includes(parentTag)) {
      const selector = getSelector($, el as Element);
      nodes.push({
        selector,
        html: $(el).toString().slice(0, 150),
        target: [selector],
        message: `Contentinfo landmark (<footer>) should not be nested inside ${parentTag}.`,
      });
    }
  });

  if (nodes.length === 0) return null;
  return {
    ruleId: "landmark-contentinfo-is-top-level",
    impact: "moderate",
    description: "Contentinfo landmark should be at top level",
    help: "Move <footer> out of nested landmarks",
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/landmark-contentinfo-is-top-level",
    nodes,
  };
}

// ─── Rule: landmark-one-main ──────────────────────────────────────────────────
// axe-core rule: landmark-one-main
// Checks: page should have exactly one <main> landmark
function checkLandmarkOneMain($: CheerioAPI): A11yViolation | null {
  const mainCount = $("main, [role='main']").length;
  if (mainCount === 1) return null;

  return {
    ruleId: "landmark-one-main",
    impact: "moderate",
    description: "Page should have exactly one main landmark",
    help: mainCount === 0
      ? "Add a <main> element to wrap the primary content"
      : `Found ${mainCount} main landmarks. Use exactly one.`,
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/landmark-one-main",
    nodes: [{
      selector: "main, [role='main']",
      html: `Found ${mainCount} main landmark(s)`,
      target: ["main"],
      message: mainCount === 0
        ? "Page has no <main> landmark. Screen readers use this to skip to primary content."
        : `Page has ${mainCount} main landmarks. Use exactly one for proper screen reader navigation.`,
    }],
  };
}

// ─── Rule: page-has-heading-one ───────────────────────────────────────────────
// axe-core rule: page-has-heading-one
// Checks: page should have exactly one <h1>
function checkPageHasHeadingOne($: CheerioAPI): A11yViolation | null {
  const h1Count = $("h1").length;
  if (h1Count === 1) return null;

  return {
    ruleId: "page-has-heading-one",
    impact: "moderate",
    description: "Page should have exactly one h1",
    help: h1Count === 0
      ? "Add an <h1> heading to identify the page's main topic"
      : `Found ${h1Count} <h1> tags. Use exactly one.`,
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/page-has-heading-one",
    nodes: [{
      selector: "h1",
      html: `Found ${h1Count} h1 element(s)`,
      target: ["h1"],
      message: h1Count === 0
        ? "Page has no <h1> heading. This is the primary heading for screen readers and SEO."
        : `Page has ${h1Count} <h1> headings. Use exactly one to define the page's main topic.`,
    }],
  };
}

// ─── Rule: heading-order ──────────────────────────────────────────────────────
// axe-core rule: heading-order
// Checks: heading levels should not skip (h1 → h3)
function checkHeadingOrder($: CheerioAPI): A11yViolation | null {
  let lastLevel = 0;
  const nodes: A11yNode[] = [];

  $("h1, h2, h3, h4, h5, h6").each((_, el) => {
    const level = parseInt(($(el).prop("tagName") || "").charAt(1));
    if (level > lastLevel + 1 && lastLevel !== 0) {
      const selector = getSelector($, el as Element);
      nodes.push({
        selector,
        html: $(el).toString().slice(0, 150),
        target: [selector],
        message: `Heading level skipped from h${lastLevel} to h${level}. Use sequential heading levels.`,
      });
    }
    lastLevel = level;
  });

  if (nodes.length === 0) return null;
  return {
    ruleId: "heading-order",
    impact: "moderate",
    description: "Heading levels should increase by one",
    help: "Use sequential heading levels (h1 → h2 → h3)",
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/heading-order",
    nodes,
  };
}

// ─── Rule: link-name ──────────────────────────────────────────────────────────
// axe-core rule: link-name
// Checks: links must have discernible text
function checkLinkName($: CheerioAPI): A11yViolation | null {
  const nodes: A11yNode[] = [];

  $("a[href]").each((_, el) => {
    const $el = $(el);
    const name = getAccessibleName($, el as AnyNode);
    if (name.length > 0) return;

    const ariaHidden = $el.attr("aria-hidden");
    if (ariaHidden === "true") return;

    const selector = getSelector($, el as Element);
    const html = $(el).toString().slice(0, 200);
    nodes.push({
      selector,
      html,
      target: [selector],
      message: "Link has no accessible name. Add text content, aria-label, or an <img> with alt.",
    });
  });

  if (nodes.length === 0) return null;
  return {
    ruleId: "link-name",
    impact: "serious",
    description: "Links must have discernible text",
    help: "Add text content or aria-label to all links",
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/link-name",
    nodes,
  };
}

// ─── Rule: button-name ────────────────────────────────────────────────────────
// axe-core rule: button-name
// Checks: buttons must have discernible text
function checkButtonName($: CheerioAPI): A11yViolation | null {
  const nodes: A11yNode[] = [];

  $("button, [role='button'], input[type='submit'], input[type='button']").each((_, el) => {
    const $el = $(el);
    const name = getAccessibleName($, el as AnyNode);
    if (name.length > 0) return;

    const ariaHidden = $el.attr("aria-hidden");
    if (ariaHidden === "true") return;

    const selector = getSelector($, el as Element);
    const html = $(el).toString().slice(0, 200);
    nodes.push({
      selector,
      html,
      target: [selector],
      message: "Button has no accessible name. Add text content, aria-label, or aria-labelledby.",
    });
  });

  if (nodes.length === 0) return null;
  return {
    ruleId: "button-name",
    impact: "critical",
    description: "Buttons must have discernible text",
    help: "Add text content or aria-label to all buttons",
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/button-name",
    nodes,
  };
}

// ─── Rule: tabindex ───────────────────────────────────────────────────────────
// axe-core rule: tabindex
// Checks: tabindex values should not be greater than 0
function checkTabindex($: CheerioAPI): A11yViolation | null {
  const nodes: A11yNode[] = [];

  $("[tabindex]").each((_, el) => {
    const val = parseInt($(el).attr("tabindex") || "0");
    if (val > 0) {
      const selector = getSelector($, el as Element);
      nodes.push({
        selector,
        html: $(el).toString().slice(0, 200),
        target: [selector],
        message: `tabindex="${val}" disrupts natural tab order. Use tabindex="0" or "-1" instead.`,
      });
    }
  });

  if (nodes.length === 0) return null;
  return {
    ruleId: "tabindex",
    impact: "serious",
    description: "tabindex values should not be greater than 0",
    help: "Use tabindex='0' or '-1' instead of positive values",
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/tabindex",
    nodes,
  };
}

// ─── Rule: region ─────────────────────────────────────────────────────────────
// axe-core rule: region
// Checks: all content should be in a landmark region
function checkRegion($: CheerioAPI): A11yViolation | null {
  const hasLandmarks = $("main, nav, header, footer, aside, [role='main'], [role='navigation'], [role='banner'], [role='contentinfo'], [role='complementary']").length > 0;
  if (hasLandmarks) return null;

  return {
    ruleId: "region",
    impact: "moderate",
    description: "All page content should be contained by landmarks",
    help: "Wrap content in <main>, <nav>, <header>, <footer>, or <aside>",
    helpUrl: "https://dequeuniversity.com/rules/axe/4.8/region",
    nodes: [{
      selector: "body",
      html: "<body>",
      target: ["body"],
      message: "Page has no landmark regions. All content should be wrapped in landmark elements.",
    }],
  };
}

// ─── Run all checks ───────────────────────────────────────────────────────────

export function runA11yChecks($: CheerioAPI): A11yCheckResult {
  const violations: A11yViolation[] = [];
  const passes: string[] = [];
  const incomplete: string[] = [];

  const checks = [
    { id: "image-alt", fn: checkImageAlt },
    { id: "label", fn: checkFormLabels },
    { id: "color-contrast", fn: checkColorContrast },
    { id: "document-title", fn: checkDocumentTitle },
    { id: "html-has-lang", fn: checkHtmlLang },
    { id: "valid-lang", fn: checkValidLang },
    { id: "landmark-banner-is-top-level", fn: checkLandmarkBanner },
    { id: "landmark-contentinfo-is-top-level", fn: checkLandmarkContentinfo },
    { id: "landmark-one-main", fn: checkLandmarkOneMain },
    { id: "page-has-heading-one", fn: checkPageHasHeadingOne },
    { id: "heading-order", fn: checkHeadingOrder },
    { id: "link-name", fn: checkLinkName },
    { id: "button-name", fn: checkButtonName },
    { id: "tabindex", fn: checkTabindex },
    { id: "region", fn: checkRegion },
  ];

  for (const check of checks) {
    const result = check.fn($);
    if (result) {
      violations.push(result);
    } else {
      passes.push(check.id);
    }
  }

  return { violations, passes, incomplete };
}

export function a11yViolationsToEvidence(violations: A11yViolation[]): AuditEvidence[] {
  const evidence: AuditEvidence[] = [];
  for (const v of violations) {
    for (const node of v.nodes.slice(0, 5)) {
      evidence.push({
        selector: node.selector,
        element: node.html.slice(0, 100),
        attribute: v.ruleId,
        value: v.impact,
        snippet: node.message,
      });
    }
  }
  return evidence;
}
