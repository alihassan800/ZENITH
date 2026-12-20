export type Kind = "tee" | "hoodie" | "bomber" | "coat" | "zip";

export type GarmentType = "tee" | "hoodie" | "jacket";
export type Department = "men" | "women";
export type Season = "summer" | "winter";

export type ColorOption = {
  id: string;
  name: string;
  nameAr: string;
  hex: string;
};

export type Product = {
  id: string;
  index: string;
  name: string;
  kind: Kind;
  type: GarmentType;
  department: Department;
  season: Season;
  category: string;
  price: number;
  blurb: string;
  fabric: string;
  details: string[];
  care: string;
  fit: string;
  color: string;
  defaultColor: string;
  colors: ColorOption[];
  sizes: string[];
  sku: string;
  edition: string;
  front: string;
  back: string;
  /** Optional authored Arabic copy for atelier-added pieces. */
  nameAr?: string;
  blurbAr?: string;
  /** Total stock quantity & per-size breakdown managed from Admin. */
  stock?: number;
  sizeStock?: Record<string, number>;
  /** Visual length on the rail, relative to the coat. */
  height: number;
};

export type BagLine = {
  id: string;
  productId: string;
  size: string;
  color: string;
  qty: number;
};

const palette = {
  noir: { id: "noir", name: "Noir", nameAr: "نوار", hex: "#111111" },
  obsidian: { id: "obsidian", name: "Obsidian", nameAr: "أوبسيديان", hex: "#1c1916" },
  ink: { id: "ink", name: "Ink", nameAr: "حبر", hex: "#17212d" },
  charcoal: { id: "charcoal", name: "Charcoal", nameAr: "فحمي", hex: "#3a3a38" },
  bone: { id: "bone", name: "Bone", nameAr: "عاجي", hex: "#d8cfbc" },
  taupe: { id: "taupe", name: "Taupe", nameAr: "طوبي", hex: "#8b7b68" },
  olive: { id: "olive", name: "Olive", nameAr: "زيتوني", hex: "#4b4d38" },
} satisfies Record<string, ColorOption>;

