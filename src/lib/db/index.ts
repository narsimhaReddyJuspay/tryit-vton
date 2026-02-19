import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL ?? "postgresql://localhost:5432/tryit";
const client = postgres(connectionString);

export const db = drizzle(client, { schema });

/**
 * Cleanup database connection.
 * Call this when shutting down the application (e.g., in tests or graceful shutdown).
 */
export async function closeDatabase(): Promise<void> {
  await client.end();
}
