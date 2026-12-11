import mysql, {
  type Pool,
  type PoolConnection,
  type RowDataPacket,
  type ResultSetHeader,
} from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

let pool: Pool | null = null;

export function getDbPool(): Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env["MYSQL_HOST"] || "localhost",
      port: Number(process.env["MYSQL_PORT"]) || 3307,
      user: process.env["MYSQL_USER"] || "root",
      password: process.env["MYSQL_PASSWORD"] || "",
      database: process.env["MYSQL_DATABASE"] || "nexora_marketplace",
      waitForConnections: true,
      connectionLimit: 15,
      maxIdle: 10,
      idleTimeout: 60000,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });
  }
  return pool;
}

/**
 * Execute a parameterized SQL query with type-safety and connection reuse.
 */
export async function query<T extends RowDataPacket[] | ResultSetHeader>(
  sql: string,
  params?: (string | number | boolean | Date | null | undefined)[],
): Promise<T> {
  const db = getDbPool();
  const [rows] = await db.query<T>(sql, params);
  return rows;
}

/**
 * Perform a database health check
 */
export async function testDbConnection(): Promise<{ ok: boolean; message: string }> {
  try {
    const db = getDbPool();
    const [result] = await db.query<RowDataPacket[]>("SELECT 1 as alive");
    const row = result[0];
    return {
      ok: Array.isArray(result) && row !== undefined && row["alive"] === 1,
      message: "MySQL connected successfully.",
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown database error";
    return {
      ok: false,
      message: `MySQL Connection Failed: ${message}`,
    };
  }
}
