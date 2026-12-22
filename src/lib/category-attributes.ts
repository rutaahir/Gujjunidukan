export type VariantOptionConfig = {
  /** Whether the secondary option selector (size/storage/volume/format/etc.) is shown by default */
  enabled: boolean;
  /** Label shown in Seller Dashboard and on the Product page (e.g. "Size", "Shoe Size", "Storage / RAM", "Volume") */
  optionLabel: string;
  /** Placeholder when seller chooses custom input */
  customPlaceholder: string;
  /** Preset options tailored to this category/subcategory */
  options: string[];
  /** Label for the color selector (e.g. "Color", "Shade", or null if hidden by default) */
  colorLabel: string | null;
  /** Suggested Amazon-style technical specification rows for Step 3 */
  specPresets: string[];
};

const UNIVERSAL_FALLBACK: VariantOptionConfig = {
  enabled: false,
  optionLabel: "Variant Option",
  customPlaceholder: "e.g. 500g, 220V, Pack of 6, 12×18 in",
  options: [],
  colorLabel: "Color",
  specPresets: [
    "Material",
    "Weight",
    "Dimensions",
    "Warranty",
    "Country of Origin",
    "In the Box",
    "Model Number",
    "Care Instructions",
    "Manufacturer",
  ],
};

/**
 * Smart presets keyed by `${categoryId}:${subcategory}` (lowercased)
 * with category-level fallback keyed by `${categoryId}`.
 * Any unknown category or subcategory falls back cleanly to UNIVERSAL_FALLBACK
 * where sellers can skip options or enter any custom value.
 */
