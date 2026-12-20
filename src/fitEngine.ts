import type { Kind, Product } from "./data";

export type BuildType = "slim" | "regular" | "athletic" | "broad";
export type Gender = "male" | "female";

export type AvatarProfile = {
  heightCm: number;
  weightKg: number;
  build: BuildType;
  gender: Gender;
};

export type SizeCode = "XS" | "S" | "M" | "L" | "XL";

export type GarmentSpec = {
  chestCm: number;
  shoulderCm: number;
  lengthCm: number;
  sleeveCm: number;
};

export type FitState = "tight" | "snug" | "ideal" | "relaxed" | "oversized";

export type ZoneFit = {
  state: FitState;
  easeCm: number;
  /** -1 (very tight) .. 0 (ideal) .. +1 (very loose) */
  tension: number;
};

export type FitAnalysis = {
  size: SizeCode;
  recommendedSize: SizeCode;
  overall: FitState;
  spec: GarmentSpec;
  body: {
    chestCm: number;
    waistCm: number;
    hipCm: number;
    shoulderCm: number;
  };
  shoulders: ZoneFit;
  chest: ZoneFit;
  length: ZoneFit;
  /** Visual 3D multipliers for avatar + garment */
  visual: {
    avatarHeightScale: number;
    avatarWidthScale: number;
    avatarShoulderBoost: number;
    avatarWaistRatio: number;
    avatarHipScale: number;
    garmentRadialEase: number;
    garmentShoulderDrop: number;
    garmentLengthScale: number;
    garmentSleeveScale: number;
  };
};

export const SIZE_ORDER: SizeCode[] = ["XS", "S", "M", "L", "XL"];

export const DEFAULT_AVATAR_PROFILE: AvatarProfile = {
  heightCm: 175,
  weightKg: 72,
  build: "regular",
  gender: "male",
};

const STORAGE_KEY = "zenith-avatar-profile";

export function loadAvatarProfile(): AvatarProfile {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<AvatarProfile> | null;
    if (!raw || typeof raw !== "object") return DEFAULT_AVATAR_PROFILE;
    const heightCm =
      typeof raw.heightCm === "number" ? Math.min(202, Math.max(155, Math.round(raw.heightCm))) : 175;
    const weightKg =
      typeof raw.weightKg === "number" ? Math.min(125, Math.max(48, Math.round(raw.weightKg))) : 72;
    const build: BuildType =
      raw.build === "slim" || raw.build === "regular" || raw.build === "athletic" || raw.build === "broad"
        ? raw.build
        : "regular";
    const gender: Gender = raw.gender === "female" ? "female" : "male";
    return { heightCm, weightKg, build, gender };
  } catch {
    return DEFAULT_AVATAR_PROFILE;
  }
}

export function saveAvatarProfile(profile: AvatarProfile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    /* ignore storage quota */
  }
}

/**
 * Atelier garment measurements (full chest circumference, shoulder width, back length, sleeve length)
 * calibrated for each ZÉNITH silhouette block.
 */
const GARMENT_TABLES: Record<Kind, Record<SizeCode, GarmentSpec>> = {
  tee: {
    XS: { chestCm: 100, shoulderCm: 45, lengthCm: 66, sleeveCm: 21 },
    S: { chestCm: 106, shoulderCm: 47, lengthCm: 68, sleeveCm: 22 },
    M: { chestCm: 112, shoulderCm: 49, lengthCm: 71, sleeveCm: 23.5 },
    L: { chestCm: 118, shoulderCm: 51, lengthCm: 73.5, sleeveCm: 25 },
    XL: { chestCm: 125, shoulderCm: 53.5, lengthCm: 76, sleeveCm: 26.5 },
  },
  bomber: {
    XS: { chestCm: 102, shoulderCm: 45, lengthCm: 61, sleeveCm: 61 },
    S: { chestCm: 108, shoulderCm: 46.8, lengthCm: 63, sleeveCm: 62.5 },
    M: { chestCm: 114, shoulderCm: 48.8, lengthCm: 65, sleeveCm: 64 },
    L: { chestCm: 120, shoulderCm: 50.8, lengthCm: 67, sleeveCm: 65.5 },
    XL: { chestCm: 127, shoulderCm: 53, lengthCm: 69, sleeveCm: 67 },
  },
  coat: {
    XS: { chestCm: 104, shoulderCm: 44.5, lengthCm: 112, sleeveCm: 62 },
    S: { chestCm: 110, shoulderCm: 46.5, lengthCm: 115, sleeveCm: 63.5 },
    M: { chestCm: 116, shoulderCm: 48.5, lengthCm: 118, sleeveCm: 65 },
    L: { chestCm: 122, shoulderCm: 50.5, lengthCm: 121, sleeveCm: 66.5 },
    XL: { chestCm: 129, shoulderCm: 52.5, lengthCm: 124, sleeveCm: 68 },
  },
  hoodie: {
    XS: { chestCm: 108, shoulderCm: 49, lengthCm: 67, sleeveCm: 61 },
    S: { chestCm: 114, shoulderCm: 51, lengthCm: 69.5, sleeveCm: 62.5 },
    M: { chestCm: 120, shoulderCm: 53, lengthCm: 72, sleeveCm: 64 },
    L: { chestCm: 126, shoulderCm: 55, lengthCm: 74.5, sleeveCm: 65.5 },
    XL: { chestCm: 133, shoulderCm: 57.5, lengthCm: 77, sleeveCm: 67 },
  },
  zip: {
    XS: { chestCm: 98, shoulderCm: 44, lengthCm: 65, sleeveCm: 62 },
    S: { chestCm: 104, shoulderCm: 46, lengthCm: 67, sleeveCm: 63.5 },
    M: { chestCm: 110, shoulderCm: 48, lengthCm: 69.5, sleeveCm: 65 },
    L: { chestCm: 116, shoulderCm: 50, lengthCm: 72, sleeveCm: 66.5 },
    XL: { chestCm: 123, shoulderCm: 52, lengthCm: 74.5, sleeveCm: 68 },
  },
};

