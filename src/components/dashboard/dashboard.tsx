"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScoreCircle } from "@/components/ui/score-circle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  CheckCircle,
  ArrowRight,
  Download,
  ExternalLink,
  RotateCcw,
  Share2,
  Check,
} from "lucide-react";
import type { AuditResult, AuditIssue, AuditRecommendation, AuditEvidence } from "@/types/audit";

interface DashboardProps {
  audit: AuditResult;
  onDownload: () => void;
  onNewAudit?: () => void;
}

function getSeverityBadge(severity: string) {
  switch (severity) {
    case "critical":
      return <Badge variant="error">Critical</Badge>;
    case "high":
      return <Badge variant="warning">High</Badge>;
    case "medium":
      return <Badge variant="info">Medium</Badge>;
    default:
      return <Badge>Low</Badge>;
  }
}

function getConfidenceBadge(confidence: number) {
  if (confidence >= 95) return <Badge variant="info">Verified</Badge>;
  if (confidence >= 80) return <Badge variant="default">Strong evidence</Badge>;
  if (confidence >= 60) return <Badge variant="default">Likely</Badge>;
  return <Badge>Low confidence</Badge>;
}

function EvidenceList({ evidence }: { evidence: AuditEvidence[] }) {
  if (!evidence || evidence.length === 0) return null;
  return (
    <div className="mt-2">
      <p className="text-xs text-zinc-500 font-medium mb-1">Evidence:</p>
      <div className="space-y-1">
        {evidence.slice(0, 3).map((ev, i) => (
          <div key={i} className="text-xs font-mono text-zinc-400 bg-zinc-800/50 rounded px-2 py-1">
            <span className="text-zinc-500">{ev.element}</span>
            {ev.selector && <span className="text-blue-400/80"> {ev.selector}</span>}
            {ev.attribute && <span className="text-zinc-500">.{ev.attribute}</span>}
            {ev.value && <span className="text-zinc-400"> = &quot;{ev.value.slice(0, 60)}{ev.value.length > 60 ? "..." : ""}&quot;</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function IssueItem({ issue }: { issue: AuditIssue }) {
  return (
    <div className="p-4 rounded-lg border border-zinc-800 bg-zinc-900/30">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3 mb-2">
        <h4 className="font-medium text-zinc-100">{issue.title}</h4>
        <div className="flex items-center gap-2 shrink-0">
          {getConfidenceBadge(issue.confidence)}
          {getSeverityBadge(issue.severity)}
        </div>
      </div>
      <p className="text-sm text-zinc-400 mb-3">{issue.description}</p>
      <EvidenceList evidence={issue.evidence} />
      <div className="text-sm mt-3">
        <p className="text-zinc-500 mb-1">
          <span className="text-zinc-400 font-medium">Source:</span>{" "}
          {issue.source}
        </p>
        <p className="text-zinc-500 mb-1">
          <span className="text-zinc-400 font-medium">Why it matters:</span>{" "}
          {issue.whyItMatters}
        </p>
        <p className="text-zinc-500 mb-1">
          <span className="text-zinc-400 font-medium">Business impact:</span>{" "}
          {issue.businessImpact}
        </p>
        <p className="text-emerald-400/80">
          <span className="text-emerald-400 font-medium">Fix:</span>{" "}
          {issue.fix}
        </p>
      </div>
    </div>
  );
}

function RecommendationItem({
  recommendation,
}: {
  recommendation: AuditRecommendation;
}) {
  return (
    <div className="p-5 rounded-lg border border-zinc-800 bg-zinc-900/30">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3 mb-3">
        <div>
          <Badge variant={
            recommendation.category === "seo" ? "info" :
            recommendation.category === "performance" ? "warning" :
            recommendation.category === "conversion" ? "error" :
            "default"
          } className="mb-2">
            {recommendation.category.toUpperCase()}
          </Badge>
          <h4 className="font-semibold text-zinc-100">{recommendation.title}</h4>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {getConfidenceBadge(recommendation.confidence)}
          {getSeverityBadge(recommendation.priority)}
        </div>
      </div>

      <div className="space-y-3 text-sm">
        <div>
          <span className="text-zinc-500 font-medium">Issue:</span>
          <p className="text-zinc-300 mt-1">{recommendation.issue}</p>
        </div>
        <EvidenceList evidence={recommendation.evidence} />
        <div>
          <span className="text-zinc-500 font-medium">Source:</span>
          <p className="text-zinc-300 mt-1">{recommendation.source}</p>
        </div>
        <div>
          <span className="text-zinc-500 font-medium">Why it matters:</span>
          <p className="text-zinc-300 mt-1">{recommendation.whyItMatters}</p>
        </div>
        <div>
          <span className="text-zinc-500 font-medium">Business impact:</span>
          <p className="text-zinc-300 mt-1">{recommendation.businessImpact}</p>
        </div>
        <div className="p-3 rounded-md bg-emerald-500/5 border border-emerald-500/20">
          <span className="text-emerald-400 font-medium">Exact fix:</span>
          <p className="text-emerald-300/80 mt-1 whitespace-pre-line">
            {recommendation.exactFix}
          </p>
        </div>
      </div>
    </div>
  );
}

function handleShare(audit: AuditResult) {
  const text = `Website audit for ${audit.url}: ${audit.scores.overall}/100 overall score. ${audit.issues.length} issues found.`;
  if (navigator.share) {
    navigator.share({ title: `Audit Report — ${audit.url}`, text });
  } else {
    navigator.clipboard.writeText(text);
  }
}

export function Dashboard({ audit, onDownload, onNewAudit }: DashboardProps) {
  const [copied, setCopied] = useState(false);

  const handleShareClick = async () => {
    await handleShare(audit);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const categoryScores = [
    { label: "SEO", score: audit.scores.seo, icon: "🔍" },
    { label: "Performance", score: audit.scores.performance, icon: "⚡" },
    { label: "UX", score: audit.scores.ux, icon: "👁️" },
    { label: "Accessibility", score: audit.scores.accessibility, icon: "♿" },
    { label: "Conversion", score: audit.scores.conversion, icon: "🎯" },
  ];

  const criticalIssues = audit.issues.filter((i) => i.severity === "critical");
  const highIssues = audit.issues.filter((i) => i.severity === "high");

  return (
    <div className="bg-zinc-950">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-12"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">
                Audit Results
              </h1>
              <p className="text-zinc-400 flex items-center gap-2 min-w-0">
                <ExternalLink className="h-4 w-4 shrink-0" />
                <span className="truncate">{audit.url}</span>
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button onClick={handleShareClick} variant="secondary" className="min-w-0">
                {copied ? <Check className="h-4 w-4 shrink-0" /> : <Share2 className="h-4 w-4 shrink-0" />}
                <span className="truncate">{copied ? "Copied" : "Share"}</span>
              </Button>
              <Button onClick={onDownload} variant="secondary" className="min-w-0">
                <Download className="h-4 w-4 shrink-0" />
                <span className="truncate">Download report</span>
              </Button>
              {onNewAudit && (
                <Button onClick={onNewAudit} variant="outline" className="min-w-0">
                  <RotateCcw className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">New Audit</span>
                  <span className="sm:hidden">New</span>
                </Button>
              )}
            </div>
          </div>

          <Card variant="elevated">
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
                <ScoreCircle
                  score={audit.scores.overall}
                  size="lg"
                  label="Overall Score"
                />
                <div className="grid grid-cols-3 md:grid-cols-5 gap-4 sm:gap-6 flex-1">
                  {categoryScores.map((cat) => (
                    <div key={cat.label} className="text-center">
                      <ScoreCircle score={cat.score} size="sm" />
                      <p className="text-xs text-zinc-400 mt-2">{cat.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {criticalIssues.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="h-5 w-5 text-red-400" />
              <h2 className="text-xl font-bold text-white">
                Critical Issues ({criticalIssues.length})
              </h2>
            </div>
            <div className="space-y-3">
              {criticalIssues.map((issue) => (
                <IssueItem key={issue.id} issue={issue} />
              ))}
            </div>
          </motion.div>
        )}

        {highIssues.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-8"
          >
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="h-5 w-5 text-amber-400" />
              <h2 className="text-xl font-bold text-white">
                High Priority Issues ({highIssues.length})
              </h2>
            </div>
            <div className="space-y-3">
              {highIssues.map((issue) => (
                <IssueItem key={issue.id} issue={issue} />
              ))}
            </div>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mb-8"
        >
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle className="h-5 w-5 text-emerald-400" />
            <h2 className="text-xl font-bold text-white">
              AI Recommendations ({audit.recommendations.length})
            </h2>
          </div>
          <div className="space-y-4">
            {audit.recommendations.map((rec) => (
              <RecommendationItem key={rec.id} recommendation={rec} />
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card variant="elevated" className="text-center">
            <CardContent className="py-8 sm:py-12">
              <h3 className="text-2xl font-bold text-white mb-3">
                Need help fixing these?
              </h3>
              <p className="text-zinc-400 max-w-lg mx-auto mb-6">
                Our team can implement every recommendation from this report.
                Get a proposal within 24 hours.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Button size="lg" onClick={onDownload}>
                  <Download className="h-4 w-4" />
                  Download report
                </Button>
                {onNewAudit && (
                  <Button size="lg" variant="outline" onClick={onNewAudit}>
                    <RotateCcw className="h-4 w-4" />
                    Audit another site
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
