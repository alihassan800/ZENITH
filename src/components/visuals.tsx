import { useMemo } from "react";
import type { Kind } from "../data";
import { formatNumber } from "../data";
import { useI18n } from "../i18n";
import { useStore } from "../store";

function fabricMatrix(hex: string) {
  const rgb = hex.match(/[\da-f]{2}/gi)?.map((part) => Number.parseInt(part, 16) / 255) ?? [1, 1, 1];
  const luminance = [0.2126, 0.7152, 0.0722];
  const gain = 8.2;
  const shadowCut = 0.018;
  const channels = rgb.map((channel) => {
    const factor = channel * gain;
    return [
      factor * luminance[0],
      factor * luminance[1],
      factor * luminance[2],
      0,
      -factor * shadowCut,
    ];
  });
  return [...channels.flat(), 0, 0, 0, 1, 0].join(" ");
}

export function GoldDefs() {
  const { products } = useStore();
  const fabricColors = useMemo(
    () =>
      Array.from(
        new Map(products.flatMap((product) => product.colors).map((color) => [color.id, color])).values(),
      ),
    [products],
  );
  return (
    <svg className="gold-defs" aria-hidden width="0" height="0">
      <defs>
        <linearGradient id="goldMetal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff6df" />
          <stop offset="38%" stopColor="#e4cb8a" />
          <stop offset="70%" stopColor="#b8923f" />
          <stop offset="100%" stopColor="#6e5830" />
        </linearGradient>
        <linearGradient id="clothSide" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#2c2822" />
          <stop offset="42%" stopColor="#3a342b" />
          <stop offset="78%" stopColor="#8a7040" />
          <stop offset="100%" stopColor="#f3e6c4" />
        </linearGradient>
        <linearGradient id="sleeveSide" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1a1714" />
          <stop offset="60%" stopColor="#2a261f" />
          <stop offset="100%" stopColor="#d4b56a" />
        </linearGradient>
        <linearGradient id="clothSide-bone" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#5e574a" />
          <stop offset="48%" stopColor="#9d9380" />
          <stop offset="84%" stopColor="#cfc4ae" />
          <stop offset="100%" stopColor="#fff7e2" />
        </linearGradient>
        <linearGradient id="sleeveSide-bone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4c463c" />
          <stop offset="62%" stopColor="#857c6a" />
          <stop offset="100%" stopColor="#ece0c6" />
        </linearGradient>
        <linearGradient id="clothSide-taupe" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#352e27" />
          <stop offset="46%" stopColor="#5c4f41" />
          <stop offset="82%" stopColor="#9c866a" />
          <stop offset="100%" stopColor="#f5e7c7" />
        </linearGradient>
        <linearGradient id="sleeveSide-taupe" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#26211c" />
          <stop offset="60%" stopColor="#483e33" />
          <stop offset="100%" stopColor="#caa870" />
        </linearGradient>
        <linearGradient id="clothSide-olive" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1d2016" />
          <stop offset="46%" stopColor="#353827" />
          <stop offset="82%" stopColor="#747047" />
          <stop offset="100%" stopColor="#ece0b6" />
        </linearGradient>
        <linearGradient id="sleeveSide-olive" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#14160f" />
          <stop offset="60%" stopColor="#292c1e" />
          <stop offset="100%" stopColor="#bfa563" />
        </linearGradient>
        <linearGradient id="clothSide-ink" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#101722" />
          <stop offset="46%" stopColor="#1e2a3a" />
          <stop offset="82%" stopColor="#565e6b" />
          <stop offset="100%" stopColor="#efe0b8" />
        </linearGradient>
        <linearGradient id="sleeveSide-ink" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0b1018" />
          <stop offset="60%" stopColor="#182230" />
          <stop offset="100%" stopColor="#b89c5a" />
        </linearGradient>
        <linearGradient id="clothSide-charcoal" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#222220" />
          <stop offset="46%" stopColor="#3c3c39" />
          <stop offset="82%" stopColor="#786b52" />
          <stop offset="100%" stopColor="#f3e6c4" />
        </linearGradient>
        <linearGradient id="sleeveSide-charcoal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#171716" />
          <stop offset="60%" stopColor="#2f2f2c" />
          <stop offset="100%" stopColor="#cfb170" />
        </linearGradient>
        <filter id="rimGlow" x="-30%" y="-20%" width="160%" height="140%">
          <feDropShadow dx="1.4" dy="0" stdDeviation="1.1" floodColor="#e0c88a" floodOpacity="0.45" />
        </filter>
        {fabricColors.map((color) => (
          <filter key={color.id} id={`cloth-${color.id}`} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={fabricMatrix(color.hex)} />
          </filter>
        ))}
      </defs>
    </svg>
  );
}

