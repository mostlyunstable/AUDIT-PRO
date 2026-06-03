"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { ArrowRight, X, RotateCcw } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { Hero } from "@/components/landing/hero";
import { Features } from "@/components/landing/features";
import { Benefits } from "@/components/landing/benefits";
import { FAQ } from "@/components/landing/faq";
import { CtaFooter } from "@/components/landing/cta-footer";
import { SiteFooter } from "@/components/landing/site-footer";
import { AuditPreview } from "@/components/audit/audit-preview";
import { Dashboard } from "@/components/dashboard/dashboard";
import type { AuditResult } from "@/types/audit";

type AppState = "landing" | "loading" | "preview" | "dashboard";

const LOADING_STEPS = [
  { at: 0, label: "Fetching website" },
  { at: 5000, label: "Analyzing HTML structure" },
  { at: 10000, label: "Checking SEO signals" },
  { at: 15000, label: "Evaluating performance" },
  { at: 20000, label: "Scoring accessibility" },
  { at: 25000, label: "Generating report" },
] as const;

const CLIENT_TIMEOUT_MS = 45_000;

export default function HomePage() {
  const [state, setState] = useState<AppState>("landing");
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [auditUrl, setAuditUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lastFailedUrl, setLastFailedUrl] = useState("");
  const loadingStartRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (state !== "loading") return;
    loadingStartRef.current = Date.now();

    const intervals: NodeJS.Timeout[] = [];
    for (const step of LOADING_STEPS) {
      if (step.at === 0) continue;
      const id = setTimeout(() => {}, step.at);
      intervals.push(id);
    }
    return () => intervals.forEach(clearTimeout);
  }, [state]);

  const goHome = useCallback(() => {
    abortRef.current?.abort();
    setState("landing");
    setAuditResult(null);
    setAuditUrl("");
    setError(null);
  }, []);

  const startNewAudit = useCallback(() => {
    abortRef.current?.abort();
    setState("landing");
    setAuditResult(null);
    setAuditUrl("");
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleAudit = useCallback(async (url: string) => {
    setAuditUrl(url);
    setState("loading");
    setError(null);
    setLastFailedUrl("");

    const controller = new AbortController();
    abortRef.current = controller;
    const clientTimeout = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

    try {
      const response = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
        signal: controller.signal,
      });

      clearTimeout(clientTimeout);

      let data: { success?: boolean; data?: AuditResult; error?: string };
      try {
        data = await response.json();
      } catch {
        throw new Error("Received an invalid response from the server. Please try again.");
      }

      if (!response.ok) {
        throw new Error(data.error || `Server error (${response.status}). Please try again.`);
      }

      if (!data.success || !data.data) {
        throw new Error(data.error || "Audit failed. Please try again.");
      }

      setAuditResult(data.data);
      setState("preview");
    } catch (err) {
      clearTimeout(clientTimeout);

      let message: string;
      if (err instanceof DOMException && err.name === "AbortError") {
        message = "The audit timed out after 45 seconds. The website may be down, blocking requests, or too slow to respond.";
      } else if (err instanceof Error) {
        message = err.message;
      } else {
        message = "Something went wrong. Please try again.";
      }

      setError(message);
      setLastFailedUrl(url);
      setState("landing");
    }
  }, []);

  const handleRetry = useCallback(() => {
    if (lastFailedUrl) {
      handleAudit(lastFailedUrl);
    }
  }, [lastFailedUrl, handleAudit]);

  const handleDownload = useCallback(() => {
    if (!auditResult) return;

    const content = generateReportContent(auditResult);
    const blob = new Blob([content], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-report-${new URL(auditResult.url).hostname}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }, [auditResult]);

  // Dashboard — full page with header + footer
  if (state === "dashboard" && auditResult) {
    return (
      <div className="min-h-screen bg-zinc-950">
        <SiteHeader
          onHome={goHome}
          onNewAudit={startNewAudit}
          showBack
          onBack={() => setState("preview")}
          backLabel="Results"
        />
        <main className="pt-14 sm:pt-16">
          <Dashboard audit={auditResult} onDownload={handleDownload} onNewAudit={startNewAudit} />
        </main>
        <SiteFooter />
      </div>
    );
  }

  // Loading — header with cancel
  if (state === "loading") {
    const elapsed = Date.now() - loadingStartRef.current;
    const currentStep = LOADING_STEPS.filter((s) => s.at <= elapsed).pop();
    const stepLabel = currentStep?.label ?? LOADING_STEPS[0].label;

    return (
      <div className="min-h-screen bg-zinc-950">
        <SiteHeader
          onHome={goHome}
          onNewAudit={startNewAudit}
        />
        <main className="pt-14 sm:pt-16 flex items-center justify-center px-4 min-h-[calc(100vh-3.5rem)]">
          <div className="text-center max-w-sm">
            <div className="w-16 h-16 border-4 border-zinc-700 border-t-zinc-300 rounded-full animate-spin mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-white mb-2">
              Analyzing your website
            </h2>
            <p className="text-zinc-400 text-sm mb-3">
              {stepLabel}
            </p>
            <div className="w-full bg-zinc-800 rounded-full h-1.5 mb-3">
              <div
                className="bg-zinc-400 h-1.5 rounded-full transition-all duration-1000"
                style={{ width: `${Math.min(95, (elapsed / CLIENT_TIMEOUT_MS) * 100)}%` }}
              />
            </div>
            <p className="text-zinc-500 text-xs mb-8">
              Usually takes 10–20 seconds. Times out after 45s.
            </p>
            <button
              onClick={goHome}
              className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
              Cancel and go back
            </button>
          </div>
        </main>
      </div>
    );
  }

  // Landing + Preview — full page with header + footer
  return (
    <div className="min-h-screen">
      <SiteHeader
        onHome={goHome}
        onNewAudit={state === "preview" ? startNewAudit : undefined}
        showBack={state === "preview"}
        onBack={state === "preview" ? startNewAudit : undefined}
        backLabel="New Audit"
      />

      <main className="pt-14 sm:pt-16">
        <Hero onAudit={handleAudit} />

        {state === "preview" && auditResult && (
          <>
            <AuditPreview
              scores={auditResult.scores}
              issues={auditResult.issues}
              onViewReport={() => setState("dashboard")}
            />
          </>
        )}

        <div id="features">
          <Features />
        </div>
        <div id="how-it-works">
          <Benefits />
        </div>
        <FAQ />
        <CtaFooter onAudit={handleAudit} />
      </main>

      <SiteFooter />

      {error && (
        <div role="alert" aria-live="assertive" className="fixed bottom-4 right-4 z-40 bg-zinc-800 border border-zinc-700 text-zinc-200 px-4 py-3 rounded-lg text-sm max-w-[calc(100vw-2rem)] sm:max-w-sm">
          <p className="mb-2">{error}</p>
          <div className="flex items-center gap-2">
            {lastFailedUrl && (
              <button
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-zinc-900 rounded text-xs font-medium hover:bg-zinc-200 transition-colors"
              >
                <RotateCcw className="h-3 w-3" />
                Try again
              </button>
            )}
            <button
              onClick={() => setError(null)}
              className="text-zinc-400 hover:text-white text-xs"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function generateReportContent(audit: AuditResult): string {
  const hostname = escapeHtml(new URL(audit.url).hostname);
  const auditUrl = escapeHtml(audit.url);
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Website Audit Report - ${hostname}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Inter', system-ui, sans-serif; background: #09090b; color: #fafafa; line-height: 1.6; }
    .container { max-width: 800px; margin: 0 auto; padding: 40px 20px; }
    .header { text-align: center; margin-bottom: 40px; padding-bottom: 30px; border-bottom: 1px solid #27272a; }
    .header h1 { font-size: 28px; margin-bottom: 8px; }
    .header p { color: #a1a1aa; }
    .scores { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 40px; }
    .score-card { background: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 20px; text-align: center; }
    .score-value { font-size: 36px; font-weight: bold; }
    .score-label { font-size: 14px; color: #a1a1aa; margin-top: 4px; }
    .excellent { color: #34d399; }
    .good { color: #fbbf24; }
    .needs-work { color: #f97316; }
    .poor { color: #ef4444; }
    .section { margin-bottom: 32px; }
    .section h2 { font-size: 20px; margin-bottom: 16px; padding-bottom: 8px; border-bottom: 1px solid #27272a; }
    .issue { background: #18181b; border: 1px solid #27272a; border-radius: 8px; padding: 16px; margin-bottom: 12px; }
    .issue h3 { font-size: 16px; margin-bottom: 8px; }
    .issue p { font-size: 14px; color: #a1a1aa; margin-bottom: 4px; }
    .severity-critical { border-left: 3px solid #ef4444; }
    .severity-high { border-left: 3px solid #f97316; }
    .severity-medium { border-left: 3px solid #3b82f6; }
    .severity-low { border-left: 3px solid #71717a; }
    .fix { color: #34d399; font-size: 14px; margin-top: 8px; }
    .footer { text-align: center; padding-top: 30px; border-top: 1px solid #27272a; color: #71717a; font-size: 14px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Website Audit Report</h1>
      <p>${auditUrl}</p>
      <p>Generated on ${escapeHtml(new Date(audit.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }))}</p>
    </div>

    <div class="scores">
      <div class="score-card">
        <div class="score-value ${getScoreClass(audit.scores.overall)}">${audit.scores.overall}</div>
        <div class="score-label">Overall</div>
      </div>
      <div class="score-card">
        <div class="score-value ${getScoreClass(audit.scores.seo)}">${audit.scores.seo}</div>
        <div class="score-label">SEO</div>
      </div>
      <div class="score-card">
        <div class="score-value ${getScoreClass(audit.scores.performance)}">${audit.scores.performance}</div>
        <div class="score-label">Performance</div>
      </div>
      <div class="score-card">
        <div class="score-value ${getScoreClass(audit.scores.ux)}">${audit.scores.ux}</div>
        <div class="score-label">UX</div>
      </div>
      <div class="score-card">
        <div class="score-value ${getScoreClass(audit.scores.accessibility)}">${audit.scores.accessibility}</div>
        <div class="score-label">Accessibility</div>
      </div>
      <div class="score-card">
        <div class="score-value ${getScoreClass(audit.scores.conversion)}">${audit.scores.conversion}</div>
        <div class="score-label">Conversion</div>
      </div>
    </div>

    <div class="section">
      <h2>Issues Found (${audit.issues.length})</h2>
      ${audit.issues
        .map(
          (issue) => `
        <div class="issue severity-${escapeHtml(issue.severity)}">
          <h3>${escapeHtml(issue.title)}</h3>
          <p>${escapeHtml(issue.description)}</p>
          <p><strong>Why it matters:</strong> ${escapeHtml(issue.whyItMatters)}</p>
          <p><strong>Business impact:</strong> ${escapeHtml(issue.businessImpact)}</p>
          <div class="fix"><strong>Fix:</strong> ${escapeHtml(issue.fix)}</div>
        </div>
      `
        )
        .join("")}
    </div>

    <div class="section">
      <h2>Recommendations</h2>
      ${audit.recommendations
        .map(
          (rec) => `
        <div class="issue severity-${escapeHtml(rec.priority)}">
          <h3>${escapeHtml(rec.title)}</h3>
          <p>${escapeHtml(rec.issue)}</p>
          <p><strong>Why it matters:</strong> ${escapeHtml(rec.whyItMatters)}</p>
          <p><strong>Business impact:</strong> ${escapeHtml(rec.businessImpact)}</p>
          <div class="fix"><strong>Exact fix:</strong> ${escapeHtml(rec.exactFix)}</div>
        </div>
      `
        )
        .join("")}
    </div>

    <div class="footer">
      <p>Generated by AuditPro</p>
    </div>
  </div>
</body>
</html>
  `;
}

function getScoreClass(score: number): string {
  if (score >= 80) return "excellent";
  if (score >= 60) return "good";
  if (score >= 40) return "needs-work";
  return "poor";
}
