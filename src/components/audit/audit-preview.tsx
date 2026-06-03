"use client";

import { motion } from "framer-motion";
import { ArrowRight, AlertTriangle, ExternalLink } from "lucide-react";
import { ScoreCircle } from "@/components/ui/score-circle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AuditScores, AuditIssue } from "@/types/audit";

interface AuditPreviewProps {
  scores: AuditScores;
  issues: AuditIssue[];
  onViewReport: () => void;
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

export function AuditPreview({ scores, issues, onViewReport }: AuditPreviewProps) {
  const criticalCount = issues.filter((i) => i.severity === "critical").length;
  const highCount = issues.filter((i) => i.severity === "high").length;
  const mediumCount = issues.filter((i) => i.severity === "medium").length;
  const topIssues = issues.slice(0, 3);

  return (
    <section className="py-10 sm:py-16 border-t border-zinc-800/50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8 sm:mb-12"
        >
          <h2 className="text-3xl font-bold text-white mb-4">
            Your results
          </h2>
          <p className="text-zinc-400">
            Here&rsquo;s what we found. View the full report for every issue and fix.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mb-8 sm:mb-12"
        >
          <Card variant="elevated" className="max-w-sm sm:max-w-md mx-auto">
            <CardContent className="pt-6 flex flex-col items-center">
              <ScoreCircle score={scores.overall} size="lg" label="Overall Score" />
            </CardContent>
          </Card>
        </motion.div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 mb-8 sm:mb-12">
          {([
            { label: "SEO", score: scores.seo },
            { label: "Performance", score: scores.performance },
            { label: "UX", score: scores.ux },
            { label: "Accessibility", score: scores.accessibility },
            { label: "Conversion", score: scores.conversion },
          ] as const).map((item, index) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2 + index * 0.05 }}
            >
              <Card className="text-center">
                <CardContent className="pt-6">
                  <ScoreCircle score={item.score} size="sm" label={item.label} />
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Issues found</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-3 mb-6">
                {criticalCount > 0 && (
                  <Badge variant="error">{criticalCount} critical</Badge>
                )}
                {highCount > 0 && (
                  <Badge variant="warning">{highCount} high</Badge>
                )}
                {mediumCount > 0 && (
                  <Badge variant="info">{mediumCount} medium</Badge>
                )}
                <Badge variant="default">
                  {issues.length} total
                </Badge>
              </div>

              {topIssues.length > 0 && (
                <div className="space-y-3 mb-6">
                  {topIssues.map((issue) => (
                    <div
                      key={issue.id}
                      className="p-3 rounded-lg border border-zinc-800 bg-zinc-900/30"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-1">
                        <h4 className="font-medium text-zinc-100 text-sm">{issue.title}</h4>
                        {getSeverityBadge(issue.severity)}
                      </div>
                      <p className="text-xs text-zinc-400 line-clamp-2">{issue.description}</p>
                    </div>
                  ))}
                </div>
              )}

              <Button onClick={onViewReport} size="lg" className="w-full sm:w-auto">
                View full report
                <ArrowRight className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}