const CATEGORY_CONFIGS: Record<string, VariantOptionConfig> = {
  // ── FASHION ──────────────────────────────────────────────────────────
  fashion: {
    enabled: true,
    optionLabel: "Size",
    customPlaceholder: "e.g. XS, 32, Free Size, Tailor-Made",
    options: ["XS", "S", "M", "L", "XL", "XXL", "Free Size"],
    colorLabel: "Color",
    specPresets: [
      "Fabric / Material",
      "Fit Type",
      "Pattern",
      "Occasion",
      "Wash Care",
      "Country of Origin",
      "In the Box",
    ],
  },
  "fashion:dresses": {
    enabled: true,
    optionLabel: "Size",
    customPlaceholder: "e.g. XS, S, M, L, XL, 38",
    options: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "Free Size"],
    colorLabel: "Color",
    specPresets: [
      "Fabric / Material",
      "Fit Type",
      "Length",
      "Neck / Collar",
      "Sleeve Type",
      "Wash Care",
      "Country of Origin",
    ],
  },
  "fashion:outerwear": {
    enabled: true,
    optionLabel: "Size",
    customPlaceholder: "e.g. S, M, L, XL, 42",
    options: ["XS", "S", "M", "L", "XL", "XXL", "Free Size"],
    colorLabel: "Color",
    specPresets: [
      "Fabric / Material",
      "Lining",
      "Closure Type",
      "Fit Type",
      "Wash Care",
      "Country of Origin",
    ],
  },
  "fashion:shoes": {
    enabled: true,
    optionLabel: "Shoe Size",
    customPlaceholder: "e.g. UK 7, EU 41, US 9",
    options: ["UK 5", "UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11", "UK 12"],
    colorLabel: "Color",
    specPresets: [
      "Upper Material",
      "Sole Material",
      "Closure Type",
      "Heel Height",
      "Care Instructions",
      "Country of Origin",
    ],
  },
  "fashion:handbags": {
    enabled: true,
    optionLabel: "Bag Size",
    customPlaceholder: "e.g. Mini, Tote, 35 × 25 cm",
    options: ["Mini", "Small", "Medium", "Large", "One Size"],
    colorLabel: "Color",
    specPresets: [
      "Material",
      "Dimensions",
      "Strap Type",
      "Closure Type",
      "Compartments",
      "Care Instructions",
      "Country of Origin",
    ],
  },

  // ── MOBILES ──────────────────────────────────────────────────────────
  mobiles: {
    enabled: false,
    optionLabel: "Storage / RAM",
    customPlaceholder: "e.g. 8GB / 256GB, 12GB / 512GB",
    options: [
      "4GB / 64GB",
      "6GB / 128GB",
      "8GB / 128GB",
      "8GB / 256GB",
      "12GB / 256GB",
      "12GB / 512GB",
      "16GB / 512GB",
      "1TB",
    ],
    colorLabel: "Color",
    specPresets: [
      "RAM",
      "Internal Storage",
      "Processor",
      "Display Size",
      "Battery Capacity",
      "Rear Camera",
      "Operating System",
      "Warranty",
      "In the Box",
      "Country of Origin",
    ],
  },
  "mobiles:smartphones": {
    enabled: false,
    optionLabel: "Storage / RAM",
    customPlaceholder: "e.g. 8GB / 256GB, 12GB / 512GB",
    options: [
      "4GB / 64GB",
      "6GB / 128GB",
      "8GB / 128GB",
      "8GB / 256GB",
      "12GB / 256GB",
      "12GB / 512GB",
      "16GB / 512GB",
      "1TB",
    ],
    colorLabel: "Color",
    specPresets: [
      "RAM",
      "Internal Storage",
      "Processor",
      "Display Size",
      "Battery Capacity",
      "Rear Camera",
      "Front Camera",
      "Operating System",
      "Warranty",
      "In the Box",
      "Country of Origin",
    ],
  },
  "mobiles:accessories": {
    enabled: false,
    optionLabel: "Compatibility / Length",
    customPlaceholder: "e.g. Type-C 1m, iPhone 15 Pro, 65W",
    options: ["Universal", "Type-C", "Lightning", "1m", "2m"],
    colorLabel: "Color",
    specPresets: [
      "Compatible Devices",
      "Connector Type",
      "Material",
      "Cable Length / Power",
      "Warranty",
      "In the Box",
      "Country of Origin",
    ],
  },

  // ── ELECTRONICS ──────────────────────────────────────────────────────
  electronics: {
    enabled: false,
    optionLabel: "Variant Option",
    customPlaceholder: "e.g. 44mm, 512GB, Pro Kit",
    options: [],
    colorLabel: "Color",
    specPresets: [
      "Model Number",
      "Connectivity",
      "Battery Life",
      "Weight",
      "Warranty",
      "In the Box",
      "Country of Origin",
    ],
  },
  "electronics:audio": {
    enabled: false,
    optionLabel: "Edition / Option",
    customPlaceholder: "e.g. Wireless, ANC Edition, Type-C",
    options: ["Standard", "Wireless", "With ANC", "Pro Edition"],
    colorLabel: "Color",
    specPresets: [
      "Driver Size",
      "Connectivity",
      "Noise Cancellation",
      "Battery Life",
      "Charging Time",
      "Water Resistance",
      "Warranty",
      "In the Box",
      "Country of Origin",
    ],
  },
  "electronics:cameras": {
    enabled: false,
    optionLabel: "Kit / Lens",
    customPlaceholder: "e.g. Body Only, With 18-55mm Lens",
    options: ["Body Only", "Single Lens Kit", "Dual Lens Kit"],
    colorLabel: "Color",
    specPresets: [
      "Sensor Resolution",
      "Optical Zoom",
      "Video Resolution",
      "Screen Size",
      "Connectivity",
      "Weight",
      "Warranty",
      "In the Box",
      "Country of Origin",
    ],
  },
  "electronics:wearables": {
    enabled: true,
    optionLabel: "Case / Strap Size",
    customPlaceholder: "e.g. 41mm, 45mm, Free Size",
    options: ["40mm", "41mm", "42mm", "44mm", "45mm", "49mm", "Free Size"],
    colorLabel: "Color",
    specPresets: [
      "Display Size",
      "Strap Material",
      "Battery Life",
      "Water Resistance",
      "Connectivity",
      "Warranty",
      "In the Box",
      "Country of Origin",
    ],
  },
  "electronics:gaming": {
    enabled: false,
    optionLabel: "Storage / Edition",
    customPlaceholder: "e.g. 512GB, 1TB Disc Edition",
    options: ["Standard", "Digital Edition", "512GB", "1TB", "2TB"],
    colorLabel: "Color",
    specPresets: [
      "Platform",
      "Storage Capacity",
      "Resolution Support",
      "Connectivity",
      "Warranty",
      "In the Box",
      "Country of Origin",
    ],
  },

  // ── HOME DECOR ───────────────────────────────────────────────────────
  home: {
    enabled: false,
    optionLabel: "Size / Dimensions",
    customPlaceholder: "e.g. 12 × 18 in, Medium, 3-Seater",
    options: ["Small", "Medium", "Large", "Standard"],
    colorLabel: "Color",
    specPresets: [
      "Material",
      "Dimensions",
      "Weight",
      "Finish",
      "Assembly Required",
      "Care Instructions",
      "Country of Origin",
    ],
  },
  "home:lighting": {
    enabled: false,
    optionLabel: "Size / Wattage",
    customPlaceholder: "e.g. 12W Warm White, Height 45cm",
    options: ["Compact", "Standard", "Tall"],
    colorLabel: "Color",
    specPresets: [
      "Material",
      "Light Source / Bulb",
      "Wattage",
      "Dimensions",
      "Power Source",
      "Warranty",
      "Country of Origin",
    ],
  },
  "home:decor": {
    enabled: false,
    optionLabel: "Dimensions / Set",
    customPlaceholder: "e.g. 12 × 18 in, Set of 2",
    options: ["Single Piece", "Set of 2", "Set of 3"],
    colorLabel: "Color",
    specPresets: [
      "Material",
      "Dimensions",
      "Weight",
      "Finish",
      "Care Instructions",
      "Country of Origin",
    ],
  },
  "home:furniture": {
    enabled: true,
    optionLabel: "Size",
    customPlaceholder: "e.g. Queen, King, 3-Seater, 180×90cm",
    options: ["Single", "Double", "Queen", "King", "2-Seater", "3-Seater"],
    colorLabel: "Color",
    specPresets: [
      "Material",
      "Dimensions",
      "Weight Capacity",
      "Assembly Required",
      "Finish",
      "Warranty",
      "Country of Origin",
    ],
  },

  // ── BEAUTY ───────────────────────────────────────────────────────────
  beauty: {
    enabled: true,
    optionLabel: "Volume / Weight",
    customPlaceholder: "e.g. 50ml, 100g, Travel Pack",
    options: ["15ml", "30ml", "50ml", "100ml", "200ml", "250ml", "500ml"],
    colorLabel: "Shade",
    specPresets: [
      "Skin / Hair Type",
      "Key Ingredients",
      "Net Volume / Weight",
      "Shelf Life",
      "Fragrance Notes",
      "Country of Origin",
    ],
  },
  "beauty:fragrance": {
    enabled: true,
    optionLabel: "Volume",
    customPlaceholder: "e.g. 30ml, 50ml, 100ml",
    options: ["10ml", "30ml", "50ml", "100ml", "150ml", "200ml"],
    colorLabel: null,
    specPresets: [
      "Fragrance Type",
      "Top Notes",
      "Heart Notes",
      "Base Notes",
      "Volume",
      "Shelf Life",
      "Country of Origin",
    ],
  },
  "beauty:makeup": {
    enabled: false,
    optionLabel: "Net Weight / Pack",
    customPlaceholder: "e.g. 4g, 30ml, Value Pack",
    options: ["Standard", "5g", "10g", "15ml", "30ml", "Value Pack"],
    colorLabel: "Shade",
    specPresets: [
      "Finish",
      "Skin Type",
      "Net Weight",
      "Coverage",
      "Shelf Life",
      "Country of Origin",
    ],
  },
  "beauty:skincare": {
    enabled: true,
    optionLabel: "Volume",
    customPlaceholder: "e.g. 50ml, 100ml, 250ml",
    options: ["15ml", "30ml", "50ml", "100ml", "200ml", "250ml", "500ml"],
    colorLabel: null,
    specPresets: [
      "Skin Type",
      "Key Ingredients",
      "Benefits",
      "Volume",
      "Shelf Life",
      "How to Use",
      "Country of Origin",
    ],
  },

  // ── SPORTS ───────────────────────────────────────────────────────────
  sports: {
    enabled: true,
    optionLabel: "Size",
    customPlaceholder: "e.g. UK 9, M, L, Standard",
    options: ["S", "M", "L", "XL", "XXL", "Free Size"],
    colorLabel: "Color",
    specPresets: [
      "Material",
      "Sport / Activity",
      "Weight",
      "Care Instructions",
      "Warranty",
      "Country of Origin",
    ],
  },
  "sports:sneakers": {
    enabled: true,
    optionLabel: "Shoe Size",
    customPlaceholder: "e.g. UK 8, EU 42, US 10",
    options: ["UK 5", "UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11", "UK 12"],
    colorLabel: "Color",
    specPresets: [
      "Upper Material",
      "Sole Material",
      "Cushioning",
      "Closure Type",
      "Weight",
      "Country of Origin",
    ],
  },
  "sports:training": {
    enabled: true,
    optionLabel: "Size",
    customPlaceholder: "e.g. S, M, L, XL, Free Size",
    options: ["XS", "S", "M", "L", "XL", "XXL", "Free Size"],
    colorLabel: "Color",
    specPresets: [
      "Fabric / Material",
      "Fit Type",
      "Activity Type",
      "Wash Care",
      "Country of Origin",
    ],
  },

  // ── TOYS ─────────────────────────────────────────────────────────────
  toys: {
    enabled: false,
    optionLabel: "Size",
    customPlaceholder: "e.g. 30cm, Small, Large",
    options: ["Small", "Medium", "Large", "XL"],
    colorLabel: "Color",
    specPresets: [
      "Recommended Age",
      "Material",
      "Dimensions",
      "Batteries Required",
      "Safety Certification",
      "Country of Origin",
    ],
  },
  "toys:plush": {
    enabled: true,
    optionLabel: "Height / Size",
    customPlaceholder: "e.g. 25cm, 40cm, Giant 90cm",
    options: ["Small (15cm)", "Medium (30cm)", "Large (45cm)", "XL (60cm)"],
    colorLabel: "Color",
    specPresets: [
      "Material",
      "Filling",
      "Height",
      "Recommended Age",
      "Washable",
      "Country of Origin",
    ],
  },
  "toys:games": {
    enabled: false,
    optionLabel: "Edition",
    customPlaceholder: "e.g. Standard, Travel Edition",
    options: ["Standard", "Travel Edition", "Deluxe Edition"],
    colorLabel: null,
    specPresets: [
      "Recommended Age",
      "Number of Players",
      "Playing Time",
      "Material",
      "In the Box",
      "Country of Origin",
    ],
  },

  // ── BOOKS ────────────────────────────────────────────────────────────
  books: {
    enabled: true,
    optionLabel: "Format",
    customPlaceholder: "e.g. Paperback, Hardcover, Signed Edition",
    options: ["Paperback", "Hardcover", "Collector's Edition", "Box Set"],
    colorLabel: null,
    specPresets: [
      "Author",
      "Publisher",
      "Language",
      "Pages",
      "ISBN",
      "Publication Year",
      "Country of Origin",
    ],
  },
};