/** Ideal chest ease (garment chest minus body chest) for each silhouette */
const TARGET_EASE: Record<Kind, { idealChest: number; idealShoulder: number; lengthRatio: number }> = {
  tee: { idealChest: 14, idealShoulder: 3.5, lengthRatio: 0.398 },
  bomber: { idealChest: 15, idealShoulder: 3.2, lengthRatio: 0.365 },
  coat: { idealChest: 17, idealShoulder: 3.0, lengthRatio: 0.663 },
  hoodie: { idealChest: 21, idealShoulder: 6.5, lengthRatio: 0.405 },
  zip: { idealChest: 11, idealShoulder: 2.2, lengthRatio: 0.39 },
};

export function computeBodyDimensions(profile: AvatarProfile) {
  const heightM = profile.heightCm / 100;
  const bmi = profile.weightKg / (heightM * heightM);
  const female = profile.gender === "female";

  const buildChestDelta =
    profile.build === "athletic" ? 3.5 : profile.build === "broad" ? 4.5 : profile.build === "slim" ? -3 : 0;
  const buildShoulderDelta =
    profile.build === "athletic" ? 2.4 : profile.build === "broad" ? 1.8 : profile.build === "slim" ? -1.6 : 0;
  const buildWaistDelta =
    profile.build === "athletic" ? -3.5 : profile.build === "broad" ? 4.2 : profile.build === "slim" ? -3.2 : 0;

  const genderChestDelta = female ? -6 : 2;
  const genderShoulderDelta = female ? -4.6 : 0.8;
  const genderWaistDelta = female ? -2.4 : 1.2;
  const genderHipDelta = female ? 6.5 : -2;

  const chestCm = Math.round(
    (82 + (bmi - 19) * 2.15 + (profile.heightCm - 170) * 0.22 + buildChestDelta + genderChestDelta) * 10,
  ) / 10;
  const waistCm = Math.round(
    (68 + (bmi - 19) * 2.35 + (profile.heightCm - 170) * 0.16 + buildWaistDelta + genderWaistDelta) * 10,
  ) / 10;
  const hipCm = Math.round(
    (86 + (bmi - 19) * 1.9 + (profile.heightCm - 170) * 0.2 + genderHipDelta) * 10,
  ) / 10;
  const shoulderCm = Math.round(
    (41.5 + (profile.heightCm - 170) * 0.17 + (bmi - 21) * 0.42 + buildShoulderDelta + genderShoulderDelta) * 10,
  ) / 10;

  return { chestCm, waistCm, hipCm, shoulderCm, bmi };
}

function classifyDelta(deltaFromIdeal: number, tightCut: number, snugCut: number, relaxedCut: number, overCut: number): ZoneFit {
  let state: FitState = "ideal";
  if (deltaFromIdeal <= tightCut) state = "tight";
  else if (deltaFromIdeal <= snugCut) state = "snug";
  else if (deltaFromIdeal >= overCut) state = "oversized";
  else if (deltaFromIdeal >= relaxedCut) state = "relaxed";

  const tension = Math.max(-1, Math.min(1, deltaFromIdeal / 12));
  return {
    state,
    easeCm: Math.round(deltaFromIdeal * 10) / 10,
    tension,
  };
}

