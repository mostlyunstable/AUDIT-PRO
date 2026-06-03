"use client";

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CtaFooterProps {
  onAudit: (url: string) => void;
}

export function CtaFooter({ onAudit }: CtaFooterProps) {
  return (
    <section className="py-16 sm:py-24 border-t border-zinc-800/50">
      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-6">
            Ready to audit your site?
          </h2>
          <p className="text-lg text-zinc-400 max-w-2xl mx-auto mb-8 sm:mb-10">
            Enter your URL and get a detailed report with prioritized
            issues and specific fixes.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
            <Button
              size="lg"
              onClick={() => {
                const input = document.querySelector('input[type="url"]') as HTMLInputElement;
                if (input?.value) onAudit(input.value);
                else window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              Run a free audit
              <ArrowRight className="h-5 w-5" />
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