export function getProductAttributeConfig(
  categoryId?: string | null,
  subcategory?: string | null,
): VariantOptionConfig {
  const cat = (categoryId ?? "").trim().toLowerCase();
  const sub = (subcategory ?? "").trim().toLowerCase();
  if (cat && sub) {
    const exact = CATEGORY_CONFIGS[`${cat}:${sub}`];
    if (exact) return exact;
  }
  if (cat) {
    const byCat = CATEGORY_CONFIGS[cat];
    if (byCat) return byCat;
  }
  return UNIVERSAL_FALLBACK;
}

/**
 * Infers the best buyer-facing option label on `/product/:id`
 * from category + actual option values (no DB migration required).
 */
export function inferOptionLabel(
  categoryId?: string | null,
  values: string[] = [],
): string {
  const joined = values.join(" ").toLowerCase();
  if (/\b(gb|tb)\b/.test(joined)) return "Storage / RAM";
  if (/\b(ml|litre|liter|fl oz)\b/.test(joined)) return "Volume";
  if (/\b(uk|eu|us)\s*\d/.test(joined)) return "Shoe Size";
  if (/\b(paperback|hardcover|edition|box set)\b/.test(joined)) return "Format";
  if (/\b\d+\s*mm\b/.test(joined)) return "Case / Strap Size";
  if (/\b(single|double|queen|king|seater)\b/.test(joined)) return "Size";
  const cfg = getProductAttributeConfig(categoryId, null);
  return cfg.optionLabel || "Option";
}
