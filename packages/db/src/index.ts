import { env } from "@ hira/env/server";
import { drizzle } from "drizzle-orm/node-postgres";
export { eq, or, like, and, gt, lt, gte, lte, desc, asc, inArray, notInArray, isNull, isNotNull } from "drizzle-orm";

import * as schema from "./schema";

export const db = drizzle(env.DATABASE_URL, { schema });
export * from "./schema";
