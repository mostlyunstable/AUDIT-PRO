"use client";

import { useState } from "react";
import { Search, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface HeroProps {
  onAudit: (url: string) => void;
  loading?: boolean;
}

export function Hero({ onAudit, loading }: HeroProps) {
  const [url, setUrl] = useState("");
  const [urlError, setUrlError] = useState("");

  const validateUrl = (value: string) => {
    if (!value.trim()) {
      setUrlError("");
      return;
    }
    try {
      const parsed = new URL(value.trim());
      if (!["http:", "https:"].includes(parsed.protocol)) {
        setUrlError("URL must start with http:// or https://");
      } else if (!parsed.hostname.includes(".")) {
        setUrlError("Please enter a valid domain (e.g., example.com)");
      } else {
        setUrlError("");
      }
    } catch {
      setUrlError("Please enter a valid URL (e.g., https://example.com)");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setUrlError("Please enter a URL");
      return;
    }
    validateUrl(trimmed);
    if (!urlError) {
      onAudit(trimmed);
    }
  };

  return (
    <section className="relative min-h-[60vh] sm:min-h-[70vh] lg:min-h-[80vh] flex items-center justify-center">
      <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 text-center">
        <p className="text-sm font-medium text-zinc-400 mb-6 tracking-wide uppercase">
          Technical website diagnostics
        </p>

        <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight text-white mb-5 sm:mb-6">
          Find what&rsquo;s slowing your website down
        </h1>

        <p className="text-lg sm:text-xl text-zinc-400 max-w-2xl mx-auto mb-8 sm:mb-10">
          Performance, SEO, accessibility, and conversion issues — analyzed
          in one report with specific fixes.
        </p>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col sm:flex-row gap-3 max-w-xl mx-auto"
          noValidate
        >
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-500" />
            <Input
              type="url"
              placeholder="https://example.com"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (urlError) setUrlError("");
              }}
              onBlur={() => validateUrl(url)}
              className={`pl-12 h-13 bg-zinc-900/80 text-base ${
                urlError ? "border-red-500/50 focus-visible:ring-red-500/20" : "border-zinc-700/50"
              }`}
              aria-label="Website URL"
              aria-describedby={urlError ? "url-error" : undefined}
              aria-invalid={!!urlError}
              required
            />
          </div>
          <Button
            type="submit"
            size="lg"
            loading={loading}
            className="w-full sm:w-auto whitespace-nowrap"
          >
            Run Audit
            <ArrowRight className="h-5 w-5" />
          </Button>
        </form>

        {urlError && (
          <p id="url-error" className="mt-2 text-sm text-red-400" role="alert">
            {urlError}
          </p>
        )}

        <p className="mt-4 text-sm text-zinc-500">
          Free. No account required.
        </p>
      </div>
    </section>
  );
}
