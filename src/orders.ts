export type PayMethodId = "cod" | "instapay" | "vodafone" | "card" | "fawry";

export type OrderStatus = "pending" | "confirmed" | "shipped" | "delivered" | "cancelled";

export type OrderItem = {
  productId: string;
  sku: string;
  name: string;
  nameAr: string;
  size: string;
  colorId: string;
  colorName: string;
  colorNameAr: string;
  qty: number;
  price: number;
  front: string;
};

export type Order = {
  id: string;
  waybillNo: string;
  createdAt: string;
  confirmedAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
  status: OrderStatus;
  stockDeducted: boolean;
  customerName: string;
  phone: string;
  cityId: string;
  cityLabel: string;
  address: string;
  note: string;
  adminNote: string;
  courier: string;
  allowOpenPackage: boolean;
  payMethod: PayMethodId;
  payDetail: string;
  isPaidPrepaid: boolean;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  discount: number;
  total: number;
};

export type StoreSettings = {
  adminPin: string;
  dropTitleEn: string;
  dropTitleAr: string;
  instaPayAddress: string;
  vodafoneWallet: string;
  defaultCourier: string;
  allowOpenPackageDefault: boolean;
  freeShippingThreshold: number;
  shippingRates: Record<string, number>;
  enabledPayments: Record<PayMethodId, boolean>;
};

const ORDERS_STORAGE_KEY = "zenith-orders";
const SETTINGS_STORAGE_KEY = "zenith-settings";

export const baseSettings: StoreSettings = {
  adminPin: "2026",
  dropTitleEn: "DROP 04",
  dropTitleAr: "الإصدار ٠٤",
  instaPayAddress: "zenith@instapay",
  vodafoneWallet: "0100 248 5000",
  defaultCourier: "Bosta",
  allowOpenPackageDefault: true,
  freeShippingThreshold: 12000,
  shippingRates: {
    cairo: 85,
    giza: 85,
    alex: 110,
    coast: 145,
    other: 130,
  },
  enabledPayments: {
    cod: true,
    instapay: true,
    vodafone: true,
    card: true,
    fawry: true,
  },
};

export const seedOrders: Order[] = [
  {
    id: "ZN-842910",
    waybillNo: "AWB-ZN-842910",
    createdAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
    status: "pending",
    stockDeducted: false,
    customerName: "عمر المنشاوي",
    phone: "01018442910",
    cityId: "cairo",
    cityLabel: "القاهرة",
    address: "٢٤ شارع البرازيل، الزمالك، الدور ٤ شقة ٨",
    note: "الاتصال قبل الوصول بنصف ساعة",
    adminNote: "",
    courier: "Bosta",
    allowOpenPackage: true,
    payMethod: "cod",
    payDetail: "الدفع عند الاستلام",
    isPaidPrepaid: false,
    items: [
      {
        productId: "obsidian",
        sku: "ZN-04-HD-05",
        name: "OBSIDIAN HOOD",
        nameAr: "هودي أوبسيديان",
        size: "L",
        colorId: "obsidian",
        colorName: "Obsidian",
        colorNameAr: "أوبسيديان",
        qty: 1,
        price: 4850,
        front: "/images/obsidian-front.jpg",
      },
      {
        productId: "aureum",
        sku: "ZN-04-TE-01",
        name: "AUREUM TEE",
        nameAr: "تيشيرت أوريوم",
        size: "L",
        colorId: "noir",
        colorName: "Noir",
        colorNameAr: "نوار",
        qty: 2,
        price: 2450,
        front: "/images/aureum-front.jpg",
      },
    ],
    subtotal: 9750,
    shippingFee: 85,
    discount: 0,
    total: 9835,
  },
  {
    id: "ZN-841504",
    waybillNo: "AWB-ZN-841504",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    confirmedAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    status: "confirmed",
    stockDeducted: true,
    customerName: "سارة عبد الرحمن",
    phone: "01229384711",
    cityId: "giza",
    cityLabel: "الجيزة",
    address: "كمبوند أليجريا، الشيخ زايد، فيلا ١٢",
    note: "تسليم البوابة الرئيسية لو عدم الرد",
    adminNote: "تمت مراجعة تحويل إنستاباي وتجهيز القطعة للتغليف",
    courier: "Bosta",
    allowOpenPackage: true,
    payMethod: "instapay",
    payDetail: "InstaPay · IP9048271",
    isPaidPrepaid: true,
    items: [
      {
        productId: "eclat",
        sku: "ZN-04-CT-04",
        name: "ÉCLAT COAT",
        nameAr: "معطف إيكلا",
        size: "S",
        colorId: "noir",
        colorName: "Noir",
        colorNameAr: "نوار",
        qty: 1,
        price: 14500,
        front: "/images/eclat-front.jpg",
      },
    ],
    subtotal: 14500,
    shippingFee: 0,
    discount: 0,
    total: 14500,
  },
];