export const baseProducts: Product[] = [
  {
    id: "aureum",
    index: "01",
    name: "AUREUM TEE",
    kind: "tee",
    type: "tee",
    department: "men",
    season: "summer",
    category: "T-SHIRT",
    price: 2450,
    blurb: "Weighted jersey. A crew that keeps its line.",
    fabric:
      "240gsm combed long-staple cotton, enzyme washed to a dry matte hand. Set-in sleeve, clean shoulder, a single gold stitch binding the collar — the only mark on the piece.",
    details: ["Boxy, true to size", "Pre-shrunk", "Breathable Cairo summer weave"],
    care: "Cold wash inside out. Dry flat. Do not bleach.",
    fit: "True to size. Take your usual.",
    color: "Noir",
    defaultColor: "noir",
    colors: [palette.noir, palette.bone, palette.taupe],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-TE-01",
    edition: "Summer · Men",
    front: "/images/aureum-front.jpg",
    back: "/images/aureum-back.jpg",
    height: 0.66,
  },
  {
    id: "ivory-tee",
    index: "02",
    name: "IVORY AUREUM TEE",
    kind: "tee",
    type: "tee",
    department: "women",
    season: "summer",
    category: "T-SHIRT",
    price: 2350,
    blurb: "Light Egyptian cotton in warm ivory, cut to drape softly.",
    fabric:
      "200gsm breathable long-staple combed cotton, enzyme-softened for warm summer days. Tailored shoulder line with subtle gold collar stitching.",
    details: ["Soft tailored block", "Cool summer hand", "Pre-shrunk"],
    care: "Cold wash inside out. Dry flat.",
    fit: "True to size. Clean feminine drape.",
    color: "Bone",
    defaultColor: "bone",
    colors: [palette.bone, palette.taupe, palette.noir],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-TE-02",
    edition: "Summer · Women",
    front: "/images/aureum-front.jpg",
    back: "/images/aureum-back.jpg",
    height: 0.63,
  },
  {
    id: "noir",
    index: "03",
    name: "NOIR BOMBER",
    kind: "bomber",
    type: "jacket",
    department: "men",
    season: "winter",
    category: "JACKET",
    price: 9800,
    blurb: "Cropped wool shell. One gold pull, nothing else.",
    fabric:
      "Italian wool-blend melton, dense enough to hold a cropped line. Cupro lining. Rib collar, cuff, and hem in matching wool. Dark zipper, gold-finished pull, two lower welt pockets.",
    details: ["Cropped at the waist", "Fully lined for winter", "Horn-tone hardware"],
    care: "Dry clean only. Steam, do not iron the rib.",
    fit: "Tailored through the body. Size up for a layer.",
    color: "Noir",
    defaultColor: "noir",
    colors: [palette.noir, palette.ink, palette.olive],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-JK-03",
    edition: "Winter · Men",
    front: "/images/noir-front.jpg",
    back: "/images/noir-back.jpg",
    height: 0.74,
  },
  {
    id: "eclat",
    index: "04",
    name: "ÉCLAT COAT",
    kind: "coat",
    type: "jacket",
    department: "women",
    season: "winter",
    category: "JACKET",
    price: 14500,
    blurb: "A long shadow, released at the hem.",
    fabric:
      "Double-faced cashmere-wool, unlined, so the edge stays sharp. Peak lapel pressed by hand. One horn button. Center-back vent. The hem falls below the knee.",
    details: ["Cut long", "Unlined double-face cashmere", "Eight pieces this drop"],
    care: "Dry clean only. Hang on a wide shoulder.",
    fit: "Cut long. If between sizes, take your usual.",
    color: "Noir",
    defaultColor: "noir",
    colors: [palette.noir, palette.charcoal, palette.taupe],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-CT-04",
    edition: "Winter · Women",
    front: "/images/eclat-front.jpg",
    back: "/images/eclat-back.jpg",
    height: 1,
  },
  {
    id: "obsidian",
    index: "05",
    name: "OBSIDIAN HOOD",
    kind: "hoodie",
    type: "hoodie",
    department: "men",
    season: "winter",
    category: "HOODIE",
    price: 4850,
    blurb: "Heavy fleece, cut to hang straight and stay quiet.",
    fabric:
      "480gsm organic cotton fleece, brushed inside for winter warmth. Double-layer hood. Drawstrings finished with matte gold aglets. Rib at the collar, cuff, and hem. Low-set kangaroo pocket.",
    details: ["Relaxed block", "Heavyweight 480gsm", "Gold aglets"],
    care: "Cold wash inside out. Dry flat. Do not tumble.",
    fit: "Relaxed. True to size.",
    color: "Obsidian",
    defaultColor: "obsidian",
    colors: [palette.obsidian, palette.charcoal, palette.olive],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-HD-05",
    edition: "Winter · Men",
    front: "/images/obsidian-front.jpg",
    back: "/images/obsidian-back.jpg",
    height: 0.84,
  },
  {
    id: "aura-zip",
    index: "06",
    name: "AURA BREEZE ZIP",
    kind: "zip",
    type: "hoodie",
    department: "women",
    season: "summer",
    category: "HOODIE",
    price: 4300,
    blurb: "Breathable unbrushed zip layer for summer evenings.",
    fabric:
      "240gsm lightweight combed French terry. Cool unbrushed interior, full matte-gold zipper, clean set-in sleeves with a light structured drape.",
    details: ["Lightweight 240gsm", "Full metal gold zip", "Ideal for coastal nights"],
    care: "Cold wash. Hang dry. Zip closed.",
    fit: "Clean, tailored line. True to size.",
    color: "Bone",
    defaultColor: "bone",
    colors: [palette.bone, palette.taupe, palette.ink],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-HD-06",
    edition: "Summer · Women",
    front: "/images/veil-front.jpg",
    back: "/images/veil-back.jpg",
    height: 0.82,
  },
  {
    id: "olive-bomber",
    index: "07",
    name: "OLIVE LIGHT BOMBER",
    kind: "bomber",
    type: "jacket",
    department: "men",
    season: "summer",
    category: "JACKET",
    price: 7400,
    blurb: "Unlined breathable shell. Crisp olive for warm nights.",
    fabric:
      "Lightweight Italian cotton-nylon twill, unlined so air moves freely. Fine rib trim, dark zipper with signature gold pull, clean side pockets.",
    details: ["Unlined summer weight", "Water-repellent matte weave", "Gold zip pull"],
    care: "Gentle wash or dry clean. Hang dry.",
    fit: "Relaxed through chest. Take your usual size.",
    color: "Olive",
    defaultColor: "olive",
    colors: [palette.olive, palette.taupe, palette.noir],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-JK-07",
    edition: "Summer · Men",
    front: "/images/noir-front.jpg",
    back: "/images/noir-back.jpg",
    height: 0.72,
  },
  {
    id: "veil",
    index: "08",
    name: "VEIL ZIP",
    kind: "zip",
    type: "hoodie",
    department: "men",
    season: "winter",
    category: "HOODIE",
    price: 5600,
    blurb: "A narrowed zip hood, built to sit under winter coats.",
    fabric:
      "420gsm cotton-nylon French terry. Matte, close to the body. Full gold-tone zipper. Set-in sleeves, flatlock interior, no pocket to break the line.",
    details: ["Narrowed body", "Full metal zip", "Layers clean under a coat"],
    care: "Cold wash. Hang dry. Zip closed.",
    fit: "Narrowed. Size up if you want ease.",
    color: "Ink",
    defaultColor: "ink",
    colors: [palette.ink, palette.charcoal, palette.noir],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-HD-08",
    edition: "Winter · Men",
    front: "/images/veil-front.jpg",
    back: "/images/veil-back.jpg",
    height: 0.86,
  },
  {
    id: "dune-tee",
    index: "09",
    name: "DUNE SUMMER TEE",
    kind: "tee",
    type: "tee",
    department: "men",
    season: "summer",
    category: "T-SHIRT",
    price: 2400,
    blurb: "Desert-toned summer jersey. Light and dry to the touch.",
    fabric:
      "210gsm airy combed cotton, stone-washed in warm desert taupe. Clean crew neck with fine gold stitch detail.",
    details: ["Airy summer weight", "Drop-shoulder ease", "Dry matte hand"],
    care: "Cold wash inside out. Dry flat.",
    fit: "Relaxed summer block. Take your usual.",
    color: "Taupe",
    defaultColor: "taupe",
    colors: [palette.taupe, palette.olive, palette.noir],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-TE-09",
    edition: "Summer · Men",
    front: "/images/aureum-front.jpg",
    back: "/images/aureum-back.jpg",
    height: 0.66,
  },
  {
    id: "sable-hood",
    index: "10",
    name: "SABLE FLEECE HOOD",
    kind: "hoodie",
    type: "hoodie",
    department: "women",
    season: "winter",
    category: "HOODIE",
    price: 5200,
    blurb: "Plush brushed fleece in soft bone, cut for quiet warmth.",
    fabric:
      "460gsm organic cotton fleece, softly brushed inside. Double hood, gold-tipped cords, low kangaroo pocket, structured rib cuffs.",
    details: ["Cozy winter weight", "Soft bone finish", "Gold aglets"],
    care: "Cold wash inside out. Dry flat.",
    fit: "Relaxed winter fit. True to size.",
    color: "Bone",
    defaultColor: "bone",
    colors: [palette.bone, palette.taupe, palette.obsidian],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-HD-10",
    edition: "Winter · Women",
    front: "/images/obsidian-front.jpg",
    back: "/images/obsidian-back.jpg",
    height: 0.81,
  },
  {
    id: "monolith-coat",
    index: "11",
    name: "MONOLITH COAT",
    kind: "coat",
    type: "jacket",
    department: "men",
    season: "winter",
    category: "JACKET",
    price: 15200,
    blurb: "Architectural winter overcoat in dense charcoal wool.",
    fabric:
      "560gsm double-faced Italian virgin wool in deep slate charcoal. Hand-pressed peak lapel, horn button, deep back vent for long winter strides.",
    details: ["Heavy winter wool", "Structured shoulder", "Full below-knee drape"],
    care: "Dry clean only. Wide hanger.",
    fit: "Tailored overknit fit. True to size.",
    color: "Charcoal",
    defaultColor: "charcoal",
    colors: [palette.charcoal, palette.noir, palette.ink],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-CT-11",
    edition: "Winter · Men",
    front: "/images/eclat-front.jpg",
    back: "/images/eclat-back.jpg",
    height: 0.99,
  },
  {
    id: "sand-bomber",
    index: "12",
    name: "DUNE LIGHT BOMBER",
    kind: "bomber",
    type: "jacket",
    department: "women",
    season: "summer",
    category: "JACKET",
    price: 7800,
    blurb: "Cropped summer shell in warm taupe with a gold zip.",
    fabric:
      "Featherweight matte cotton-gabardine, unlined for summer movement. Cropped waist rib, fine metallic gold zipper pull.",
    details: ["Featherweight shell", "Cropped proportion", "Signature gold pull"],
    care: "Dry clean or cold gentle wash.",
    fit: "Cropped tailored line. Take your usual.",
    color: "Taupe",
    defaultColor: "taupe",
    colors: [palette.taupe, palette.bone, palette.noir],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-JK-12",
    edition: "Summer · Women",
    front: "/images/noir-front.jpg",
    back: "/images/noir-back.jpg",
    height: 0.71,
  },
  {
    id: "sand-tee",
    index: "13",
    name: "SABLE SUMMER TEE",
    kind: "tee",
    type: "tee",
    department: "women",
    season: "summer",
    category: "T-SHIRT",
    price: 2300,
    blurb: "Fluid desert-taupe jersey built for warm days.",
    fabric:
      "195gsm silky mercerized Egyptian cotton. Clean rounded neckline with subtle gold stitch binding and fluid drape.",
    details: ["Mercerized silky cotton", "Light summer hand", "Clean shoulder"],
    care: "Cold wash inside out. Dry flat.",
    fit: "Relaxed drape. Take your usual.",
    color: "Taupe",
    defaultColor: "taupe",
    colors: [palette.taupe, palette.bone, palette.noir],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-TE-13",
    edition: "Summer · Women",
    front: "/images/aureum-front.jpg",
    back: "/images/aureum-back.jpg",
    height: 0.63,
  },
  {
    id: "velvet-bomber",
    index: "14",
    name: "NOCTURNE BOMBER",
    kind: "bomber",
    type: "jacket",
    department: "women",
    season: "winter",
    category: "JACKET",
    price: 9400,
    blurb: "Deep midnight wool bomber tailored with a crisp rib waist.",
    fabric:
      "Dense winter wool melton in deep ink navy, smooth cupro lining, tonal rib trim and gold zipper hardware.",
    details: ["Insulated cupro lining", "Structured cropped hem", "Gold zipper hardware"],
    care: "Dry clean only.",
    fit: "Tailored waist. Size up for heavy knitwear.",
    color: "Ink",
    defaultColor: "ink",
    colors: [palette.ink, palette.noir, palette.taupe],
    sizes: ["XS", "S", "M", "L", "XL"],
    sku: "ZN-04-JK-14",
    edition: "Winter · Women",
    front: "/images/noir-front.jpg",
    back: "/images/noir-back.jpg",
    height: 0.72,
  },
];

