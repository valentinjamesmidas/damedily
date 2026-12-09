import { createCloudflareJobQueue, type CloudflareQueueBinding, type JobEnqueueResult, type OemJob } from "@/lib/sources/queue";

/**
 * v1 jede jen vlastní sklad. Fronta se spustí jen při SCRAPING_ENABLED=1, true nebo yes.
 * Chybějící proměnná, 0, false i no odeslání nepustí. Chybějící binding taky ne: ve wrangleru fronta není.
 */
export function isScrapingEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const raw = env.SCRAPING_ENABLED?.trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes";
}

export async function enqueueScrapingJob(
  binding: CloudflareQueueBinding | null | undefined,
  job: OemJob,
  env: Record<string, string | undefined> = process.env,
): Promise<JobEnqueueResult> {
  if (!isScrapingEnabled(env) || !binding) return { accepted: false };
  return createCloudflareJobQueue(binding).enqueue(job);
}
