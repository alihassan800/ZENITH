import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type WheelEvent,
} from "react";
import {
  formatNumber,
  type Department,
  type GarmentType,
  type Product,
  type Season,
} from "../data";
import { piece, useI18n, type Key } from "../i18n";
import { Hanger, Price, Silhouette } from "./visuals";

export type DeptFilter = "all" | Department;
export type SeasonFilter = "all" | Season;

export type RackGroup = {
  type: GarmentType;
  items: Product[];
};

type RailProps = {
  racks: RackGroup[];
  deptFilter: DeptFilter;
  setDeptFilter: (value: DeptFilter) => void;
  seasonFilter: SeasonFilter;
  setSeasonFilter: (value: SeasonFilter) => void;
  onResetFilters: () => void;
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  onOpen: (id: string) => void;
  locked: boolean;
  dockVisible: boolean;
};

const TYPE_KEYS: Record<GarmentType, Key> = {
  tee: "filterTee",
  hoodie: "filterHoodie",
  jacket: "filterJacket",
};

function useCoarse() {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const sync = () => setCoarse(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return coarse;
}

export function Rail({
  racks,
  deptFilter,
  setDeptFilter,
  seasonFilter,
  setSeasonFilter,
  onResetFilters,
  activeId,
  setActiveId,
  onOpen,
  locked,
  dockVisible,
}: RailProps) {
  const coarse = useCoarse();
  const { t, tf, lang } = useI18n();
  const [shown, setShown] = useState(false);
  const totalCount = racks.reduce((sum, group) => sum + group.items.length, 0);
  const hasFilters = deptFilter !== "all" || seasonFilter !== "all";

  const active = racks.flatMap((group) => group.items).find((p) => p.id === activeId) ?? null;
  const activeCopy = active ? piece(active, lang) : null;

  useEffect(() => {
    const el = document.getElementById("rail");
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setShown(true);
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    const fallback = window.setTimeout(() => setShown(true), 700);
    return () => {
      io.disconnect();
      window.clearTimeout(fallback);
    };
  }, []);

  // Clear invalid activeId when filters change
  useEffect(() => {
    if (activeId && !racks.some((group) => group.items.some((p) => p.id === activeId))) {
      setActiveId(null);
    }
  }, [racks, activeId, setActiveId]);

  // Keep the active piece visible (horizontal rack scroll + vertical rack row visibility)
  useEffect(() => {
    if (!activeId) return;
    const el = document.getElementById(`slot-${activeId}`);
    if (!el) return;

    const scroller = el.closest(".rack-scroll") as HTMLElement | null;
    if (scroller) {
      const elRect = el.getBoundingClientRect();
      const scRect = scroller.getBoundingClientRect();
      const out = elRect.left < scRect.left + 8 || elRect.right > scRect.right - 8;
      if (out) {
        const left =
          elRect.left -
          scRect.left +
          scroller.scrollLeft -
          (scroller.clientWidth - el.clientWidth) / 2;
        scroller.scrollTo({ left, behavior: "smooth" });
      }
    }

    const row = el.closest(".rack-row") as HTMLElement | null;
    if (row) {
      const rowRect = row.getBoundingClientRect();
      const topBound = 64;
      const bottomBound = window.innerHeight - 210;
      if (rowRect.top < topBound || rowRect.bottom > bottomBound) {
        row.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
      }
    }
  }, [activeId]);

  function leaveSection(e: PointerEvent<HTMLElement>) {
    if (e.pointerType === "touch" || locked) return;
    setActiveId(null);
  }

  function handlePieceClick(id: string) {
    if (coarse && activeId !== id) {
      setActiveId(id);
      return;
    }
    onOpen(id);
  }

  const countText =
    totalCount === 1 ? t("railCountSingle") : tf("railCountMulti", { n: totalCount });

  return (
    <section
      className={`rail rail-multi${shown ? " in" : ""}`}
      id="rail"
      onPointerLeave={leaveSection}
    >
      {/* Stacked classification rows (department + season) */}
      <div className="rail-filters" aria-label={t("theRail")}>
        <div className="filter-groups">
          <div className="filter-group" role="group" aria-label={t("filterDeptLabel")}>
            <span className="filter-label">{t("filterDeptLabel")}</span>
            <div className="filter-pills">
              {(
                [
                  ["all", "filterAll"],
                  ["men", "filterMen"],
                  ["women", "filterWomen"],
                ] as const
              ).map(([val, key]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={deptFilter === val}
                  className={`filter-pill${deptFilter === val ? " on" : ""}`}
                  onClick={() => setDeptFilter(val)}
                >
                  {t(key)}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group" role="group" aria-label={t("filterSeasonLabel")}>
            <span className="filter-label">{t("filterSeasonLabel")}</span>
            <div className="filter-pills">
              {(
                [
                  ["all", "filterAll"],
                  ["summer", "filterSummer"],
                  ["winter", "filterWinter"],
                ] as const
              ).map(([val, key]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={seasonFilter === val}
                  className={`filter-pill${seasonFilter === val ? " on" : ""}`}
                  onClick={() => setSeasonFilter(val)}
                >
                  {t(key)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="filter-meta">
          <span className="filter-count">{countText}</span>
          {hasFilters && (
            <button type="button" className="filter-reset" onClick={onResetFilters}>
              {t("resetFilters")}
            </button>
          )}
        </div>
      </div>

      <p className="rail-hint rail-hint-top">{coarse ? t("tapHint") : t("hoverHint")}</p>

      {racks.length === 0 ? (
        <div className="rail-empty-box">
          <div className="rail-bar empty-bar" aria-hidden>
            <span className="wire left" />
            <span className="wire right" />
            <span className="cap left" />
            <span className="cap right" />
          </div>
          <p className="rail-empty-msg">{t("noFilterMatches")}</p>
          <button type="button" className="gold-btn" onClick={onResetFilters}>
            <span>{t("resetFilters")}</span>
          </button>
        </div>
      ) : (
        <div className="rail-racks">
          {racks.map((group, index) => (
            <RackRow
              key={group.type}
              group={group}
              order={index + 1}
              activeId={activeId}
              setActiveId={setActiveId}
              onOpen={handlePieceClick}
              coarse={coarse}
            />
          ))}
        </div>
      )}

      {/* Fixed bottom product dock — visible while browsing the rails */}
      <div
        className={`dock dock-fixed${active ? " has-piece" : ""}${dockVisible ? " is-visible" : ""}`}
        aria-hidden={!dockVisible}
      >
        {active ? (
          <div className="dock-body" key={active.id}>
            <div className="dock-copy">
              <p className="kicker">
                <span className="latin">{active.index}</span>{" "}
                <span className="kicker-dim">/ {activeCopy?.category}</span>
                <span className="kicker-dim">
                  {" "}
                  · {active.department === "men" ? t("deptMenBadge") : t("deptWomenBadge")}
                </span>
                <span className="kicker-dim">
                  {" "}
                  · {active.season === "summer" ? t("seasonSummerBadge") : t("seasonWinterBadge")}
                </span>
              </p>
              <h2 className="dock-name">{activeCopy?.name}</h2>
              <p className="dock-blurb">{activeCopy?.blurb}</p>
            </div>
            <div className="dock-actions">
              <Price value={active.price} size="lg" />
              <button type="button" className="gold-btn" onClick={() => onOpen(active.id)}>
                <span>{t("takeDown")}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="dock-empty">
            <p>{coarse ? t("touchPiece") : t("passRail")}</p>
            <span className="latin">ZÉNITH · {t("cairo")} · 2026</span>
          </div>
        )}
        <p className="sr-only" aria-live="polite">
          {active
            ? `${activeCopy?.name}. ${activeCopy?.blurb} ${formatNumber(active.price)} ${t("egpNote")}.`
            : ""}
        </p>
      </div>
    </section>
  );
}

function RackRow({
  group,
  order,
  activeId,
  setActiveId,
  onOpen,
  coarse,
}: {
  group: RackGroup;
  order: number;
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  onOpen: (id: string) => void;
  coarse: boolean;
}) {
  const { t, tf, lang } = useI18n();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollStart, setCanScrollStart] = useState(false);
  const [canScrollEnd, setCanScrollEnd] = useState(false);
  const hasActive = group.items.some((p) => p.id === activeId);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const check = () => {
      const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
      if (maxScroll <= 8) {
        setCanScrollStart(false);
        setCanScrollEnd(false);
        return;
      }
      const pos = Math.abs(scroller.scrollLeft);
      setCanScrollStart(pos > 10);
      setCanScrollEnd(pos < maxScroll - 10);
    };
    check();
    scroller.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", check);
      ro.disconnect();
    };
  }, [group.items]);

  function nudge(direction: "prev" | "next") {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const step = Math.max(240, scroller.clientWidth * 0.55);
    const sign = lang === "ar" ? (direction === "next" ? -1 : 1) : direction === "next" ? 1 : -1;
    scroller.scrollBy({ left: sign * step, behavior: "smooth" });
  }

  function onWheel(e: WheelEvent<HTMLDivElement>) {
    const scroller = scrollRef.current;
    if (!scroller) return;
    if (scroller.scrollWidth <= scroller.clientWidth + 4) return;
    if (e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      scroller.scrollLeft += e.deltaY;
    }
  }

  return (
    <article className={`rack-row rack-row-${group.type}`} id={`rack-${group.type}`}>
      <header className="rack-row-head">
        <span className="rack-no latin">{String(order).padStart(2, "0")}</span>
        <h3 className="rack-title">{t(TYPE_KEYS[group.type])}</h3>
        <span className="rack-rule" aria-hidden />
        <span className="rack-count">{tf("rackPieces", { n: group.items.length })}</span>
      </header>

      <div className="rack-frame">
        {canScrollStart && (
          <button
            type="button"
            className="rack-arrow prev"
            onClick={() => nudge("prev")}
            aria-label={lang === "ar" ? t("scrollRightLabel") : t("scrollLeftLabel")}
          >
            <RackChevron dir={lang === "ar" ? "right" : "left"} />
          </button>
        )}

        <div className="rack-scroll" ref={scrollRef} onWheel={onWheel}>
          <div className={`slots${hasActive ? " has-active" : ""}`}>
            <div className="rail-bar" aria-hidden>
              <span className="wire left" />
              <span className="wire right" />
              <span className="cap left" />
              <span className="cap right" />
            </div>
            {group.items.map((product, i) => (
              <Piece
                key={product.id}
                product={product}
                index={i}
                active={activeId === product.id}
                onEnter={(pointerType) => {
                  if (pointerType === "touch") return;
                  setActiveId(product.id);
                }}
                onFocus={() => setActiveId(product.id)}
                onClick={() => {
                  if (coarse && activeId !== product.id) {
                    setActiveId(product.id);
                    return;
                  }
                  onOpen(product.id);
                }}
              />
            ))}
          </div>
        </div>

        {canScrollEnd && (
          <button
            type="button"
            className="rack-arrow next"
            onClick={() => nudge("next")}
            aria-label={lang === "ar" ? t("scrollLeftLabel") : t("scrollRightLabel")}
          >
            <RackChevron dir={lang === "ar" ? "left" : "right"} />
          </button>
        )}
      </div>
    </article>
  );
}

function Piece({
  product,
  index,
  active,
  onEnter,
  onFocus,
  onClick,
}: {
  product: Product;
  index: number;
  active: boolean;
  onEnter: (pointerType: string) => void;
  onFocus: () => void;
  onClick: () => void;
}) {
  const { t, lang } = useI18n();
  const copy = piece(product, lang);
  const dept = product.department === "men" ? t("deptMenBadge") : t("deptWomenBadge");
  const season = product.season === "summer" ? t("seasonSummerBadge") : t("seasonWinterBadge");
  const imgFilter = product.defaultColor === "noir" ? "none" : `url(#cloth-${product.defaultColor})`;

  return (
    <div className={`slot${active ? " is-active" : ""}`} id={`slot-${product.id}`}>
      <button
        type="button"
        className="piece-btn"
        onPointerEnter={(e) => onEnter(e.pointerType)}
        onFocus={onFocus}
        onClick={onClick}
        aria-label={`${copy.name}, ${dept}, ${season}, ${formatNumber(product.price)} ${t("egpNote")}. ${t("takeDown")}`}
      >
        <div
          className="sway"
          style={{
            animationDelay: `${-index * 0.85}s`,
            animationDuration: `${5.4 + (index % 3) * 0.45}s`,
          }}
        >
          <Hanger />
          <div className="piece-stage" style={{ "--rel": product.height } as CSSProperties}>
            <div className="side-layer">
              <Silhouette kind={product.kind} tint={product.defaultColor} />
            </div>
            <div className="front-layer">
              <img src={product.front} alt="" draggable={false} style={{ filter: imgFilter }} />
            </div>
          </div>
        </div>
        <span className="idx">{product.index}</span>
        <span className="slot-tags">
          {dept} · {season}
        </span>
      </button>
    </div>
  );
}

function RackChevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
      {dir === "left" ? (
        <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.25" />
      ) : (
        <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.25" />
      )}
    </svg>
  );
}
