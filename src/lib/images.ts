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

/**
 * Reads an uploaded image File, resizes large photos client-side to keep
 * data URLs compact for storage/DB persistence, and preserves PNG/WebP alpha.
 */
export function readUploadedImage(file: File, maxDim = 420): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please choose an image file (PNG, JPG, WebP, SVG)."));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error("Image is larger than 12 MB. Please choose a smaller photo."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected image."));
    reader.onload = () => {
      const raw = typeof reader.result === "string" ? reader.result : "";
      if (!raw) {
        reject(new Error("Selected image was empty."));
        return;
      }
      if (file.type === "image/svg+xml" || typeof document === "undefined") {
        resolve(raw);
        return;
      }

      const image = new Image();
      image.onerror = () => resolve(raw);
      image.onload = () => {
        const w = image.naturalWidth || maxDim;
        const h = image.naturalHeight || maxDim;
        const scale = Math.min(1, maxDim / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(raw);
          return;
        }
        ctx.drawImage(image, 0, 0, targetW, targetH);

        const keepAlpha = file.type === "image/png" || file.type === "image/webp";
        const mime = keepAlpha ? "image/webp" : "image/jpeg";
        const MAX_DATA_URL_LEN = 700_000;

        let out = canvas.toDataURL(mime, 0.84);
        if (out.length > MAX_DATA_URL_LEN) {
          out = canvas.toDataURL(mime, 0.7);
        }
        if (out.length > MAX_DATA_URL_LEN) {
          out = canvas.toDataURL("image/jpeg", 0.58);
        }
        if (out.length > MAX_DATA_URL_LEN) {
          const smallScale = Math.min(1, 960 / Math.max(targetW, targetH));
          canvas.width = Math.max(1, Math.round(targetW * smallScale));
          canvas.height = Math.max(1, Math.round(targetH * smallScale));
          const smallCtx = canvas.getContext("2d");
          if (smallCtx) {
            smallCtx.drawImage(image, 0, 0, canvas.width, canvas.height);
            out = canvas.toDataURL("image/jpeg", 0.65);
          }
        }
        resolve(out.length < raw.length || raw.length > MAX_DATA_URL_LEN ? out : raw);
      };
      image.src = raw;
    };
    reader.readAsDataURL(file);
  });
}
