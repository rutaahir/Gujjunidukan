import mysql from "mysql2/promise";
import dotenv from "dotenv";
import { products, categories, vendors } from "../src/lib/data";

dotenv.config();

async function seedProducts() {
  const host = process.env["MYSQL_HOST"] || "localhost";
  const port = Number(process.env["MYSQL_PORT"]) || 3307;
  const user = process.env["MYSQL_USER"] || "root";
  const password = process.env["MYSQL_PASSWORD"] || "";
  const database = process.env["MYSQL_DATABASE"] || "nexora_marketplace";

  console.log(`Seeding products into MySQL: ${user}@${host}:${port}/${database}`);

  const conn = await mysql.createConnection({ host, port, user, password, database });

  try {
    // 1. Ensure all categories exist
    for (const c of categories) {
      await conn.query(
        `INSERT INTO categories (id, name, slug, image, commission_rate, display_order)
         VALUES (?, ?, ?, ?, 10.00, 0)
         ON DUPLICATE KEY UPDATE id = VALUES(id)`,
        [c.id, c.name, c.id, c.image],
      );
    }
    console.log(`✓ Inserted/Updated ${categories.length} categories.`);

    // 2. Ensure all vendors exist
    for (const v of vendors) {
      await conn.query(
        `INSERT INTO vendors (id, name, slug, tagline, story, cover_image, city, rating, followers_count, is_official, is_verified, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name), tagline = VALUES(tagline)`,
        [
          v.id,
          v.name,
          v.id,
          v.tagline,
          v.story,
          v.cover,
          v.city,
          v.rating,
          v.followers,
          v.owner ? 1 : 0,
          v.verified ? 1 : 0,
          v.status === "approved" ? "approved" : "pending",
        ],
      );
    }
    console.log(`✓ Inserted/Updated ${vendors.length} vendors.`);

    // 3. Insert products & SKUs
    for (const p of products) {
      // Parent Product
      await conn.query(
        `INSERT INTO products (id, vendor_id, category_id, brand, name, slug, description, specs, tag, rating, reviews_count, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')
         ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description)`,
        [
          p.id,
          p.vendorId,
          p.category,
          p.brand,
          p.name,
          p.id,
          p.description,
          JSON.stringify(p.specs || {}),
          p.tag || null,
          p.rating,
          p.reviews,
        ],
      );

      // Product Image (idempotent)
      await conn.query(`DELETE FROM product_images WHERE product_id = ?`, [p.id]);
      await conn.query(
        `INSERT INTO product_images (product_id, url, display_order)
         VALUES (?, ?, 0)`,
        [p.id, p.image],
      );

      // Generate SKUs (Amazon matrix: Color x Size)
      const colors = p.colors.length ? p.colors : ["Default"];
      const sizes = p.sizes && p.sizes.length ? p.sizes : ["Standard"];

      for (const color of colors) {
        for (const size of sizes) {
          const skuCode = `${p.id}-${color}-${size}`.toUpperCase().replace(/\s+/g, "");
          const skuId = `sku_${skuCode.toLowerCase()}`;
          await conn.query(
            `INSERT INTO product_skus (id, product_id, sku_code, color, size, price, mrp, stock_quantity, image, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')
             ON DUPLICATE KEY UPDATE price = VALUES(price), stock_quantity = VALUES(stock_quantity), image = VALUES(image)`,
            [
              skuId,
              p.id,
              skuCode,
              color === "Default" ? null : color,
              size === "Standard" ? null : size,
              p.price,
              p.mrp,
              p.stock,
              p.image,
            ],
          );
        }
      }
    }

    console.log(`✓ Inserted ${products.length} parent products and their SKU matrix into MySQL.`);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Error seeding products:", msg);
  } finally {
    await conn.end();
  }
}

seedProducts();