export function generateOrderId(): string {
  return `ZN-${Math.floor(100000 + Math.random() * 900000)}`;
}

export function generateWaybillNo(orderId: string): string {
  const numeric = orderId.replace(/\D/g, "") || String(Math.floor(100000 + Math.random() * 900000));
  return `AWB-ZN-${numeric}`;
}

export function computeShippingFee(cityId: string, subtotal: number, settings: StoreSettings): number {
  if (!cityId) return 0;
  if (settings.freeShippingThreshold > 0 && subtotal >= settings.freeShippingThreshold) {
    return 0;
  }
  return settings.shippingRates[cityId] ?? settings.shippingRates.other ?? 100;
}

export function recomputeOrderTotals(order: Order): Order {
  const subtotal = order.items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const shippingFee = Math.max(0, Number(order.shippingFee) || 0);
  const discount = Math.max(0, Number(order.discount) || 0);
  const total = Math.max(0, subtotal + shippingFee - discount);
  return { ...order, subtotal, shippingFee, discount, total };
}

export function loadOrders(): Order[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (raw === null) return seedOrders;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return seedOrders;
    return parsed.filter(
      (item): item is Order =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as Order).id === "string" &&
        typeof (item as Order).customerName === "string" &&
        Array.isArray((item as Order).items),
    );
  } catch {
    return seedOrders;
  }
}

export function saveOrders(orders: Order[]) {
  try {
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  } catch {
    /* ignore quota */
  }
}

export function loadSettings(): StoreSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || "null") as Partial<StoreSettings> | null;
    if (!raw || typeof raw !== "object") return baseSettings;
    return {
      adminPin: typeof raw.adminPin === "string" && raw.adminPin.trim() ? raw.adminPin.trim() : baseSettings.adminPin,
      dropTitleEn: typeof raw.dropTitleEn === "string" ? raw.dropTitleEn : baseSettings.dropTitleEn,
      dropTitleAr: typeof raw.dropTitleAr === "string" ? raw.dropTitleAr : baseSettings.dropTitleAr,
      instaPayAddress: typeof raw.instaPayAddress === "string" ? raw.instaPayAddress : baseSettings.instaPayAddress,
      vodafoneWallet: typeof raw.vodafoneWallet === "string" ? raw.vodafoneWallet : baseSettings.vodafoneWallet,
      defaultCourier: typeof raw.defaultCourier === "string" ? raw.defaultCourier : baseSettings.defaultCourier,
      allowOpenPackageDefault:
        typeof raw.allowOpenPackageDefault === "boolean"
          ? raw.allowOpenPackageDefault
          : baseSettings.allowOpenPackageDefault,
      freeShippingThreshold:
        typeof raw.freeShippingThreshold === "number" && Number.isFinite(raw.freeShippingThreshold)
          ? Math.max(0, raw.freeShippingThreshold)
          : baseSettings.freeShippingThreshold,
      shippingRates: {
        ...baseSettings.shippingRates,
        ...(raw.shippingRates && typeof raw.shippingRates === "object" ? raw.shippingRates : {}),
      },
      enabledPayments: {
        ...baseSettings.enabledPayments,
        ...(raw.enabledPayments && typeof raw.enabledPayments === "object" ? raw.enabledPayments : {}),
      },
    };
  } catch {
    return baseSettings;
  }
}

export function saveSettings(settings: StoreSettings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* ignore quota */
  }
}

export function cityZoneCode(cityId: string): string {
  switch (cityId) {
    case "cairo":
      return "CAI-01";
    case "giza":
      return "GIZ-02";
    case "alex":
      return "ALX-03";
    case "coast":
      return "NCST-04";
    default:
      return "EGY-05";
  }
}

/**
 * Generates deterministic high-contrast barcode bar widths (1..4 units)
 * for crisp vector rendering on shipping waybills.
 */
export function encodeBarcodeBars(code: string): number[] {
  const clean = code.toUpperCase();
  const bars: number[] = [2, 1, 1, 2, 3, 1]; // start guard
  for (let i = 0; i < clean.length; i++) {
    const c = clean.charCodeAt(i);
    bars.push(((c >> 0) % 3) + 1);
    bars.push(((c >> 2) % 2) + 1);
    bars.push(((c >> 3) % 3) + 1);
    bars.push(((c >> 5) % 2) + 1);
    bars.push(((c + i) % 3) + 1);
    bars.push(1);
  }
  bars.push(2, 3, 1, 1, 2, 2); // stop guard
  return bars;
}
