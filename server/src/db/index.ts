import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";
import path from "path";

const dbPath = process.env.DATABASE_URL || path.join(__dirname, "../../cassandra.db");
const url = dbPath.startsWith("file:") ? dbPath : `file:${dbPath}`;

const client = createClient({ url });

export const db = drizzle(client, { schema });
export { schema };
