import { img } from "./images";

export type CategoryId =
  "fashion" | "electronics" | "home" | "beauty" | "mobiles" | "sports" | "toys" | "books";

export const categories: {
  id: CategoryId;
  name: string;
  image: string;
  blurb: string;
  subs: string[];
}[] = [
  {
    id: "fashion",
    name: "Fashion",
    image: img.dress,
    blurb: "Tailored silhouettes and statement pieces from the world's finest ateliers.",
    subs: ["Dresses", "Outerwear", "Handbags", "Shoes"],
  },
  {
    id: "electronics",
    name: "Electronics",
    image: img.headphones,
    blurb: "Precision-engineered audio, cameras and wearables.",
    subs: ["Audio", "Cameras", "Wearables", "Gaming"],
  },
  {
    id: "home",
    name: "Home Decor",
    image: img.lamp,
    blurb: "Sculptural objects and lighting for considered living.",
    subs: ["Lighting", "Decor", "Furniture"],
  },
  {
    id: "beauty",
    name: "Beauty",
    image: img.beauty,
    blurb: "Fragrance and cosmetics, curated by experts.",
    subs: ["Fragrance", "Makeup", "Skincare"],
  },
  {
    id: "mobiles",
    name: "Mobiles",
    image: img.phone,
    blurb: "Flagship smartphones and accessories.",
    subs: ["Smartphones", "Accessories"],
  },
  {
    id: "sports",
    name: "Sports",
    image: img.sneaker,
    blurb: "Performance footwear and athleisure.",
    subs: ["Sneakers", "Training"],
  },
  {
    id: "toys",
    name: "Toys",
    image: img.teddy,
    blurb: "Heirloom-quality toys for every age.",
    subs: ["Plush", "Games"],
  },
  {
    id: "books",
    name: "Books",
    image: img.books,
    blurb: "Bestsellers and timeless classics.",
    subs: ["Non-fiction", "Fiction"],
  },
];

export type Vendor = {
  id: string;
  name: string;
  tagline: string;
  story: string;
  city: string;
  rating: number;
  verified: boolean;
  owner?: boolean;
  cover: string;
  since: number;
  followers: number;
  status: "approved" | "pending" | "rejected";
  commission?: number;
  phone?: string;
};

export const vendors: Vendor[] = [
  {
    id: "nexora",
    name: "Nexora Originals",
    tagline: "Our own signature collection",
    story:
      "Designed in-house and crafted with our most trusted makers, Nexora Originals sets the benchmark for the entire marketplace.",
    city: "Ahmedabad",
    rating: 4.9,
    verified: true,
    owner: true,
    cover: img.hero,
    since: 2019,
    followers: 184000,
    status: "approved",
  },
  {
    id: "aurum-tech",
    name: "Aurum Tech",
    tagline: "Precision electronics",
    story: "A family of audio engineers obsessed with perfect sound and flawless finish.",
    city: "Bengaluru",
    rating: 4.8,
    verified: true,
    cover: img.bannerLiving,
    since: 2020,
    followers: 92000,
    status: "approved",
    commission: 8,
  },
  {
    id: "maison-elle",
    name: "Maison Elle",
    tagline: "Parisian-inspired fashion",
    story: "Slow fashion house blending Indian craftsmanship with European tailoring.",
    city: "Mumbai",
    rating: 4.7,
    verified: true,
    cover: img.bannerFashion,
    since: 2018,
    followers: 121000,
    status: "approved",
    commission: 15,
  },
  {
    id: "casa-luxe",
    name: "Casa Luxe",
    tagline: "Objects for slow living",
    story: "Brass, marble and linen — hand-finished home pieces made to last generations.",
    city: "Jaipur",
    rating: 4.6,
    verified: true,
    cover: img.lamp,
    since: 2021,
    followers: 41000,
    status: "approved",
  },
  {
    id: "stride-co",
    name: "Stride & Co.",
    tagline: "Move beautifully",
    story: "Performance footwear engineered for city miles.",
    city: "Delhi",
    rating: 4.5,
    verified: false,
    cover: img.sneaker,
    since: 2022,
    followers: 23000,
    status: "approved",
  },
  {
    id: "glow-lab",
    name: "Glow Lab",
    tagline: "Clean luxury beauty",
    story: "Fragrance and cosmetics sourced from heritage perfumeries.",
    city: "Pune",
    rating: 4.7,
    verified: true,
    cover: img.beauty,
    since: 2020,
    followers: 67000,
    status: "approved",
  },
  {
    id: "kidverse",
    name: "Kidverse",
    tagline: "Joy, crafted",
    story: "Heirloom toys stitched by artisan collectives.",
    city: "Kolkata",
    rating: 4.4,
    verified: false,
    cover: img.teddy,
    since: 2023,
    followers: 9000,
    status: "pending",
  },
  {
    id: "inkwell",
    name: "Inkwell Books",
    tagline: "Stories that stay",
    story: "An independent bookstore going global.",
    city: "Chennai",
    rating: 4.8,
    verified: true,
    cover: img.books,
    since: 2017,
    followers: 38000,
    status: "approved",
  },
];