export function recommendSize(product: Product, profile: AvatarProfile): SizeCode {
  const body = computeBodyDimensions(profile);
  const target = TARGET_EASE[product.kind];
  const table = GARMENT_TABLES[product.kind];

  let bestSize: SizeCode = "M";
  let bestCost = Number.POSITIVE_INFINITY;

  for (const code of SIZE_ORDER) {
    const spec = table[code];
    const chestDelta = spec.chestCm - body.chestCm - target.idealChest;
    const shoulderDelta = spec.shoulderCm - body.shoulderCm - target.idealShoulder;
    const expectedLen = profile.heightCm * target.lengthRatio;
    const lenDelta = spec.lengthCm - expectedLen;

    // Penalize tightness more heavily than slight ease for luxury drape
    const chestPenalty = chestDelta < 0 ? Math.abs(chestDelta) * 1.55 : chestDelta * 0.95;
    const shoulderPenalty = shoulderDelta < 0 ? Math.abs(shoulderDelta) * 2.1 : shoulderDelta * 1.25;
    const lengthPenalty = Math.abs(lenDelta) * 0.65;
    const cost = chestPenalty + shoulderPenalty + lengthPenalty;

    if (cost < bestCost) {
      bestCost = cost;
      bestSize = code;
    }
  }

  return bestSize;
}

export function analyzeFit(product: Product, rawSize: string | null, profile: AvatarProfile): FitAnalysis {
  const recommendedSize = recommendSize(product, profile);
  const size: SizeCode =
    rawSize && (SIZE_ORDER as string[]).includes(rawSize) ? (rawSize as SizeCode) : recommendedSize;

  const body = computeBodyDimensions(profile);
  const spec = GARMENT_TABLES[product.kind][size];
  const target = TARGET_EASE[product.kind];

  const chestEase = spec.chestCm - body.chestCm;
  const chestDelta = chestEase - target.idealChest;

  const shoulderEase = spec.shoulderCm - body.shoulderCm;
  const shoulderDelta = shoulderEase - target.idealShoulder;

  const expectedLen = profile.heightCm * target.lengthRatio;
  const lenDelta = spec.lengthCm - expectedLen;

  const chest = classifyDelta(chestDelta, -7.5, -3.5, 4.5, 9.5);
  const shoulders = classifyDelta(shoulderDelta, -2.6, -1.2, 1.8, 3.6);
  const length = classifyDelta(lenDelta, -4.5, -2.0, 2.6, 5.2);

  // Overall fit prioritizes tightest constraint first, otherwise dominant drape
  let overall: FitState = "ideal";
  if (chest.state === "tight" || shoulders.state === "tight") overall = "tight";
  else if (chest.state === "snug" || shoulders.state === "snug") overall = "snug";
  else if (chest.state === "oversized" || shoulders.state === "oversized") overall = "oversized";
  else if (chest.state === "relaxed" || shoulders.state === "relaxed") overall = "relaxed";

  const female = profile.gender === "female";
  const avatarHeightScale = profile.heightCm / 176;
  const avatarWidthScale = Math.max(0.82, Math.min(1.24, 0.88 + (body.bmi - 18.5) * 0.022));
  const buildBoost =
    profile.build === "athletic" ? 1.07 : profile.build === "broad" ? 1.05 : profile.build === "slim" ? 0.94 : 1;
  const avatarShoulderBoost = buildBoost * (female ? 0.89 : 1.02);
  const buildWaist =
    profile.build === "athletic" ? 0.84 : profile.build === "broad" ? 1.06 : profile.build === "slim" ? 0.89 : 0.95;
  const avatarWaistRatio = buildWaist * (female ? 0.84 : 1);
  const avatarHipScale = female ? 1.13 : 0.98;

  // How loose or tight the 3D garment shell sits around the avatar
  const garmentRadialEase = Math.max(0.985, Math.min(1.34, 1.02 + chestEase * 0.0052));
  const garmentShoulderDrop = Math.max(-0.02, Math.min(0.13, shoulderEase * 0.0095));
  const garmentLengthScale = Math.max(0.88, Math.min(1.16, spec.lengthCm / expectedLen));
  const garmentSleeveScale = Math.max(0.9, Math.min(1.14, 1 + (SIZE_ORDER.indexOf(size) - 2) * 0.035));

  return {
    size,
    recommendedSize,
    overall,
    spec,
    body: {
      chestCm: body.chestCm,
      waistCm: body.waistCm,
      hipCm: body.hipCm,
      shoulderCm: body.shoulderCm,
    },
    shoulders,
    chest,
    length,
    visual: {
      avatarHeightScale,
      avatarWidthScale,
      avatarShoulderBoost,
      avatarWaistRatio,
      avatarHipScale,
      garmentRadialEase,
      garmentShoulderDrop,
      garmentLengthScale,
      garmentSleeveScale,
    },
  };
}
