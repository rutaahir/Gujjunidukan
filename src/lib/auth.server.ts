import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { query } from "./db.server";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";
import crypto from "node:crypto";

const JWT_SECRET = process.env["JWT_SECRET"] || "super_secret_nexora_jwt_token_change_in_production";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: "customer" | "vendor" | "admin" | "support";
  tier: "Standard" | "Silver" | "Gold" | "Platinum";
  points: number;
  gujjuCash: number;
  vendorId?: string | null;
}

export interface JwtPayload {
  id: string;
  email: string;
  role: AuthUser["role"];
  fullName: string;
}

export function verifyAuthToken(token?: string | null): JwtPayload | null {
  if (!token || token === "demo_token_valid") return null;
  try {
    return jwt.verify(token, JWT_SECRET) as JwtPayload;
  } catch {
    return null;
  }
}

export interface AddressRecord {
  id: string;
  userId: string;
  recipientName: string;
  phone: string;
  streetAddress: string;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
  addressType: "Home" | "Work" | "Other";
}

interface UserRow extends RowDataPacket {
  id: string;
  email: string;
  phone: string | null;
  password_hash: string;
  full_name: string;
  role: "customer" | "vendor" | "admin" | "support";
  tier: "Standard" | "Silver" | "Gold" | "Platinum";
  points: number;
  gujju_cash?: number;
  status: "active" | "inactive" | "banned";
}

interface AddressRow extends RowDataPacket {
  id: string;
  user_id: string;
  recipient_name: string;
  phone: string;
  street_address: string;
  city: string;
  state: string;
  postal_code: string;
  is_default: number;
  address_type: "Home" | "Work" | "Other";
}

function generateToken(user: AuthUser): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    },
    JWT_SECRET,
    { expiresIn: "7d" },
  );
}

/**
 * Register a new user account into MySQL
 */
export async function registerUser(input: {
  email: string;
  password: string;
  fullName: string;
  phone?: string | undefined;
  role?: "customer" | "vendor" | undefined;
}): Promise<{ success: boolean; user?: AuthUser; token?: string; error?: string; dbOffline?: boolean }> {
  try {
    const email = input.email.trim().toLowerCase();
    const existing = await query<UserRow[]>("SELECT id FROM users WHERE email = ? LIMIT 1", [email]);

    if (existing.length > 0) {
      return { success: false, error: "An account with this email already exists." };
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(input.password, salt);
    const id = `usr_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const role = input.role || "customer";

    await query<ResultSetHeader>(
      `INSERT INTO users (id, email, phone, password_hash, full_name, role, tier, points, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Standard', 100, 'active')`,
      [id, email, input.phone || null, passwordHash, input.fullName.trim(), role],
    );

    let vendorId: string | null = null;
    if (role === "vendor") {
      const baseSlug = input.fullName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      vendorId = `${baseSlug || "seller"}-${id.slice(-4)}`;
      await query<ResultSetHeader>(
        `INSERT INTO vendors (id, user_id, name, slug, tagline, story, city, status, is_verified, commission_rate)
         VALUES (?, ?, ?, ?, ?, ?, 'Ahmedabad', 'pending', FALSE, 10.00)`,
        [
          vendorId,
          id,
          `${input.fullName.trim()} Store`,
          vendorId,
          `Curated collection by ${input.fullName.trim()}`,
          `Welcome to ${input.fullName.trim()} Store on Nexora.`,
        ],
      );
    }

    const user: AuthUser = {
      id,
      email,
      fullName: input.fullName.trim(),
      phone: input.phone || null,
      role,
      tier: "Standard",
      points: 100,
      gujjuCash: 0,
      ...(vendorId ? { vendorId } : {}),
    };

    const token = generateToken(user);
    return { success: true, user, token };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[MySQL Auth] registerUser error:", msg);
    return {
      success: false,
      error: "Database offline — could not reach MySQL.",
      dbOffline: true,
    };
  }
}

/**
 * Login user with email & password from MySQL
 */
export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ success: boolean; user?: AuthUser; token?: string; error?: string; dbOffline?: boolean }> {
  try {
    const email = input.email.trim().toLowerCase();
    await query<ResultSetHeader>(
      `ALTER TABLE users ADD COLUMN gujju_cash INT NOT NULL DEFAULT 0`,
    ).catch(() => {});
    const rows = await query<UserRow[]>(
      "SELECT id, email, phone, password_hash, full_name, role, tier, points, COALESCE(gujju_cash, 0) AS gujju_cash, status FROM users WHERE email = ? LIMIT 1",
      [email],
    );

    if (rows.length === 0) {
      return { success: false, error: "No account found with this email." };
    }

    const row = rows[0]!;
    if (row["status"] === "banned") {
      return { success: false, error: "This account has been suspended. Please contact support." };
    }

    const validPassword = await bcrypt.compare(input.password, row["password_hash"]);
    if (!validPassword) {
      return { success: false, error: "Incorrect password. Please try again." };
    }

    let vendorId: string | null = null;
    if (row["role"] === "vendor") {
      const vRows = await query<RowDataPacket[]>(
        "SELECT id FROM vendors WHERE user_id = ? LIMIT 1",
        [row["id"]],
      );
      if (vRows[0]) vendorId = String(vRows[0]["id"]);
    }

    const user: AuthUser = {
      id: row["id"],
      email: row["email"],
      fullName: row["full_name"],
      phone: row["phone"],
      role: row["role"],
      tier: row["tier"],
      points: Number(row["points"]) || 0,
      gujjuCash: Number(row["gujju_cash"]) || 0,
      ...(vendorId ? { vendorId } : {}),
    };

    const token = generateToken(user);
    return { success: true, user, token };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[MySQL Auth] loginUser error:", msg);
    return {
      success: false,
      error: "Database offline — could not reach MySQL.",
      dbOffline: true,
    };
  }
}

