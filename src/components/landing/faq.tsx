"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

const faqs = [
  {
    question: "What data does the audit analyze?",
    answer:
      "The audit fetches your page's HTML and inspects meta tags, heading structure, image attributes, script loading behavior, CSS delivery, link integrity, and semantic markup. For performance data, we cross-reference with Google's PageSpeed Insights API.",
  },
  {
    question: "How long does an audit take?",
    answer:
      "Most audits complete in 10–20 seconds. The time depends on your server's response time and how many resources the page loads. The analysis itself runs locally after the initial fetch.",
  },
  {
    question: "What's included in the free report?",
    answer:
      "The free report shows your overall score, category breakdowns, and a preview of issues found. The full report — with every issue, prioritized by severity, and specific remediation steps — is available after entering your email.",
  },
  {
    question: "How are issues prioritized?",
    answer:
      "Issues are ranked by a combination of severity (critical, high, medium, low) and estimated impact on your target metrics. Critical issues are those likely causing measurable damage to rankings, load times, or conversions.",
  },
  {
    question: "Can I audit pages behind authentication?",
    answer:
      "Not currently. The auditor fetches publicly accessible pages. If you need to audit authenticated pages, you'd need to expose them temporarily or provide a staging URL.",
  },
  {
    question: "How does this differ from Google PageSpeed Insights?",
    answer:
      "PageSpeed Insights focuses on performance metrics. This audit covers performance plus SEO, accessibility, UX, and conversion — in a single report with unified scoring and prioritized fixes across all categories.",
  },
];

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section className="py-16 sm:py-24 border-t border-zinc-800/50">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="mb-10 sm:mb-16"
        >
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Frequently asked questions
          </h2>
          <p className="text-lg text-zinc-400">
            How the audit works, what it covers, and what you get.
          </p>
        </motion.div>

        <div className="space-y-px bg-zinc-800 rounded-xl overflow-hidden border border-zinc-800" role="list">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            const answerId = `faq-answer-${index}`;
            return (
              <div key={faq.question} role="listitem">
                <button
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  aria-expanded={isOpen}
                  aria-controls={answerId}
                  className="w-full flex items-center justify-between p-4 sm:p-5 text-left bg-zinc-900 hover:bg-zinc-900/80 transition-colors"
                >
                  <span className="font-medium text-zinc-100 pr-4 text-sm sm:text-base">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 text-zinc-400 shrink-0 transition-transform duration-200",
                      isOpen && "rotate-180"
                    )}
                  />
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div
                        id={answerId}
                        role="region"
                        aria-labelledby={`faq-question-${index}`}
                        className="px-4 sm:px-5 pb-4 sm:pb-5 bg-zinc-900 text-zinc-400 text-sm leading-relaxed border-t border-zinc-800 pt-3 sm:pt-4"
                      >
                        {faq.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
