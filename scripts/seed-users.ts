import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

dotenv.config();

async function seedUsers() {
  const conn = await mysql.createConnection({
    host: process.env['MYSQL_HOST'] || '127.0.0.1',
    port: Number(process.env['MYSQL_PORT']) || 3306,
    user: process.env['MYSQL_USER'] || 'root',
    password: process.env['MYSQL_PASSWORD'] || '',
    database: process.env['MYSQL_DATABASE'] || 'nexora_marketplace',
  });

  const hash1 = await bcrypt.hash('password123', 10);
  const hash2 = await bcrypt.hash('admin123', 10);
  const hash3 = await bcrypt.hash('seller123', 10);

  await conn.query('DELETE FROM users WHERE email IN (?, ?, ?)', [
    'harshil@example.com',
    'admin@nexora.com',
    'seller@aurora.com',
  ]);

  await conn.query(
    `INSERT INTO users (id, email, password_hash, full_name, role, phone, tier, points)
     VALUES 
     ('usr_customer_1', 'harshil@example.com', ?, 'Harshil Shah', 'customer', '+91 98765 43210', 'Gold', 1250),
     ('usr_admin_1', 'admin@nexora.com', ?, 'Admin Nexora', 'admin', '+91 99999 88888', 'Platinum', 5000),
     ('usr_seller_1', 'seller@aurora.com', ?, 'Aurora Luxe Seller', 'vendor', '+91 91111 22222', 'Silver', 800)`,
    [hash1, hash2, hash3]
  );

  // Insert default addresses for harshil
  await conn.query('DELETE FROM user_addresses WHERE user_id = ?', ['usr_customer_1']);
  await conn.query(
    `INSERT INTO user_addresses (id, user_id, recipient_name, phone, street_address, city, state, postal_code, is_default, address_type)
     VALUES 
     ('addr_1', 'usr_customer_1', 'Harshil Shah', '+91 98765 43210', '402, Titanium City Centre, Prahlad Nagar', 'Ahmedabad', 'Gujarat', '380015', TRUE, 'Home'),
     ('addr_2', 'usr_customer_1', 'Harshil Shah', '+91 98765 43210', '9th Floor, Commerce House, S.G. Highway', 'Ahmedabad', 'Gujarat', '380054', FALSE, 'Work')`
  );

  console.log('Successfully seeded bcrypt users and addresses into MySQL!');
  await conn.end();
}

seedUsers().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
