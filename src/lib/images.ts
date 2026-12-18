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
  hero,
  bannerPhone,
  bannerFashion,
  bannerLiving,
};

export function resolveImg(value?: string | null): string {
  const map = img as Record<string, string>;
  if (!value) return map.watch;
  if (/^(https?:)?\/\//.test(value) || value.startsWith("data:")) return value;
  const base = value.split("/").pop()!.replace(/\.(jpe?g|png|webp)$/i, "");
  const camel = base.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  return map[base] ?? map[camel] ?? value;
}