export function Hanger({ mini = false }: { mini?: boolean }) {
  const w = mini ? 28 : 62;
  return (
    <svg
      className="hanger"
      width={w}
      height={Math.round(w * 0.66)}
      viewBox="0 0 70 46"
      fill="none"
      aria-hidden
    >
      <path d="M35 31 V15" stroke="url(#goldMetal)" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M35 15 C35 7 27 4 24.5 8.5 C22 13 27 16.5 32.5 15"
        stroke="url(#goldMetal)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M11 33 H59" stroke="url(#goldMetal)" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M11 33 L35 43 L59 33" stroke="url(#goldMetal)" strokeWidth="1.05" opacity="0.75" />
    </svg>
  );
}

function gradientIds(tint?: string) {
  const keyed =
    tint === "bone" || tint === "taupe" || tint === "olive" || tint === "ink" || tint === "charcoal";
  return {
    cloth: keyed ? `url(#clothSide-${tint})` : "url(#clothSide)",
    sleeve: keyed ? `url(#sleeveSide-${tint})` : "url(#sleeveSide)",
  };
}

function Tee({ tint }: { tint?: string }) {
  const g = gradientIds(tint);
  return (
    <g filter="url(#rimGlow)">
      <path
        fill={g.sleeve}
        d="M56 42 C74 50 94 68 100 88 C102 98 94 104 86 99 C74 90 64 70 54 54 C50 46 52 42 56 42Z"
      />
      <path
        fill={g.cloth}
        stroke="#e0c88a"
        strokeWidth="1.15"
        d="M32 36 C28 46 26 62 29 84 L33 172 C34 184 44 192 58 193 L76 191 C84 189 88 180 86 166 L82 88 C84 64 76 46 62 38 C52 32 40 30 32 36Z"
      />
      <path fill="#1a1714" d="M36 32 C44 18 60 16 68 28 C60 36 46 38 36 34Z" />
      <path d="M40 30 C50 20 60 20 66 30" stroke="#f0e2bc" strokeWidth="1" fill="none" />
      <path
        d="M68 32 C80 52 86 90 84 140 C83 168 86 182 76 192"
        stroke="#f6edd4"
        strokeWidth="1.35"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  );
}

function Hoodie({ tint }: { tint?: string }) {
  const g = gradientIds(tint);
  return (
    <g filter="url(#rimGlow)">
      <path
        fill={g.cloth}
        stroke="#e0c88a"
        strokeWidth="1.15"
        d="M44 70 C36 54 34 36 44 20 C56 4 82 2 96 18 C108 32 110 50 98 66 C90 76 76 78 66 68 C58 78 48 78 44 70Z"
      />
      <path d="M64 66 C74 54 86 52 92 62" stroke="#0a0a0a" strokeWidth="2" fill="none" />
      <path
        fill={g.sleeve}
        d="M72 82 C94 94 116 124 122 162 C124 178 114 186 104 180 C98 162 86 128 72 106 C66 96 64 86 68 80Z"
      />
      <path
        fill={g.cloth}
        stroke="#e0c88a"
        strokeWidth="1.15"
        d="M34 72 C26 88 24 112 30 140 L34 228 C36 244 50 254 68 256 L96 254 C110 252 114 238 112 220 L116 146 C118 112 108 88 90 76 C78 68 56 66 44 72 C38 74 36 74 34 72Z"
      />
      <path d="M48 158 C56 150 92 150 100 162 L98 190 C74 200 52 190 46 176Z" fill="#100e0c" />
      <path d="M48 164 H96" stroke="#c6a15b" strokeWidth="0.7" opacity="0.45" />
      <rect x="36" y="234" width="74" height="16" fill="#141210" />
      <path d="M38 238 H106 M38 243 H106 M38 248 H106" stroke="#c6a15b" strokeWidth="0.55" opacity="0.4" />
      <circle cx="58" cy="124" r="1.7" fill="#f0e2bc" />
      <circle cx="68" cy="132" r="1.7" fill="#f0e2bc" />
      <path d="M56 78 L58 122" stroke="#a48445" strokeWidth="0.6" opacity="0.7" />
      <path d="M66 80 L66 128" stroke="#a48445" strokeWidth="0.6" opacity="0.7" />
      <path
        d="M98 22 C112 46 118 90 116 150 C114 200 112 232 100 252"
        stroke="#f6edd4"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  );
}

function Bomber({ tint }: { tint?: string }) {
  const g = gradientIds(tint);
  return (
    <g filter="url(#rimGlow)">
      <path
        fill={g.sleeve}
        d="M60 58 C80 66 104 88 110 118 C112 132 104 140 94 134 C84 122 72 96 60 78 C56 70 56 62 60 58Z"
      />
      <path fill="#141210" d="M86 128 H98 V146 H88Z" />
      <path
        fill={g.cloth}
        stroke="#e0c88a"
        strokeWidth="1.15"
        d="M34 48 C30 58 28 72 32 90 L36 150 C38 166 48 176 64 178 L86 176 C96 174 100 164 98 150 L96 96 C98 74 90 56 76 48 C64 42 46 42 34 48Z"
      />
      <path fill="#1a1714" d="M40 40 C48 28 66 26 76 38 C68 48 50 50 40 44Z" />
      <path d="M38 44 H74 M38 48 H72" stroke="#c6a15b" strokeWidth="0.7" opacity="0.55" />
      <rect x="34" y="164" width="62" height="12" fill="#141210" />
      <path d="M36 168 H92 M36 172 H92" stroke="#c6a15b" strokeWidth="0.6" opacity="0.45" />
      <path d="M92 118 V132" stroke="#f0e2bc" strokeWidth="1.4" strokeLinecap="round" />
      <path
        d="M76 40 C90 54 98 80 96 120 C95 148 98 166 88 176"
        stroke="#f6edd4"
        strokeWidth="1.35"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  );
}

function Coat({ tint }: { tint?: string }) {
  const g = gradientIds(tint);
  return (
    <g filter="url(#rimGlow)">
      <path
        fill={g.sleeve}
        d="M46 62 L38 176 L54 180 L62 74Z"
      />
      <path
        fill={g.cloth}
        stroke="#e0c88a"
        strokeWidth="1.15"
        d="M40 46 L38 54 C36 90 34 150 32 210 C30 250 26 292 18 328 L84 332 C90 292 86 246 82 196 L78 96 L64 58 L52 42 C46 34 42 38 40 46Z"
      />
      <path fill="#221e18" d="M50 44 L70 72 L58 86 L42 54Z" />
      <path fill="#1a1714" d="M42 38 L56 18 L68 40 L54 50Z" />
      <circle cx="60" cy="128" r="3.4" fill="none" stroke="#e8d5a3" strokeWidth="1.1" />
      <circle cx="60" cy="128" r="1.1" fill="#e8d5a3" />
      <path d="M30 300 L24 326" stroke="#0a0a0a" strokeWidth="1.2" />
      <path
        d="M66 40 C78 80 84 150 80 220 C78 270 84 308 74 330"
        stroke="#f6edd4"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  );
}

function Zip({ tint }: { tint?: string }) {
  const g = gradientIds(tint);
  return (
    <g filter="url(#rimGlow)">
      <path
        fill={g.cloth}
        stroke="#e0c88a"
        strokeWidth="1.15"
        d="M48 72 C40 56 40 38 50 22 C60 8 82 6 94 20 C104 32 106 50 96 64 C88 74 74 76 66 66 C58 76 50 76 48 72Z"
      />
      <path
        fill={g.sleeve}
        d="M70 80 C88 90 106 118 110 154 C112 168 104 174 96 168 C90 150 80 120 68 102 C64 94 64 84 68 78Z"
      />
      <path
        fill={g.cloth}
        stroke="#e0c88a"
        strokeWidth="1.15"
        d="M40 74 C34 88 32 108 36 132 L40 220 C42 236 52 244 66 246 L90 244 C100 242 104 230 102 214 L104 136 C106 108 98 86 84 76 C74 70 56 68 46 74 C42 76 40 76 40 74Z"
      />
      <path d="M92 78 V228" stroke="#f0e2bc" strokeWidth="1.15" />
      <rect x="88" y="108" width="6" height="8" fill="#f0e2bc" />
      <rect x="40" y="228" width="62" height="14" fill="#141210" />
      <path d="M42 232 H98 M42 236 H98" stroke="#c6a15b" strokeWidth="0.55" opacity="0.4" />
      <path
        d="M94 24 C106 48 110 90 108 150 C106 196 104 226 94 244"
        stroke="#f6edd4"
        strokeWidth="1.35"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  );
}

const boxes: Record<Kind, string> = {
  tee: "0 0 108 206",
  hoodie: "0 0 130 270",
  bomber: "0 0 118 196",
  coat: "0 0 100 344",
  zip: "0 0 118 258",
};

export function Silhouette({ kind, tint }: { kind: Kind; tint?: string }) {
  return (
    <svg className="sil" viewBox={boxes[kind]} preserveAspectRatio="xMidYMin meet" aria-hidden>
      {kind === "tee" && <Tee tint={tint} />}
      {kind === "hoodie" && <Hoodie tint={tint} />}
      {kind === "bomber" && <Bomber tint={tint} />}
      {kind === "coat" && <Coat tint={tint} />}
      {kind === "zip" && <Zip tint={tint} />}
    </svg>
  );
}

export function Price({
  value,
  size = "md",
}: {
  value: number;
  size?: "sm" | "md" | "lg";
}) {
  const { lang, t } = useI18n();
  return (
    <span className={`price price-${size}`}>
      <span className="price-num latin">{formatNumber(value)}</span>
      <span className="price-cur">
        {lang === "ar" ? (
          <>
            <span className="ar">{t("egpUnit")}</span>
            <span className="latin">EGP</span>
          </>
        ) : (
          <>
            <span>EGP</span>
            <span className="ar">{t("egpUnit")}</span>
          </>
        )}
      </span>
    </span>
  );
}
