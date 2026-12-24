import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient as BaseClient } from "../../node_modules/@prisma/client";

/**
 * Stands in for "@prisma/client" in `npm run test:integration:workers` (D100):
 * the same tests, over the database driver Cloudflare Workers use.
 */
export * from "../../node_modules/@prisma/client";

type Options = { datasourceUrl?: string; datasources?: { db?: { url?: string } }; log?: never };

export class PrismaClient extends BaseClient {
  constructor(options: Options = {}) {
    const connectionString =
      options.datasources?.db?.url ?? options.datasourceUrl ?? process.env.DATABASE_URL;
    super({ adapter: new PrismaPg({ connectionString, max: 4 }) });
  }
}
