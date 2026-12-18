import watch from "@/assets/p/watch.jpg";
import earbuds from "@/assets/p/earbuds.jpg";
import sneaker from "@/assets/p/sneaker.jpg";
import tote from "@/assets/p/tote.jpg";
import camera from "@/assets/p/camera.jpg";
import consoleImg from "@/assets/p/console.jpg";
import dress from "@/assets/p/dress.jpg";
import headphones from "@/assets/p/headphones.jpg";
import lamp from "@/assets/p/lamp.jpg";
import beauty from "@/assets/p/beauty.jpg";
import teddy from "@/assets/p/teddy.jpg";
import books from "@/assets/p/books.jpg";
import phone from "@/assets/p/phone.jpg";
import hero from "@/assets/hero.jpg";
import bannerPhone from "@/assets/banner-phone.jpg";
import bannerFashion from "@/assets/banner-fashion.jpg";
import bannerLiving from "@/assets/banner-living.jpg";

export const img = {
  watch,
  earbuds,
  sneaker,
  tote,
  camera,
  console: consoleImg,
  dress,
  headphones,
  lamp,
  beauty,
  teddy,
  books,
  phone,
  hero,
  bannerPhone,
  bannerFashion,
  bannerLiving,
};

export function resolveImg(value?: string | null): string {
  const map = img as Record<string, string>;
  if (!value) return img.watch;
  if (/^(https?:)?\/\//.test(value) || value.startsWith("data:")) return value;
  const base = value.split("/").pop()!.replace(/\.(jpe?g|png|webp)$/i, "");
  const camel = base.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  return map[base] ?? map[camel] ?? value;
}

export function resolveCategoryImg(id?: string | null, value?: string | null): string {
  const resolved = resolveImg(value);
  if (resolved === img.bannerFashion) return img.dress;
  if (resolved === img.bannerLiving) return img.lamp;
  if (resolved === img.bannerPhone) return id === "electronics" ? img.headphones : img.phone;
  if (resolved === img.hero) return img.watch;
  return resolved;
}
