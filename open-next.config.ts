import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// OpenNext tenhle soubor načte dřív, než spustí `next build`, a prostředí
// předá dál. Next pak vymění modul s node:dns a node:http(s) za stub,
// aby sestavení pro Workers na těch importech nespadlo.
process.env.CF_WORKER_BUILD = "1";

export default defineCloudflareConfig();