export function findColor(product: Product, colorId: string) {
  return product.colors.find((color) => color.id === colorId) ?? product.colors[0];
}

export function lineId(productId: string, size: string, color: string) {
  return `${productId}:${size}:${color}`;
}

export function formatNumber(n: number) {
  return n.toLocaleString("en-US");
}

export function bagTotal(lines: BagLine[], catalog: Product[]) {
  return lines.reduce((sum, line) => {
    const product = catalog.find((p) => p.id === line.productId);
    return sum + (product ? product.price * line.qty : 0);
  }, 0);
}

export function bagCount(lines: BagLine[]) {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}

const DEFAULT_COAT_STOCK: Record<string, number> = { XS: 1, S: 2, M: 2, L: 2, XL: 1 };
const DEFAULT_REGULAR_STOCK: Record<string, number> = { XS: 4, S: 6, M: 8, L: 6, XL: 4 };

export function getProductSizeStock(product: Product): Record<string, number> {
  const fallback = product.id === "eclat" ? DEFAULT_COAT_STOCK : DEFAULT_REGULAR_STOCK;
  const out: Record<string, number> = {};
  for (const s of product.sizes) {
    const raw = product.sizeStock?.[s];
    if (typeof raw === "number" && Number.isFinite(raw)) {
      out[s] = Math.max(0, Math.floor(raw));
    } else if (typeof product.stock === "number" && !product.sizeStock) {
      out[s] = Math.max(0, Math.floor(product.stock / Math.max(1, product.sizes.length)));
    } else {
      out[s] = fallback[s] ?? 5;
    }
  }
  return out;
}

export function getSizeQty(product: Product, size: string): number {
  if (!product.sizes.includes(size)) return 0;
  const map = getProductSizeStock(product);
  return map[size] ?? 0;
}

export function getProductTotalStock(product: Product): number {
  const map = getProductSizeStock(product);
  return Object.values(map).reduce((sum, n) => sum + n, 0);
}
