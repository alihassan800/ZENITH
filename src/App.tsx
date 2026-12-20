import { useEffect, useMemo, useRef, useState } from "react";
import { Hero } from "./components/Hero";
import { Rail, type DeptFilter, type RackGroup, type SeasonFilter } from "./components/Rail";
import { Detail } from "./components/Detail";
import { Bag } from "./components/Bag";
import { GoldDefs } from "./components/visuals";
import { bagCount, bagTotal, getSizeQty, lineId, type BagLine } from "./data";
import { useI18n } from "./i18n";
import { useStore } from "./store";
import { Admin } from "./components/Admin";
import { Contact, FloatingWhatsApp } from "./components/Contact";

function loadBag(): BagLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem("zenith-bag") || "[]") as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.reduce<BagLine[]>((valid, value) => {
      if (!value || typeof value !== "object") return valid;
      const item = value as Partial<BagLine>;
      if (typeof item.productId !== "string" || typeof item.size !== "string" || typeof item.qty !== "number") {
        return valid;
      }
      const color = typeof item.color === "string" ? item.color : "noir";
      valid.push({
        id: lineId(item.productId, item.size, color),
        productId: item.productId,
        size: item.size,
        color,
        qty: Math.max(1, Math.min(5, item.qty)),
      });
      return valid;
    }, []);
  } catch {
    return [];
  }
}

