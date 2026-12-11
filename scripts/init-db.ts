import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

async function initDatabase() {
  console.log("--------------------------------------------------");
  console.log("  Nexora Marketplace - MySQL Database Initializer ");
  console.log("--------------------------------------------------");

  const host = process.env.MYSQL_HOST || "localhost";
  const port = Number(process.env.MYSQL_PORT) || 3306;
  const user = process.env.MYSQL_USER || "root";
  const password = process.env.MYSQL_PASSWORD || "";
  const database = process.env.MYSQL_DATABASE || "nexora_marketplace";

  console.log(`Target: ${user}@${host}:${port}/${database}`);

  let connection;
  try {
    // 1. Connect without database first to ensure server is reachable and create DB if needed
    connection = await mysql.createConnection({
      host,
      port,
      user,
      password,
      multipleStatements: true,
    });
    console.log("✓ Connected to MySQL server.");

    // 2. Read schema.sql
    const schemaPath = path.resolve(__dirname, "../db/schema.sql");
    const schemaSql = fs.readFileSync(schemaPath, "utf-8");
    console.log("Executing schema.sql...");
    await connection.query(schemaSql);
    console.log("✓ All tables created successfully.");

    // 3. Read seed.sql
    const seedPath = path.resolve(__dirname, "../db/seed.sql");
    const seedSql = fs.readFileSync(seedPath, "utf-8");
    console.log("Executing seed.sql...");
    await connection.query(seedSql);
    console.log("✓ Initial database records seeded successfully.");

    console.log("--------------------------------------------------");
    console.log("✓ MySQL Database is fully initialized and ready!");
    console.log("--------------------------------------------------");
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("✕ Database Initialization Failed:");
    console.error(msg);
    console.log(
      "\n[TIP] Check that your MySQL server is running and your .env credentials are correct.",
    );
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

initDatabase();
