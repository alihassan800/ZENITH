import { useEffect, useRef, useState } from "react";
import { findColor, getProductTotalStock, getSizeQty, type Product } from "../data";
import { useStore } from "../store";
import {
  loadAvatarProfile,
  recommendSize,
  saveAvatarProfile,
  type AvatarProfile,
} from "../fitEngine";
import { piece, useI18n } from "../i18n";
import { AvatarTryOn3D } from "./AvatarTryOn3D";
import { Price } from "./visuals";

type DetailProps = {
  product: Product;
  list: Product[];
  closing: boolean;
  bagQty: (productId: string, size: string, color: string) => number;
  onChange: (id: string) => void;
  onClose: () => void;
  onAdd: (productId: string, size: string, color: string) => void;
  onBuy: (productId: string, size: string, color: string) => void;
  onOpenBag: () => void;
  bagCount: number;
};

export function Detail({
  product,
  list,
  closing,
  bagQty,
  onChange,
  onClose,
  onAdd,
  onBuy,
  onOpenBag,
  bagCount,
}: DetailProps) {
  const { t, tf, lang } = useI18n();
  const { products: catalog, settings } = useStore();
  const copy = piece(product, lang);
  const navList = list.some((p) => p.id === product.id) ? list : catalog;
  const [viewMode, setViewMode] = useState<"photo" | "avatar3d">("photo");
  const [face, setFace] = useState<"front" | "back">("front");
  const [size, setSize] = useState<string | null>(null);
  const [color, setColor] = useState(product.defaultColor);
  const [avatarProfile, setAvatarProfile] = useState<AvatarProfile>(() => ({
    ...loadAvatarProfile(),
    gender: product.department === "women" ? "female" : "male",
  }));
  const [needSize, setNeedSize] = useState(false);
  const [added, setAdded] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const index = Math.max(0, navList.findIndex((p) => p.id === product.id));
  const prev = navList[(index - 1 + navList.length) % navList.length];
  const next = navList[(index + 1) % navList.length];
  const prevCopy = piece(prev, lang);
  const nextCopy = piece(next, lang);
  const selectedColor = findColor(product, color);
  const colorName = lang === "ar" ? selectedColor.nameAr : selectedColor.name;
  const recommended = recommendSize(product, avatarProfile);
  const held = size ? bagQty(product.id, size, color) : 0;
  const totalStock = getProductTotalStock(product);
  const activeSizeQty = size ? getSizeQty(product, size) : totalStock;

  function updateProfile(next: AvatarProfile) {
    setAvatarProfile(next);
    saveAvatarProfile(next);
  }

  function openAvatar3D() {
    if (!size) {
      setSize(recommended);
      setNeedSize(false);
    }
    setViewMode("avatar3d");
    leftRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  useEffect(() => {
    const nextGender = product.department === "women" ? "female" : "male";
    const syncedProfile: AvatarProfile = { ...avatarProfile, gender: nextGender };
    setAvatarProfile(syncedProfile);
    saveAvatarProfile(syncedProfile);
    setFace("front");
    setSize((prevSize) => (viewMode === "avatar3d" ? prevSize ?? recommendSize(product, syncedProfile) : null));
    setColor(product.defaultColor);
    setNeedSize(false);
    setAdded(false);
    setLoaded(false);
    rightRef.current?.scrollTo(0, 0);
    headingRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id]);

  useEffect(() => {
    setLoaded(false);
  }, [face]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const forward = lang === "ar" ? e.key === "ArrowLeft" : e.key === "ArrowRight";
      const backward = lang === "ar" ? e.key === "ArrowRight" : e.key === "ArrowLeft";
      if (forward) {
        e.preventDefault();
        onChange(next.id);
      } else if (backward) {
        e.preventDefault();
        onChange(prev.id);
      } else if (e.key === "f" || e.key === "F") {
        setFace("front");
      } else if (e.key === "b" || e.key === "B") {
        setFace("back");
      } else if (e.key === "3" || e.key === "v" || e.key === "V") {
        setViewMode((m) => (m === "avatar3d" ? "photo" : "avatar3d"));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next.id, prev.id, onChange, lang]);

  function requireSize() {
    if (!size || getSizeQty(product, size) <= 0) {
      setNeedSize(true);
      return false;
    }
    return true;
  }

  function add() {
    if (!size || !requireSize()) return;
    onAdd(product.id, size, color);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  }

  function buy() {
    if (!size || !requireSize()) return;
    onBuy(product.id, size, color);
  }

  return (
    <div
      className={`detail-overlay${closing ? " closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={copy.name}
    >
      <div className="detail-left" ref={leftRef}>
        <div
          className={`photo-stage${viewMode === "avatar3d" ? " is-3d" : ""}`}
          onTouchStart={(e) => {
            if (viewMode === "avatar3d") return;
            touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            swiped.current = false;
          }}
          onTouchEnd={(e) => {
            if (viewMode === "avatar3d" || !touch.current) return;
            const dx = e.changedTouches[0].clientX - touch.current.x;
            const dy = e.changedTouches[0].clientY - touch.current.y;
            if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
              swiped.current = true;
              const forward = lang === "ar" ? dx > 0 : dx < 0;
              onChange(forward ? next.id : prev.id);
            }
          }}
        >
          <button
            type="button"
            className="edge-nav prev"
            onClick={() => onChange(prev.id)}
            aria-label={`${t("prev")}, ${prevCopy.name}`}
          >
            <Chevron dir="left" />
          </button>
          <button
            type="button"
            className="edge-nav next"
            onClick={() => onChange(next.id)}
            aria-label={`${t("next")}, ${nextCopy.name}`}
          >
            <Chevron dir="right" />
          </button>

          {viewMode === "avatar3d" ? (
            <AvatarTryOn3D
              product={product}
              selectedColor={selectedColor}
              selectedSize={size}
              onSelectSize={(nextSize) => {
                setSize(nextSize);
                setNeedSize(false);
              }}
              profile={avatarProfile}
              onChangeProfile={updateProfile}
              faceHint={face}
            />
          ) : (
            <>
              <div className="flip-scene" key={product.id}>
                {!loaded && <div className="img-wait" aria-hidden />}
                <div className={`flip-card${face === "back" ? " is-back" : ""}`}>
                  <img
                    key={`${product.id}-${selectedColor.id}-front`}
                    className="flip-face front"
                    src={product.front}
                    alt={face === "front" ? `${copy.name}, ${colorName}, ${t("viewFront")}` : ""}
                    draggable={false}
                    style={{
                      filter: selectedColor.id === "noir" ? "none" : `url(#cloth-${selectedColor.id})`,
                    }}
                    onLoad={() => face === "front" && setLoaded(true)}
                  />
                  <img
                    key={`${product.id}-${selectedColor.id}-back`}
                    className="flip-face back"
                    src={product.back}
                    alt={face === "back" ? `${copy.name}, ${colorName}, ${t("viewBack")}` : ""}
                    draggable={false}
                    style={{
                      filter: selectedColor.id === "noir" ? "none" : `url(#cloth-${selectedColor.id})`,
                    }}
                    onLoad={() => face === "back" && setLoaded(true)}
                  />
                </div>
                <button
                  type="button"
                  className="flip-hit"
                  aria-label={tf("showOther", {
                    face: face === "front" ? t("viewBack") : t("viewFront"),
                  })}
                  onClick={() => {
                    if (swiped.current) {
                      swiped.current = false;
                      return;
                    }
                    setFace((f) => (f === "front" ? "back" : "front"));
                  }}
                />
              </div>
              <div className="photo-color-chip" aria-live="polite">
                <i style={{ background: selectedColor.hex }} />
                <span>{colorName}</span>
              </div>
            </>
          )}
        </div>
        <div className="left-controls">
          <div className="segment" role="group" aria-label={t("garmentView")}>
            <button
              type="button"
              className={viewMode === "photo" && face === "front" ? "on" : ""}
              aria-pressed={viewMode === "photo" && face === "front"}
              onClick={() => {
                setViewMode("photo");
                setFace("front");
              }}
            >
              {t("front")}
            </button>
            <button
              type="button"
              className={viewMode === "photo" && face === "back" ? "on" : ""}
              aria-pressed={viewMode === "photo" && face === "back"}
              onClick={() => {
                setViewMode("photo");
                setFace("back");
              }}
            >
              {t("back")}
            </button>
            <button
              type="button"
              className={`seg-3d${viewMode === "avatar3d" ? " on" : ""}`}
              aria-pressed={viewMode === "avatar3d"}
              onClick={openAvatar3D}
            >
              <Cube3DIcon />
              <span>{t("avatar3d")}</span>
            </button>
          </div>
          <div className="step-row">
            <button
              type="button"
              className="nav-text"
              onClick={() => onChange(prev.id)}
              disabled={navList.length <= 1}
            >
              <small>{t("prev")}</small>
              <span>{prevCopy.name}</span>
            </button>
            <p className="step-count">
              {(index + 1).toString().padStart(2, "0")}
              <span> / {navList.length.toString().padStart(2, "0")}</span>
            </p>
            <button
              type="button"
              className="nav-text next"
              onClick={() => onChange(next.id)}
              disabled={navList.length <= 1}
            >
              <small>{t("next")}</small>
              <span>{nextCopy.name}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="detail-right" ref={rightRef}>
        <div className="detail-tools">
          <p className="kicker">{copy.edition}</p>
          <button type="button" className="brand-btn" onClick={onOpenBag}>
            {t("bag")}
            {bagCount > 0 && <span className="bag-count">{bagCount}</span>}
          </button>
        </div>
        <p className="kicker detail-index">
          <span className="latin">{product.index}</span>{" "}
          <span className="kicker-dim">/ {catalog.length.toString().padStart(2, "0")}</span>
          <span className="kicker-dim"> · {copy.category}</span>
        </p>
        <div className="detail-class-pills">
          <span>{product.department === "men" ? t("deptMenBadge") : t("deptWomenBadge")}</span>
          <span>{product.season === "summer" ? t("seasonSummerBadge") : t("seasonWinterBadge")}</span>
          <span>{copy.category}</span>
        </div>
        <h2 className="detail-name" tabIndex={-1} ref={headingRef}>
          {copy.name}
        </h2>
        <Price value={product.price} size="lg" />
        <p className="egp-note">{t("egpNote")}</p>
        <p className="detail-blurb">{copy.blurb}</p>
        <div className="hairline" />
        <p className="kicker">{t("cloth")}</p>
        <p className="prose">{copy.fabric}</p>
        <ul className="detail-list">
          {copy.details.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="care">{copy.care}</p>
        <div className="color-block">
          <div className="option-heading">
            <p className="kicker">{t("color")}</p>
            <span className="selected-color-name">
              <i style={{ background: selectedColor.hex }} />
              {colorName}
            </span>
          </div>
          <div className="color-row" role="radiogroup" aria-label={t("colorOptions")}>
            {product.colors.map((option) => {
              const optionName = lang === "ar" ? option.nameAr : option.name;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={color === option.id}
                  aria-label={optionName}
                  title={optionName}
                  className={`color-btn${color === option.id ? " on" : ""}`}
                  onClick={() => setColor(option.id)}
                >
                  <i style={{ background: option.hex }} />
                </button>
              );
            })}
          </div>
          <p className="color-note">{t("colorNote")}</p>
        </div>
        <div className={`size-block${needSize ? " need" : ""}`}>
          <div className="option-heading">
            <p className="kicker">{t("size")}</p>
            <button
              type="button"
              className="rec-inline-btn"
              onClick={() => {
                setSize(recommended);
                setNeedSize(false);
              }}
            >
              {tf("recommendedTag", { size: recommended })}
            </button>
          </div>
          <div className="size-row" role="group" aria-label={t("sizesLabel")}>
            {product.sizes.map((s) => {
              const sQty = getSizeQty(product, s);
              const soldOut = sQty <= 0;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={soldOut}
                  className={`size-btn${size === s ? " on" : ""}${s === recommended ? " is-rec" : ""}${soldOut ? " sold-out" : ""}`}
                  aria-pressed={size === s}
                  onClick={() => {
                    if (soldOut) return;
                    setSize(s);
                    setNeedSize(false);
                  }}
                >
                  <span>{s}</span>
                  <small className="size-qty-sub latin">{soldOut ? "0" : sQty}</small>
                </button>
              );
            })}
          </div>
          <div className="stock-status-row">
            <p className={`fit-note${needSize ? " warn" : ""}`}>
              {needSize ? t("chooseSize") : copy.fit}
            </p>
            <span
              className={`stock-pill${activeSizeQty <= 0 ? " out" : activeSizeQty <= 3 ? " low" : ""}`}
            >
              {activeSizeQty <= 0
                ? t("outOfStockBadge")
                : activeSizeQty <= 3
                  ? tf("lowStockBadge", { n: activeSizeQty })
                  : tf("inStockBadge", { n: activeSizeQty })}
            </span>
          </div>
          <button
            type="button"
            className={`try3d-launch-btn${viewMode === "avatar3d" ? " active" : ""}`}
            onClick={() => (viewMode === "avatar3d" ? setViewMode("photo") : openAvatar3D())}
          >
            <Cube3DIcon />
            <span>{viewMode === "avatar3d" ? t("exit3d") : t("tryOn3d")}</span>
          </button>
        </div>
        {held > 0 && (
          <p className="held">
            {tf("heldLine", { n: held, size: size ?? "", color: colorName })}
          </p>
        )}
        <p className="settle">{t("settle")}</p>
        <ul className="pay-marks" aria-label={t("payMethod")}>
          {settings.enabledPayments.cod && <li>{t("payCod")}</li>}
          {settings.enabledPayments.instapay && <li>{t("payInsta")}</li>}
          {settings.enabledPayments.vodafone && <li>{t("payVoda")}</li>}
          {settings.enabledPayments.card && <li>{t("payCard")}</li>}
          {settings.enabledPayments.fawry && <li>{t("payFawry")}</li>}
        </ul>
        <div className="action-dock">
          <div className="buy-row">
            <button type="button" className="gold-btn" onClick={add} disabled={totalStock <= 0}>
              <span>{totalStock <= 0 ? t("outOfStockBadge") : added ? t("inTheBag") : t("addToBag")}</span>
            </button>
            <button type="button" className="gold-btn solid" onClick={buy} disabled={totalStock <= 0}>
              <span>{totalStock <= 0 ? t("outOfStockBadge") : t("buyNow")}</span>
            </button>
          </div>
          <button type="button" className="text-btn" onClick={onClose}>
            {t("backToRail")}
          </button>
        </div>
        <p className="sku">{product.sku}</p>
        <p className="sr-only" aria-live="polite">
          {added && size ? tf("addedLive", { name: copy.name, size, color: colorName }) : ""}
        </p>
      </div>
    </div>
  );
}

function Cube3DIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
      <path
        d="M8 1.6 13.6 4.8v6.4L8 14.4 2.4 11.2V4.8L8 1.6Zm0 0v6.4m5.6-3.2L8 8 2.4 4.8M8 8v6.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden>
      {dir === "left" ? (
        <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      ) : (
        <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      )}
    </svg>
  );
}
