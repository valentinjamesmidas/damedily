import type { ImageTransport } from "@/lib/search/images";

/** Stub pro sestavení Workers. node:dns ani node:http(s) se do bundlu nedostanou. */
export async function lookupAll(): Promise<readonly string[]> {
  return [];
}

export const nodePinnedTransport: ImageTransport = async () => new Response(null, { status: 502 });
