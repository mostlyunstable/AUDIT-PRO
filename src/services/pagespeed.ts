export interface PageSpeedResult {
  lighthouseScore: number | null;
  lcp: number | null;
  cls: number | null;
  inp: number | null;
  fcp: number | null;
  ttfb: number | null;
  speedIndex: number | null;
}

interface MetricAudit {
  score: number | null;
  numericValue?: number;
  numericUnit?: string;
}

const PSI_BASE_URL = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
const PSI_TIMEOUT_MS = 30_000;

export async function getPageSpeedData(url: string): Promise<PageSpeedResult> {
  const defaultResult: PageSpeedResult = {
    lighthouseScore: null,
    lcp: null,
    cls: null,
    inp: null,
    fcp: null,
    ttfb: null,
    speedIndex: null,
  };

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), PSI_TIMEOUT_MS);

    const psiUrl = `${PSI_BASE_URL}?url=${encodeURIComponent(url)}&strategy=mobile&category=performance`;

    const response = await fetch(psiUrl, {
      signal: controller.signal,
      headers: {
        "Accept": "application/json",
      },
    });

    clearTimeout(timeout);

    if (!response.ok) {
      console.error(`PageSpeed Insights API error: ${response.status}`);
      return defaultResult;
    }

    const data = await response.json();
    const lhr = data?.lighthouseResult;

    if (!lhr?.categories?.performance) {
      return defaultResult;
    }

    const lighthouseScore = Math.round(lhr.categories.performance.score * 100);

    const audits = lhr.audits || {};

    const getMetric = (key: string): number | null => {
      const audit = audits[key] as MetricAudit | undefined;
      if (!audit || audit.score === null || audit.numericValue === undefined) {
        return null;
      }
      return audit.numericValue;
    };

    return {
      lighthouseScore,
      lcp: getMetric("largest-contentful-paint"),
      cls: getMetric("cumulative-layout-shift"),
      inp: getMetric("interaction-to-next-paint"),
      fcp: getMetric("first-contentful-paint"),
      ttfb: getMetric("server-response-time"),
      speedIndex: getMetric("speed-index"),
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      console.error("PageSpeed Insights API timed out");
    } else {
      console.error("PageSpeed Insights API failed:", error);
    }
    return defaultResult;
  }
}
