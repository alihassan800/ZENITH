export type ContactInfo = {
  waNumber: string;
  waDisplay: string;
  phone: string;
  email: string;
  address: string;
  addressUrl: string;
  hours: string;
  replyNote: string;
  instagram: string;
  tiktok: string;
  facebook: string;
  x: string;
  pinterest: string;
  youtube: string;
  handle: string;
};

const STORAGE_KEY = "zenith-contact";

export const baseContact: ContactInfo = {
  waNumber: "201002485000",
  waDisplay: "+20 100 248 5000",
  phone: "+20 2 2485 0000",
  email: "atelier@zenith.eg",
  address: "١٧ شارع ٢٦٧، المعادي الجديدة، القاهرة",
  addressUrl: "https://maps.google.com/?q=Maadi+New+Cairo+Street+267",
  hours: "السبت — الخميس · ١١ص — ٩م",
  replyNote: "الرد عادةً خلال ساعتين في مواعيد الأتيليه.",
  instagram: "https://instagram.com/zenith.eg",
  tiktok: "https://tiktok.com/@zenith.eg",
  facebook: "https://facebook.com/zenith.eg",
  x: "https://x.com/zenith_eg",
  pinterest: "https://pinterest.com/zenitheg",
  youtube: "https://youtube.com/@zenith.eg",
  handle: "@ZENITH.EG",
};

const STRING_FIELDS: (keyof ContactInfo)[] = [
  "waNumber",
  "waDisplay",
  "phone",
  "email",
  "address",
  "addressUrl",
  "hours",
  "replyNote",
  "instagram",
  "tiktok",
  "facebook",
  "x",
  "pinterest",
  "youtube",
  "handle",
];

export function loadContact(): ContactInfo {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<ContactInfo> | null;
    if (!raw || typeof raw !== "object") return baseContact;
    const merged = { ...baseContact };
    for (const key of STRING_FIELDS) {
      const value = raw[key];
      if (typeof value === "string") merged[key] = value;
    }
    return merged;
  } catch {
    return baseContact;
  }
}

export function saveContact(next: ContactInfo) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function whatsappLink(number: string, message: string) {
  const digits = number.replace(/\D/g, "") || "201002485000";
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function telLink(number: string) {
  return `tel:${number.replace(/[^\d+]/g, "")}`;
}

export function mailtoLink(email: string, subject = "ZÉNITH — Cairo Atelier") {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}

export function isValidUrl(value: string) {
  return /^https?:\/\//i.test(value.trim());
}