/**
 * Fetch profile by user ID
 */
export async function getUserProfile(userId: string): Promise<AuthUser | null> {
  try {
    await query<ResultSetHeader>(
      `ALTER TABLE users ADD COLUMN gujju_cash INT NOT NULL DEFAULT 0`,
    ).catch(() => {});
    const rows = await query<UserRow[]>(
      "SELECT id, email, phone, full_name, role, tier, points, COALESCE(gujju_cash, 0) AS gujju_cash FROM users WHERE id = ? LIMIT 1",
      [userId],
    );
    if (!rows.length) return null;
    const r = rows[0]!;
    return {
      id: r["id"],
      email: r["email"],
      fullName: r["full_name"],
      phone: r["phone"],
      role: r["role"],
      tier: r["tier"],
      points: Number(r["points"]) || 0,
      gujjuCash: Number(r["gujju_cash"]) || 0,
    };
  } catch {
    return null;
  }
}

/**
 * Update user profile in MySQL
 */
export async function updateUserProfile(
  userId: string,
  data: { fullName?: string; phone?: string },
): Promise<boolean> {
  try {
    const res = await query<ResultSetHeader>(
      "UPDATE users SET full_name = COALESCE(?, full_name), phone = COALESCE(?, phone) WHERE id = ?",
      [data.fullName || null, data.phone || null, userId],
    );
    return res.affectedRows > 0;
  } catch {
    return false;
  }
}

/**
 * Fetch user saved addresses from MySQL
 */
export async function getUserAddresses(userId: string): Promise<AddressRecord[]> {
  try {
    const rows = await query<AddressRow[]>(
      "SELECT * FROM user_addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC",
      [userId],
    );
    return rows.map((r) => ({
      id: r["id"],
      userId: r["user_id"],
      recipientName: r["recipient_name"],
      phone: r["phone"],
      streetAddress: r["street_address"],
      city: r["city"],
      state: r["state"],
      postalCode: r["postal_code"],
      isDefault: r["is_default"] === 1,
      addressType: r["address_type"],
    }));
  } catch (err: unknown) {
    console.warn("[MySQL] getUserAddresses error:", err);
    return [];
  }
}

/**
 * Add a new user shipping address in MySQL
 */
export async function addUserAddress(
  userId: string,
  addr: {
    recipientName: string;
    phone: string;
    streetAddress: string;
    city: string;
    state: string;
    postalCode: string;
    addressType?: "Home" | "Work" | "Other";
    isDefault?: boolean;
  },
): Promise<AddressRecord | null> {
  try {
    const id = `addr_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const addressType = addr.addressType || "Home";
    const isDefault = addr.isDefault ? 1 : 0;

    await query<ResultSetHeader>(
      `INSERT INTO user_addresses (id, user_id, recipient_name, phone, street_address, city, state, postal_code, is_default, address_type)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        userId,
        addr.recipientName,
        addr.phone,
        addr.streetAddress,
        addr.city,
        addr.state,
        addr.postalCode,
        isDefault,
        addressType,
      ],
    );

    return {
      id,
      userId,
      recipientName: addr.recipientName,
      phone: addr.phone,
      streetAddress: addr.streetAddress,
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      isDefault: addr.isDefault || false,
      addressType,
    };
  } catch (err: unknown) {
    console.error("[MySQL] addUserAddress error:", err);
    return null;
  }
}

/**
 * Delete a user address from MySQL
 */
export async function deleteUserAddress(userId: string, addressId: string): Promise<boolean> {
  try {
    await query<ResultSetHeader>("DELETE FROM user_addresses WHERE id = ? AND user_id = ?", [
      addressId,
      userId,
    ]);
    return true;
  } catch {
    return false;
  }
}
