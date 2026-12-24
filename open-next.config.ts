import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every page renders on request, so there are no cached pages to store and no
// cache bindings. The one cached value, the platform settings, is read from
// the database on each request instead (D100).
export default defineCloudflareConfig();
