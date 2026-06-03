"use client";

import { motion } from "framer-motion";

const steps = [
  {
    number: "01",
    title: "Crawl",
    description:
      "We fetch your page, parse the HTML, and extract every element — meta tags, headings, scripts, stylesheets, images, and links.",
  },
  {
    number: "02",
    title: "Analyze",
    description:
      "Each element is checked against 50+ rules covering SEO, performance, accessibility, UX, and conversion best practices.",
  },
  {
    number: "03",
    title: "Score",
    description:
      "Issues are weighted by severity and impact. Each category gets a score from 0–100 based on what was found.",
  },
  {
    number: "04",
    title: "Fix",
    description:
      "Every issue includes a plain-English explanation and a specific, actionable fix you can implement immediately.",
  },
];

export function Benefits() {
  return (
    <section className="py-16 sm:py-24 border-t border-zinc-800/50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="mb-10 sm:mb-16"
        >
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            How it works
          </h2>
          <p className="text-lg text-zinc-400 max-w-2xl">
            Enter a URL. Get a report. Each issue comes with a specific fix.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 gap-px bg-zinc-800 rounded-xl overflow-hidden border border-zinc-800">
          {steps.map((step, index) => (
            <motion.div
              key={step.number}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="bg-zinc-900 p-6 sm:p-8"
            >
              <span className="text-xs font-mono text-zinc-500 mb-3 block">
                {step.number}
              </span>
              <h3 className="text-lg font-semibold text-white mb-2">
                {step.title}
              </h3>
              <p className="text-zinc-400 text-sm leading-relaxed">
                {step.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
