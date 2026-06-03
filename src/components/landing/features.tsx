"use client";

import { motion } from "framer-motion";
import { Search, Gauge, Eye, MousePointerClick, Shield } from "lucide-react";

const features = [
  {
    icon: Search,
    title: "SEO",
    description:
      "Title tags, meta descriptions, heading hierarchy, structured data, and canonical URLs — checked against current best practices.",
  },
  {
    icon: Gauge,
    title: "Performance",
    description:
      "Core Web Vitals, render-blocking resources, image optimization, and load time measured against Google's thresholds.",
  },
  {
    icon: Eye,
    title: "UX",
    description:
      "Call-to-action clarity, visual hierarchy, readability, mobile friendliness, and trust signal placement.",
  },
  {
    icon: Shield,
    title: "Accessibility",
    description:
      "WCAG compliance including contrast ratios, ARIA attributes, keyboard navigation, and semantic HTML structure.",
  },
  {
    icon: MousePointerClick,
    title: "Conversion",
    description:
      "Landing page effectiveness, form friction points, copywriting quality, and conversion barrier identification.",
  },
];

export function Features() {
  return (
    <section className="py-16 sm:py-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="mb-10 sm:mb-16"
        >
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            What the audit covers
          </h2>
          <p className="text-lg text-zinc-400 max-w-2xl">
            Five categories, 50+ checks. Each issue includes why it matters
            and a specific fix.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="p-6 rounded-xl border border-zinc-800 bg-zinc-900/50"
            >
              <div className="w-10 h-10 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center mb-4">
                <feature.icon className="h-5 w-5 text-zinc-300" />
              </div>
              <h3 className="text-base font-semibold text-white mb-2">
                {feature.title}
              </h3>
              <p className="text-zinc-400 text-sm leading-relaxed">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