export default function App() {
  const { t, tf, lang, toggleLang } = useI18n();
  const { products: catalog, findProduct, contact, settings, pendingOrdersCount } = useStore();
  const [route, setRoute] = useState(() => window.location.hash);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);
  const [onRail, setOnRail] = useState(false);
  const [onContact, setOnContact] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [lines, setLines] = useState<BagLine[]>(loadBag);
  const [bagOpen, setBagOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [deptFilter, setDeptFilter] = useState<DeptFilter>("all");
  const [seasonFilter, setSeasonFilter] = useState<SeasonFilter>("all");

  const filteredProducts = useMemo(
    () =>
      catalog.filter(
        (item) =>
          (deptFilter === "all" || item.department === deptFilter) &&
          (seasonFilter === "all" || item.season === seasonFilter),
      ),
    [catalog, deptFilter, seasonFilter],
  );

  /** Three separate racks — one per garment type — stacked vertically. */
  const rackGroups = useMemo<RackGroup[]>(
    () =>
      (["tee", "hoodie", "jacket"] as const)
        .map((type) => ({ type, items: filteredProducts.filter((item) => item.type === type) }))
        .filter((group) => group.items.length > 0),
    [filteredProducts],
  );

  /** Flat catalog order matching the racks (tees, hoodies, then jackets) for prev/next navigation. */
  const railList = useMemo(() => rackGroups.flatMap((group) => group.items), [rackGroups]);

  const product = detailId ? findProduct(detailId) : undefined;
  const count = bagCount(lines);
  const totalValue = bagTotal(lines, catalog);
  void totalValue;

  useEffect(() => {
    try {
      localStorage.setItem("zenith-bag", JSON.stringify(lines));
    } catch {
      /* ignore quota */
    }
  }, [lines]);

  useEffect(() => {
    const urls = new Set<string>();
    catalog.forEach((item) => {
      if (item.front.startsWith("data:") || item.back.startsWith("data:")) return;
      urls.add(item.front);
      urls.add(item.back);
    });
    urls.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, [catalog]);

  useEffect(() => {
    const onHash = () => setRoute(window.location.hash);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onScroll = () => {
      const heroHeight = el.clientHeight;
      const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
      const railEl = document.getElementById("rail");
      const contactEl = document.getElementById("contact");
      const marker = el.scrollTop + el.clientHeight * 0.5;
      const railTop = railEl ? railEl.offsetTop - el.offsetTop : 0;
      const contactTop = contactEl ? contactEl.offsetTop - el.offsetTop : Number.POSITIVE_INFINITY;
      setProgress(Math.min(1, Math.max(0, el.scrollTop / maxScroll)));
      setOnRail(marker > railTop + heroHeight * 0.2 && marker < contactTop);
      setOnContact(marker >= contactTop);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const title = product
      ? `${product.name} — ZÉNITH`
      : onRail
        ? lang === "ar"
          ? "ZÉNITH — الشماعة"
          : "ZÉNITH — The Rail"
        : "ZÉNITH";
    document.title = title;
  }, [product, onRail, lang]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") {
        if (bagOpen) {
          setBagOpen(false);
          setCheckout(false);
        } else if (detailId) closeDetail();
        return;
      }
      if (bagOpen || detailId) return;
      if (!onRail) return;
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      if (railList.length === 0) return;
      const forward = lang === "ar" ? e.key === "ArrowLeft" : e.key === "ArrowRight";
      const current = railList.findIndex((p) => p.id === activeId);
      if (current === -1) {
        setActiveId(forward ? railList[0].id : railList[railList.length - 1].id);
        return;
      }
      const dir = forward ? 1 : -1;
      setActiveId(railList[(current + dir + railList.length) % railList.length].id);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bagOpen, detailId, onRail, activeId, lang, railList]);

  function stepIn() {
    document.getElementById("rail")?.scrollIntoView({ behavior: "smooth" });
  }

  function goHero() {
    document.getElementById("hero")?.scrollIntoView({ behavior: "smooth" });
  }

  function goContact() {
    document.getElementById("contact")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openDetail(id: string) {
    setActiveId(id);
    setDetailId(id);
    setClosing(false);
    closingRef.current = false;
  }

  function closeDetail() {
    if (!detailId || closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    window.setTimeout(() => {
      setDetailId(null);
      setClosing(false);
      closingRef.current = false;
    }, 320);
  }

  function addLine(productId: string, size: string, color: string) {
    const prod = findProduct(productId);
    const maxAvail = prod ? Math.min(10, getSizeQty(prod, size)) : 5;
    if (maxAvail <= 0) return;
    const id = lineId(productId, size, color);
    setLines((prev) => {
      const found = prev.find((line) => line.id === id);
      if (found) {
        return prev.map((line) =>
          line.id === id ? { ...line, qty: Math.min(maxAvail, line.qty + 1) } : line,
        );
      }
      return [...prev, { id, productId, size, color, qty: 1 }];
    });
  }

  function changeQty(id: string, qty: number) {
    setLines((prev) =>
      qty <= 0
        ? prev.filter((line) => line.id !== id)
        : prev.map((line) => {
            if (line.id !== id) return line;
            const prod = findProduct(line.productId);
            const maxAvail = prod ? Math.min(10, Math.max(1, getSizeQty(prod, line.size))) : 5;
            return { ...line, qty: Math.min(maxAvail, qty) };
          }),
    );
  }

  function openBag(asCheckout = false) {
    setCheckout(asCheckout);
    setBagOpen(true);
  }

  function backToRail() {
    setBagOpen(false);
    setCheckout(false);
    if (detailId) closeDetail();
    stepIn();
  }

  const locked = Boolean(detailId) || bagOpen;

  if (route === "#admin") {
    return (
      <div className="app">
        <GoldDefs />
        <Admin
          onExit={() => {
            window.location.hash = "";
          }}
        />
        <div className="grain" aria-hidden />
      </div>
    );
  }

  return (
    <div className="app">
      <GoldDefs />
      <div className="scroll-progress" style={{ transform: `scaleX(${progress})` }} aria-hidden />
      <header className={`topbar${detailId ? " is-dim" : ""}`}>
        <div className="top-left">
          {onRail ? (
            <button type="button" className="brand-btn" onClick={goHero}>
              ZÉNITH
            </button>
          ) : (
            <span className="kicker">
              {lang === "ar" ? settings.dropTitleAr || t("drop") : settings.dropTitleEn || t("drop")}
            </span>
          )}
        </div>
        <div className="top-center">
          <span className="kicker">{onRail ? t("theRail") : t("cairo")}</span>
        </div>
        <div className="top-right">
          <button type="button" className="lang-toggle" onClick={toggleLang}>
            <span className="lang-long">{lang === "en" ? t("switchToArabic") : t("switchToEnglish")}</span>
            <span className="lang-short">{lang === "en" ? "ع" : "EN"}</span>
          </button>
          <button
            type="button"
            className="brand-btn"
            onClick={() => openBag(false)}
            aria-label={tf("bagLabel", { n: count })}
          >
            {t("bag")}
            {count > 0 && (
              <span className="bag-count" key={count}>
                {count}
              </span>
            )}
          </button>
          <button
            type="button"
            className="console-link"
            onClick={() => {
              window.location.hash = "admin";
            }}
            aria-label={t("adminConsole")}
            title={t("adminConsole")}
          >
            <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden>
              <path
                d="M6.2 1.8h3.6l.5 2 1.7 1 1.9-.9 1.8 3.1-1.6 1.3v1.4l1.6 1.3-1.8 3.1-1.9-.9-1.7 1-.5 2H6.2l-.5-2-1.7-1-1.9.9L.3 11l1.6-1.3V8.3L.3 7l1.8-3.1 1.9.9 1.7-1 .5-2Z"
                transform="scale(0.82) translate(1.6 1.6)"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.1"
              />
              <circle cx="8" cy="8" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.1" />
            </svg>
            {pendingOrdersCount > 0 && (
              <span className="console-badge latin" aria-hidden>
                {pendingOrdersCount}
              </span>
            )}
          </button>
        </div>
      </header>

      <div className={`scroller${locked ? " locked" : ""}`} ref={scrollerRef}>
        <Hero onStepIn={stepIn} />
        <Rail
          racks={rackGroups}
          deptFilter={deptFilter}
          setDeptFilter={setDeptFilter}
          seasonFilter={seasonFilter}
          setSeasonFilter={setSeasonFilter}
          onResetFilters={() => {
            setDeptFilter("all");
            setSeasonFilter("all");
          }}
          activeId={activeId}
          setActiveId={setActiveId}
          onOpen={openDetail}
          locked={locked}
          dockVisible={onRail && !locked}
        />
        <Contact contact={contact} pieces={catalog} />
      </div>

      {product && (
        <Detail
          product={product}
          list={railList}
          closing={closing}
          bagCount={count}
          bagQty={(productId, size, color) =>
            lines.find(
              (line) =>
                line.productId === productId && line.size === size && line.color === color,
            )?.qty ?? 0
          }
          onChange={openDetail}
          onClose={closeDetail}
          onAdd={addLine}
          onBuy={(productId, size, color) => {
            addLine(productId, size, color);
            openBag(true);
          }}
          onOpenBag={() => openBag(false)}
        />
      )}

      <Bag
        open={bagOpen}
        lines={lines}
        checkout={checkout}
        onClose={() => {
          setBagOpen(false);
          setCheckout(false);
        }}
        onChangeQty={changeQty}
        onRemove={(id) => changeQty(id, 0)}
        onClear={() => setLines([])}
        onWantCheckout={() => setCheckout(true)}
        onBackToRail={backToRail}
      />

      <FloatingWhatsApp contact={contact} />

      <nav className={`snaps${detailId ? " is-dim" : ""}`} aria-label="Sections">
        <button
          type="button"
          className={!onRail ? "on" : ""}
          aria-label={t("entrance")}
          onClick={goHero}
        />
        <button type="button" className={onRail ? "on" : ""} aria-label={t("railSection")} onClick={stepIn} />
        <button type="button" className={onContact ? "on" : ""} aria-label={t("contactTab")} onClick={goContact} />
      </nav>
      <div className="grain" aria-hidden />
    </div>
  );
}