export type ProductVariant = {
  skuCode?: string;
  color?: string;
  size?: string;
  price: number;
  mrp: number;
  stock: number;
  image?: string;
  images?: string[];
  available?: boolean;
};

export type ProductPaymentMode = "online" | "cod" | "whatsapp";

export type Product = {
  id: string;
  name: string;
  brand: string;
  vendorId: string;
  category: CategoryId;
  price: number;
  mrp: number;
  rating: number;
  reviews: number;
  image: string;
  images?: string[];
  stock: number;
  colors: string[];
  sizes?: string[];
  variants?: ProductVariant[];
  description: string;
  specs: Record<string, string>;
  tag?: string;
  paymentModes?: ProductPaymentMode[];
  whatsappNumber?: string;
  gujjuCashEarn?: number;
  gujjuCashPrice?: number;
};

const p = (o: Product) => o;

export const products: Product[] = [
  p({
    id: "aurum-watch-s9",
    name: "Aurum Chrono S9 Smartwatch",
    brand: "Aurum",
    vendorId: "aurum-tech",
    category: "electronics",
    price: 17999,
    mrp: 29999,
    rating: 4.8,
    reviews: 2140,
    image: img.watch,
    stock: 34,
    colors: ["Midnight", "Gold", "Pearl"],
    sizes: ["41mm", "45mm"],
    description: "A sapphire-glass smartwatch with always-on display, ECG and seven-day battery.",
    specs: {
      Display: '1.9" LTPO OLED',
      Battery: "7 days",
      Water: "5 ATM",
      Connectivity: "LTE + Bluetooth 5.3",
    },
    tag: "Bestseller",
  }),
  p({
    id: "aurum-pods-pro",
    name: "Aurum Pods Pro 2",
    brand: "Aurum",
    vendorId: "aurum-tech",
    category: "electronics",
    price: 12999,
    mrp: 19999,
    rating: 4.7,
    reviews: 5821,
    image: img.earbuds,
    stock: 120,
    colors: ["Pearl"],
    description: "Adaptive noise cancellation with spatial audio and wireless charging case.",
    specs: {
      ANC: "Adaptive",
      Battery: "30h with case",
      Chip: "A2 audio",
      Charging: "MagSafe / USB‑C",
    },
  }),
  p({
    id: "stride-runner",
    name: "Stride Cloud Runner",
    brand: "Stride",
    vendorId: "stride-co",
    category: "sports",
    price: 6299,
    mrp: 8999,
    rating: 4.5,
    reviews: 932,
    image: img.sneaker,
    stock: 58,
    colors: ["Navy", "Pearl"],
    sizes: ["7", "8", "9", "10", "11"],
    description: "Responsive foam midsole, breathable knit upper and recycled rubber grip.",
    specs: { Upper: "Engineered knit", Drop: "8mm", Weight: "248g" },
  }),
  p({
    id: "maison-tote",
    name: "Maison Heritage Leather Tote",
    brand: "Maison Elle",
    vendorId: "maison-elle",
    category: "fashion",
    price: 9499,
    mrp: 17299,
    rating: 4.9,
    reviews: 411,
    image: img.tote,
    stock: 12,
    colors: ["Cognac", "Noir"],
    description: "Full-grain vegetable-tanned leather tote with gold hardware.",
    specs: {
      Material: "Full-grain leather",
      Hardware: "18k gold plated",
      Dimensions: "38 × 30 × 14 cm",
    },
    tag: "Limited",
  }),
  p({
    id: "lumen-r6",
    name: "Lumen R6 Mirrorless Camera",
    brand: "Lumen",
    vendorId: "aurum-tech",
    category: "electronics",
    price: 154999,
    mrp: 219999,
    rating: 4.9,
    reviews: 288,
    image: img.camera,
    stock: 6,
    colors: ["Black"],
    description: "Full-frame 24MP sensor, 4K60 video and in-body stabilisation.",
    specs: { Sensor: "24.2MP full-frame", Video: "4K 60p", IBIS: "8 stops", Weight: "680g" },
  }),
  p({
    id: "nova-console",
    name: "Nova Play Console Slim",
    brand: "Nova",
    vendorId: "aurum-tech",
    category: "electronics",
    price: 39999,
    mrp: 53299,
    rating: 4.8,
    reviews: 3760,
    image: img.console,
    stock: 0,
    colors: ["Black"],
    description: "Ultra-fast SSD gaming console with haptic controller.",
    specs: { Storage: "1TB SSD", Output: "4K 120Hz", Controller: "Haptic" },
  }),
  p({
    id: "elle-red-dress",
    name: "Rosso Midi Dress",
    brand: "Maison Elle",
    vendorId: "maison-elle",
    category: "fashion",
    price: 4899,
    mrp: 7999,
    rating: 4.6,
    reviews: 216,
    image: img.dress,
    stock: 40,
    colors: ["Rosso", "Noir"],
    sizes: ["XS", "S", "M", "L"],
    description: "Structured cotton-silk midi dress with a fitted bodice.",
    specs: { Fabric: "Cotton-silk", Fit: "Fitted bodice", Care: "Dry clean" },
  }),
  p({
    id: "aurum-anc-max",
    name: "Aurum Studio ANC Headphones",
    brand: "Aurum",
    vendorId: "aurum-tech",
    category: "electronics",
    price: 24990,
    mrp: 34990,
    rating: 4.8,
    reviews: 1902,
    image: img.headphones,
    stock: 25,
    colors: ["Midnight", "Silver"],
    description: "Studio-grade sound with 40h battery and plush memory-foam cushions.",
    specs: { Drivers: "40mm", Battery: "40h", ANC: "Hybrid" },
    tag: "Editor's Pick",
  }),
  p({
    id: "casa-dome-lamp",
    name: "Casa Dome Brass Lamp",
    brand: "Casa Luxe",
    vendorId: "casa-luxe",
    category: "home",
    price: 7499,
    mrp: 10999,
    rating: 4.7,
    reviews: 164,
    image: img.lamp,
    stock: 18,
    colors: ["Brass", "Champagne"],
    description: "Hand-spun brass dome lamp with warm dimmable LED.",
    specs: { Material: "Solid brass", Height: "42 cm", Light: "2700K dimmable" },
  }),
  p({
    id: "glow-signature-set",
    name: "Glow Signature Gift Set",
    brand: "Glow Lab",
    vendorId: "glow-lab",
    category: "beauty",
    price: 8999,
    mrp: 12999,
    rating: 4.8,
    reviews: 642,
    image: img.beauty,
    stock: 50,
    colors: ["Rouge"],
    description: "Satin lipstick and floral eau de parfum in a keepsake box.",
    specs: { Fragrance: "Floral chypre", Volume: "50ml", Lipstick: "Satin finish" },
  }),
  p({
    id: "kid-teddy",
    name: "Heirloom Teddy Bear",
    brand: "Kidverse",
    vendorId: "kidverse",
    category: "toys",
    price: 1899,
    mrp: 2999,
    rating: 4.9,
    reviews: 1290,
    image: img.teddy,
    stock: 75,
    colors: ["Honey"],
    description: "Ultra-soft hand-stitched plush with a silk bow.",
    specs: { Height: "35 cm", Material: "Organic cotton plush", Age: "0+" },
  }),
  p({
    id: "ink-bestseller-stack",
    name: "Mindful Bestsellers Bundle",
    brand: "Inkwell",
    vendorId: "inkwell",
    category: "books",
    price: 2499,
    mrp: 3999,
    rating: 4.7,
    reviews: 830,
    image: img.books,
    stock: 64,
    colors: ["Hardcover"],
    description: "Five modern classics on habits, focus and history.",
    specs: { Format: "Hardcover", Books: "5", Language: "English" },
  }),
  p({
    id: "nexora-phone-17",
    name: "Nexora Phone 17 Pro",
    brand: "Nexora",
    vendorId: "nexora",
    category: "mobiles",
    price: 119900,
    mrp: 134900,
    rating: 4.9,
    reviews: 7340,
    image: img.bannerPhone,
    stock: 40,
    colors: ["Titanium", "Midnight Blue"],
    sizes: ["256GB", "512GB", "1TB"],
    description: "Titanium design, triple 48MP camera system and all-day battery.",
    specs: {
      Display: '6.3" ProMotion',
      Camera: "48MP triple",
      Chip: "N17 Pro",
      Battery: "All-day",
    },
    tag: "New",
  }),
  p({
    id: "nexora-living-trio",
    name: "Nexora Smart Living Trio",
    brand: "Nexora",
    vendorId: "nexora",
    category: "electronics",
    price: 34999,
    mrp: 69999,
    rating: 4.6,
    reviews: 512,
    image: img.bannerLiving,
    stock: 22,
    colors: ["Silver"],
    description: "Headphones, smart speaker and watch — one seamless ecosystem.",
    specs: { Includes: "Headphones, Speaker, Watch", Ecosystem: "Nexora Home" },
  }),
  p({
    id: "nexora-atelier-coat",
    name: "Nexora Atelier Camel Coat",
    brand: "Nexora",
    vendorId: "nexora",
    category: "fashion",
    price: 14999,
    mrp: 24999,
    rating: 4.8,
    reviews: 377,
    image: img.bannerFashion,
    stock: 15,
    colors: ["Camel", "Noir", "Ivory"],
    sizes: ["S", "M", "L", "XL"],
    description: "Double-faced wool-cashmere coat with a belted waist.",
    specs: { Fabric: "Wool / Cashmere", Lining: "Silk", Origin: "Made in India" },
  }),
  p({
    id: "stride-pearl",
    name: "Stride Pearl Court Sneaker",
    brand: "Stride",
    vendorId: "stride-co",
    category: "sports",
    price: 5499,
    mrp: 6999,
    rating: 4.3,
    reviews: 241,
    image: img.sneaker,
    stock: 9,
    colors: ["Pearl", "Navy"],
    sizes: ["7", "8", "9", "10"],
    description: "Minimal court sneaker in premium nubuck.",
    specs: { Upper: "Nubuck", Sole: "Cupsole" },
  }),
  p({
    id: "casa-noir-lamp",
    name: "Casa Noir Mushroom Lamp",
    brand: "Casa Luxe",
    vendorId: "casa-luxe",
    category: "home",
    price: 5299,
    mrp: 6599,
    rating: 4.4,
    reviews: 88,
    image: img.lamp,
    stock: 0,
    colors: ["Brass"],
    description: "Compact mushroom silhouette for bedside glow.",
    specs: { Height: "30 cm", Light: "Warm LED" },
  }),
  p({
    id: "glow-rouge",
    name: "Glow Rouge Satin Lipstick",
    brand: "Glow Lab",
    vendorId: "glow-lab",
    category: "beauty",
    price: 1999,
    mrp: 2499,
    rating: 4.6,
    reviews: 1543,
    image: img.beauty,
    stock: 140,
    colors: ["Rouge", "Nude", "Berry"],
    description: "Long-wear satin lipstick enriched with jojoba.",
    specs: { Finish: "Satin", Wear: "12h" },
  }),
];

export const getProduct = (id: string) => products.find((x) => x.id === id);
export const getVendor = (id: string) => vendors.find((v) => v.id === id);
export const discount = (pr: Product) => Math.round((1 - pr.price / pr.mrp) * 100);
export const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

export const reviewsSample = [
  {
    name: "Ananya S.",
    rating: 5,
    title: "Exceeded expectations",
    body: "Packaging felt like opening a luxury gift. Quality is outstanding.",
    date: "2 days ago",
  },
  {
    name: "Rohan M.",
    rating: 4,
    title: "Great value",
    body: "Beautiful finish and fast delivery to Ahmedabad. Would buy again.",
    date: "1 week ago",
  },
  {
    name: "Priya K.",
    rating: 5,
    title: "Simply stunning",
    body: "Looks even better in person. The seller was very responsive.",
    date: "3 weeks ago",
  },
];
