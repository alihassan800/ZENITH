import { useEffect, useMemo, useRef, useState } from "react";
import type { Product } from "../data";
import { useI18n } from "../i18n";
import { useStore } from "../store";
import { Hanger, Silhouette } from "./visuals";

const ENTRANCE_VIDEO = "https://videos.pexels.com/video-files/8306450/8306450-uhd_4096_2160_25fps.mp4";
const ENTRANCE_POSTER =
  "https://images.pexels.com/videos/8306450/pexels-photo-8306450.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200";

function HeroVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      video.pause();
      return;
    }
    sectionRef.current = document.getElementById("hero");
    const io = new IntersectionObserver(
      ([entry]) => {
        const el = videoRef.current;
        if (!el) return;
        if (entry?.isIntersecting) {
          el.play().catch(() => setFailed(true));
        } else {
          el.pause();
        }
      },
      { threshold: 0.05 },
    );
    if (sectionRef.current) io.observe(sectionRef.current);
    return () => io.disconnect();
  }, [failed]);

  if (failed) return null;

  return (
    <div className="hero-video-wrap" aria-hidden>
      <video
        ref={videoRef}
        className="hero-video"
        src={ENTRANCE_VIDEO}
        poster={ENTRANCE_POSTER}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        disablePictureInPicture
        onError={() => setFailed(true)}
      />
      <span className="hero-video-sheen" />
    </div>
  );
}

function Portal({ onStepIn }: { onStepIn: () => void }) {
  const { t } = useI18n();
  const { products } = useStore();
  const portalItems = useMemo<Product[]>(() => {
    const flagship = ["aureum", "noir", "eclat", "obsidian", "veil"]
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));
    return flagship.length > 0 ? flagship.slice(0, 5) : products.slice(0, 5);
  }, [products]);
  return (
    <button type="button" className="portal" onClick={onStepIn} aria-label={t("portalLabel")}>
      <div className="portal-top">
        <span>{t("theRail")}</span>
        <span className="latin">{t("pieces")}</span>
      </div>
      <div className="portal-stage">
        <div className="portal-bar" aria-hidden>
          <span className="wire left" />
          <span className="wire right" />
        </div>
        <div className="mini-row">
          {portalItems.map((product, i) => (
            <div
              key={product.id}
              className="mini-slot"
              style={{ animationDelay: `${-i * 0.7}s`, animationDuration: `${5.2 + i * 0.35}s` }}
            >
              <Hanger mini />
              <div
                className="mini-piece"
                style={{ height: `calc(var(--mini-h) * ${product.height})` }}
              >
                <Silhouette kind={product.kind} tint={product.defaultColor} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <span className="portal-sheen" aria-hidden />
    </button>
  );
}

export function Hero({ onStepIn }: { onStepIn: () => void }) {
  const { t, lang } = useI18n();
  return (
    <section className="hero" id="hero">
      <HeroVideo />
      <p className="vtext">{lang === "ar" ? "تأسس ٢٠٢٤ — القاهرة" : "EST. MMXXIV — CAIRO"}</p>
      <div className="marks" aria-hidden>
        <span className="tl" />
        <span className="tr" />
        <span className="bl" />
        <span className="br" />
      </div>
      <div className="hero-content">
        <p className="eyebrow rise d1">
          <span className="rule" />
          <span>{t("atelier")}</span>
          {lang === "en" && <span className="ar eyebrow-ar">القاهرة</span>}
          <span className="rule" />
        </p>
        <h1 className="wordmark-wrap rise d2">
          <span className="wordmark-glow" aria-hidden>
            ZÉNITH
          </span>
          <span className="wordmark">ZÉNITH</span>
        </h1>
        <p className="tagline rise d3">{t("tagline")}</p>
        <div className="rise d4 portal-wrap">
          <Portal onStepIn={onStepIn} />
        </div>
        <button type="button" className="gold-btn lg rise d5" onClick={onStepIn}>
          <span>{t("stepIn")}</span>
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden>
            <path d="M6 1.5v8M2.5 6.5 6 10l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
          </svg>
        </button>
      </div>
      <button type="button" className="scroll-cue" onClick={onStepIn}>
        <span>{t("scroll")}</span>
        <i />
      </button>
    </section>
  );
}
