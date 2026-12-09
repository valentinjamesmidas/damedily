import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";

import { lookupPinned, type ImageTransport } from "@/lib/search/images";

/** Stejný strop jako u proxy v images.ts. */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function lookupAll(hostname: string): Promise<readonly string[]> {
  const records = await lookup(hostname, { all: true, verbatim: true });
  return records.map((record) => record.address);
}

/**
 * Node umí připnout socket na ověřenou IP a nechat Host i SNI na jméně.
 * Soubor se do Workers bundlu nedostane. Na Workers je stub bez node:http.
 */
export const nodePinnedTransport: ImageTransport = (input) => {
  const lib = input.url.protocol === "https:" ? https : http;
  return new Promise((resolve) => {
    const req = lib.request(
      {
        protocol: input.url.protocol,
        hostname: input.url.hostname,
        port: input.url.port === "" ? undefined : Number(input.url.port),
        path: `${input.url.pathname}${input.url.search}`,
        method: "GET",
        headers: input.headers,
        servername: input.url.hostname,
        lookup: lookupPinned(input.pinnedAddress, input.family),
        signal: input.signal,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let total = 0;
        let rejected = false;
        res.on("data", (chunk: Buffer) => {
          total += chunk.length;
          if (total > MAX_IMAGE_BYTES) {
            rejected = true;
            req.destroy();
            resolve(new Response(null, { status: 502 }));
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => {
          if (rejected) return;
          const body = Buffer.concat(chunks);
          const headers = new Headers();
          for (const [key, value] of Object.entries(res.headers)) {
            if (typeof value === "string") headers.set(key, value);
            else if (Array.isArray(value) && value.length > 0) headers.set(key, value.join(", "));
          }
          const bytes = new ArrayBuffer(body.byteLength);
          new Uint8Array(bytes).set(body);
          resolve(new Response(bytes, { status: res.statusCode ?? 502, headers }));
        });
      },
    );
    req.on("error", () => resolve(new Response(null, { status: 502 })));
    req.end();
  });
};
