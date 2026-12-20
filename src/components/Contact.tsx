import { useEffect, useMemo, useRef, useState } from "react";
import {
  FaFacebookF,
  FaInstagram,
  FaPinterestP,
  FaTiktok,
  FaWhatsapp,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";
import { MdOutlineMailOutline, MdOutlinePlace, MdOutlineSchedule, MdOutlineSupportAgent } from "react-icons/md";
import { RiArrowUpLongLine, RiPhoneLine } from "react-icons/ri";
import type { Product } from "../data";
import { mailtoLink, telLink, whatsappLink, type ContactInfo } from "../contact";
import { useI18n } from "../i18n";

type ContactProps = {
  contact: ContactInfo;
  pieces: Product[];
};

export function Contact({ contact, pieces }: ContactProps) {
  const { t, tf, lang } = useI18n();
  const [message, setMessage] = useState(() =>
    lang === "ar" ? "مساء الخير، عايز أسأل عن" : "Salam, I would like to ask about ",
  );
  const [revealed, setRevealed] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setRevealed(true);
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const socials = useMemo(
    () =>
      [
        { label: "Instagram", href: contact.instagram, Icon: FaInstagram, tone: "#c6a15b" },
        { label: "TikTok", href: contact.tiktok, Icon: FaTiktok, tone: "#e8d5a3" },
        { label: "Facebook", href: contact.facebook, Icon: FaFacebookF, tone: "#c6a15b" },
        { label: "X", href: contact.x, Icon: FaXTwitter, tone: "#e8d5a3" },
        { label: "Pinterest", href: contact.pinterest, Icon: FaPinterestP, tone: "#c6a15b" },
        { label: "YouTube", href: contact.youtube, Icon: FaYoutube, tone: "#e8d5a3" },
      ].filter((item) => Boolean(item.href)),
    [contact],
  );

  const quickNotes = useMemo(() => {
    const featured = pieces.find((p) => p.type === "jacket") ?? pieces[0];
    const items: { label: string; text: string }[] = [];
    if (featured) {
      const copyName = lang === "ar" ? featured.nameAr || featured.name : featured.name;
      items.push({
        label: tf("quickAsk", { name: copyName }),
        text: lang === "ar" ? `مساء الخير، عايز أسأل عن ${copyName}.` : `Salam, I would like to ask about the ${copyName}.`,
      });
    }
    items.push({
      label: t("quickSize"),
      text:
        lang === "ar"
          ? "مساء الخير، محتاج مساعدة في اختيار المقاس. طولي ووزني:"
          : "Salam, I need help choosing a size. My height and weight:",
    });
    items.push({
      label: t("quickOrder"),
      text: lang === "ar" ? "مساء الخير، عملت طلب عندكم وعايز أتابع حالة الشحن." : "Salam, I placed an order and would like to follow up on delivery.",
    });
    items.push({
      label: t("quickFit"),
      text: lang === "ar" ? "مساء الخير، عايز أحجز قياس خاص في الأتيليه." : "Salam, I would like to book a private fitting at the atelier.",
    });
    return items;
  }, [pieces, lang, t, tf]);

  const waHref = whatsappLink(contact.waNumber, message);

  return (
    <section className={`contact${revealed ? " in" : ""}`} id="contact" ref={sectionRef}>
      <div className="contact-top-rule" aria-hidden>
        <span className="latin">{contact.handle}</span>
        <i />
        <span>{t("socialLabel")}</span>
      </div>

      <div className="contact-grid">
        {/* Statement column */}
        <div className="contact-aside">
          <p className="kicker">{t("contactKicker")}</p>
          <h2 className="contact-title">{t("contactTitle")}</h2>
          <p className="contact-lead">{t("contactLead")}</p>

          <div className="contact-facts">
            <p className="fact">
              <MdOutlineSchedule className="fact-icon" aria-hidden />
              <span className="fact-label">{t("hoursLabel")}</span>
              <span className="fact-value">{contact.hours}</span>
            </p>
            <p className="fact">
              <MdOutlineSupportAgent className="fact-icon" aria-hidden />
              <span className="fact-label">{t("replyLabel")}</span>
              <span className="fact-value">{contact.replyNote}</span>
            </p>
            <p className="fact">
              <MdOutlinePlace className="fact-icon" aria-hidden />
              <span className="fact-label">{t("channelMap")}</span>
              <a className="fact-value fact-link" href={contact.addressUrl} target="_blank" rel="noreferrer noopener">
                {contact.address}
              </a>
            </p>
          </div>

          <a className="contact-big-number latin" href={telLink(contact.phone)}>
            {contact.phone}
            <RiPhoneLine aria-hidden />
          </a>
        </div>

        {/* Channels + composer */}
        <div className="contact-main">
          <div className="channel-list">
            <a className="channel channel-primary" href={whatsappLink(contact.waNumber, message)} target="_blank" rel="noreferrer noopener">
              <span className="channel-icon">
                <FaWhatsapp aria-hidden />
              </span>
              <span className="channel-copy">
                <strong>{t("channelWhats")}</strong>
                <small>{t("channelWhatsNote")}</small>
                <span className="latin channel-handle">{contact.waDisplay}</span>
              </span>
              <span className="channel-cta">
                {t("openChat")}
                <RiArrowUpLongLine aria-hidden />
              </span>
            </a>

            <a className="channel" href={telLink(contact.phone)}>
              <span className="channel-icon">
                <RiPhoneLine aria-hidden />
              </span>
              <span className="channel-copy">
                <strong>{t("channelCall")}</strong>
                <small>{t("channelCallNote")}</small>
                <span className="latin channel-handle">{contact.phone}</span>
              </span>
              <span className="channel-cta">
                {t("callNow")}
                <RiArrowUpLongLine aria-hidden />
              </span>
            </a>

            <a className="channel" href={mailtoLink(contact.email)}>
              <span className="channel-icon">
                <MdOutlineMailOutline aria-hidden />
              </span>
              <span className="channel-copy">
                <strong>{t("channelMail")}</strong>
                <small>{t("channelMailNote")}</small>
                <span className="latin channel-handle">{contact.email}</span>
              </span>
              <span className="channel-cta">
                {t("writeUs")}
                <RiArrowUpLongLine aria-hidden />
              </span>
            </a>

            <a className="channel" href={contact.addressUrl} target="_blank" rel="noreferrer noopener">
              <span className="channel-icon">
                <MdOutlinePlace aria-hidden />
              </span>
              <span className="channel-copy">
                <strong>{t("channelMap")}</strong>
                <small>{t("channelMapNote")}</small>
                <span className="channel-handle">{contact.address}</span>
              </span>
              <span className="channel-cta">
                {t("findUs")}
                <RiArrowUpLongLine aria-hidden />
              </span>
            </a>
          </div>

          {/* WhatsApp composer */}
          <div className="composer">
            <div className="composer-head">
              <p className="kicker">{t("composerTitle")}</p>
              <p className="composer-to latin">
                {t("composerTo")} · {contact.waDisplay}
              </p>
            </div>

            <textarea
              className="composer-input"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t("composerPlaceholder")}
              aria-label={t("composerTitle")}
            />

            <div className="composer-tags">
              <span className="composer-tags-label">{t("composerQuick")}</span>
              {quickNotes.map((note) => (
                <button key={note.label} type="button" className="quick-tag" onClick={() => setMessage(note.text)}>
                  {note.label}
                </button>
              ))}
            </div>

            <div className="composer-foot">
              <p className="composer-preview">
                <span>{t("composerPreview")}</span>
                {message.trim() || "—"}
              </p>
              <a className="gold-btn solid" href={waHref} target="_blank" rel="noreferrer noopener">
                <FaWhatsapp aria-hidden />
                <span>{t("composerSend")}</span>
              </a>
            </div>
          </div>

          {/* Social rail */}
          <div className="social-block">
            <div className="social-head">
              <h3>{t("followTitle")}</h3>
              <p>{t("followNote")}</p>
            </div>
            <div className="social-rail">
              {socials.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  className="social-tile"
                  href={href}
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label={label}
                  title={label}
                >
                  <Icon aria-hidden />
                  <span>{label}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

      <footer className="colophon">
        <div className="col-mark" aria-hidden>
          <span className="col-z">Z</span>
          <p>
            <span className="col-wordmark">ZÉNITH</span>
            <span className="col-tag">{t("footerTag")}</span>
          </p>
        </div>
        <p className="col-rights latin">
          © {new Date().getFullYear()} ZÉNITH · {t("rights")}
        </p>
        <button
          type="button"
          className="col-top"
          onClick={() => document.getElementById("hero")?.scrollIntoView({ behavior: "smooth" })}
        >
          {t("backToTop")}
          <RiArrowUpLongLine aria-hidden />
        </button>
      </footer>
    </section>
  );
}

/** Floating WhatsApp bubble that appears once the visitor leaves the entrance. */
export function FloatingWhatsApp({ contact, hidden = false }: { contact: ContactInfo; hidden?: boolean }) {
  const { t, lang } = useI18n();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const scroller = document.querySelector(".scroller");
      if (!(scroller instanceof HTMLElement)) return;
      setShown(scroller.scrollTop > scroller.clientHeight * 0.55);
    };
    const scroller = document.querySelector(".scroller");
    onScroll();
    scroller?.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller?.removeEventListener("scroll", onScroll);
  }, []);

  if (!contact.waNumber) return null;

  return (
    <a
      className={`wa-float${shown && !hidden ? " is-shown" : ""}`}
      href={whatsappLink(
        contact.waNumber,
        lang === "ar" ? "مساء الخير، عايز أسأل عن قطع ZÉNITH." : "Salam, I would like to ask about ZÉNITH pieces.",
      )}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={`${t("channelWhats")} ${contact.waDisplay}`}
    >
      <span className="wa-pulse" aria-hidden />
      <FaWhatsapp aria-hidden />
      <span className="wa-label">
        <strong>{t("channelWhats")}</strong>
        <em className="latin">{contact.waDisplay}</em>
      </span>
    </a>
  );
}
