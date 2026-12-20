import { useEffect, useMemo, useState, type FormEvent } from "react";
import { bagTotal, findColor, formatNumber, getSizeQty, type BagLine } from "../data";
import { piece, useI18n, type Key } from "../i18n";
import {
  computeShippingFee,
  generateOrderId,
  generateWaybillNo,
  type Order,
  type OrderStatus,
  type PayMethodId,
} from "../orders";
import { useStore } from "../store";
import { Price } from "./visuals";

const allMethods: { id: PayMethodId; label: Key; note: Key }[] = [
  { id: "cod", label: "payCod", note: "payCodNote" },
  { id: "instapay", label: "payInsta", note: "payInstaNote" },
  { id: "vodafone", label: "payVoda", note: "payVodaNote" },
  { id: "card", label: "payCard", note: "payCardNote" },
  { id: "fawry", label: "payFawry", note: "payFawryNote" },
];

const cities: { id: string; key: Key }[] = [
  { id: "cairo", key: "cityCairo" },
  { id: "giza", key: "cityGiza" },
  { id: "alex", key: "cityAlex" },
  { id: "coast", key: "cityCoast" },
  { id: "other", key: "cityOther" },
];

const STATUS_KEYS: Record<OrderStatus, Key> = {
  pending: "statusPending",
  confirmed: "statusConfirmed",
  shipped: "statusShipped",
  delivered: "statusDelivered",
  cancelled: "statusCancelled",
};

type BagProps = {
  open: boolean;
  lines: BagLine[];
  checkout: boolean;
  onClose: () => void;
  onChangeQty: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onWantCheckout: () => void;
  onBackToRail: () => void;
};

function luhn(num: string) {
  const digits = num.replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

function validExpiry(value: string) {
  const match = /^(\d{2})\/(\d{2})$/.exec(value);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return false;
  return new Date(year, month, 1) > new Date();
}

function cardBrand(num: string) {
  const d = num.replace(/\D/g, "");
  if (d.startsWith("4")) return "Visa";
  if (d.startsWith("5")) return "Mastercard";
  if (d.startsWith("3")) return "Amex";
  return "Card";
}

function formatCard(value: string) {
  return value
    .replace(/\D/g, "")
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
}

function formatExpiry(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  if (digits.length < 3) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function Bag({
  open,
  lines,
  checkout,
  onClose,
  onChangeQty,
  onRemove,
  onClear,
  onWantCheckout,
  onBackToRail,
}: BagProps) {
  const { t, tf, lang } = useI18n();
  const { products: catalog, findProduct, orders, placeOrder, settings } = useStore();
  const [view, setView] = useState<"list" | "form" | "success" | "track">("list");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [pay, setPay] = useState<PayMethodId | null>(null);
  const [reference, setReference] = useState("");
  const [fawry, setFawry] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardName, setCardName] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [copied, setCopied] = useState("");
  const [lastOrderId, setLastOrderId] = useState<string | null>(null);
  const [trackQuery, setTrackQuery] = useState("");
  const [trackedId, setTrackedId] = useState<string | null>(null);
  const [trackNotFound, setTrackNotFound] = useState(false);

  const methods = useMemo(
    () => allMethods.filter((m) => settings.enabledPayments[m.id] !== false),
    [settings.enabledPayments],
  );

  useEffect(() => {
    if (!open) {
      setView("list");
      setErrors([]);
      setTrackNotFound(false);
      return;
    }
    if (checkout) setView("form");
  }, [open, checkout]);

  function choosePay(id: PayMethodId) {
    setPay(id);
    setErrors((current) => current.filter((item) => item !== "pay" && item !== "ref" && item !== "card"));
    if (id === "fawry" && !fawry) {
      setFawry(String(Math.floor(100000 + Math.random() * 900000)));
    }
  }

  async function copyValue(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value.replace(/\s/g, ""));
    } catch {
      /* clipboard may be blocked */
    }
    setCopied(id);
    window.setTimeout(() => setCopied(""), 1400);
  }

  const subtotal = bagTotal(lines, catalog);
  const shippingFee = computeShippingFee(city, subtotal, settings);
  const grandTotal = subtotal + shippingFee;

  function submit(e: FormEvent) {
    e.preventDefault();
    const nextErrors: string[] = [];
    if (name.trim().length < 2) nextErrors.push("name");
    if (phone.replace(/\D/g, "").length < 10) nextErrors.push("phone");
    if (!city) nextErrors.push("city");
    if (address.trim().length < 5) nextErrors.push("address");
    if (!pay) nextErrors.push("pay");
    if ((pay === "instapay" || pay === "vodafone") && reference.trim().length < 4) nextErrors.push("ref");
    const digits = cardNumber.replace(/\D/g, "");
    if (
      pay === "card" &&
      (!luhn(digits) || !validExpiry(expiry) || !/^\d{3,4}$/.test(cvv) || cardName.trim().length < 2)
    ) {
      nextErrors.push("card");
    }
    setErrors(nextErrors);
    if (nextErrors.length || lines.length === 0 || !pay) return;

    const orderItems = lines.flatMap((line) => {
      const product = findProduct(line.productId);
      if (!product) return [];
      const selectedColor = findColor(product, line.color);
      const arCopy = piece(product, "ar");
      return [
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          nameAr: arCopy.name,
          size: line.size,
          colorId: selectedColor.id,
          colorName: selectedColor.name,
          colorNameAr: selectedColor.nameAr,
          qty: line.qty,
          price: product.price,
          front: product.front,
        },
      ];
    });

    const orderId = generateOrderId();
    const waybillNo = generateWaybillNo(orderId);
    const cityLabel = t(cities.find((item) => item.id === city)?.key ?? "cityOther");
    const payLabel = t(allMethods.find((item) => item.id === pay)?.label ?? "payCod");
    let payDetail = payLabel;

    if (pay === "instapay" || pay === "vodafone") {
      payDetail = `${payLabel} · ${reference.trim()}`;
    } else if (pay === "card") {
      const brand = cardBrand(digits);
      const last4 = digits.slice(-4);
      payDetail = `${brand} ···· ${last4}`;
    } else if (pay === "fawry") {
      payDetail = `${payLabel} · ${fawry}`;
    }

    const newOrder: Order = {
      id: orderId,
      waybillNo,
      createdAt: new Date().toISOString(),
      status: "pending",
      stockDeducted: false,
      customerName: name.trim(),
      phone: phone.trim(),
      cityId: city,
      cityLabel,
      address: address.trim(),
      note: note.trim(),
      adminNote: "",
      courier: settings.defaultCourier,
      allowOpenPackage: settings.allowOpenPackageDefault,
      payMethod: pay,
      payDetail,
      isPaidPrepaid: pay === "instapay" || pay === "vodafone" || pay === "card",
      items: orderItems,
      subtotal,
      shippingFee,
      discount: 0,
      total: grandTotal,
    };

    placeOrder(newOrder);
    setLastOrderId(orderId);
    setCardNumber("");
    setCvv("");
    onClear();
    setView("success");
  }

  function handleTrackSearch(e: FormEvent) {
    e.preventDefault();
    const q = trackQuery.trim().toLowerCase();
    if (!q) return;
    const digits = q.replace(/\D/g, "");
    const match = orders.find(
      (o) =>
        o.id.toLowerCase() === q ||
        o.waybillNo.toLowerCase() === q ||
        (digits.length >= 8 && o.phone.replace(/\D/g, "").includes(digits)),
    );
    if (match) {
      setTrackedId(match.id);
      setTrackNotFound(false);
    } else {
      setTrackedId(null);
      setTrackNotFound(true);
    }
  }

  const liveReceiptOrder = lastOrderId ? orders.find((o) => o.id === lastOrderId) ?? null : null;
  const trackedOrder = trackedId ? orders.find((o) => o.id === trackedId) ?? null : null;
  const showEmpty = lines.length === 0 && view !== "success" && view !== "track";
  const confirmLabel =
    pay === "card"
      ? t("payNow")
      : pay === "instapay" || pay === "vodafone"
        ? t("confirmTransfer")
        : pay === "fawry"
          ? t("issueFawry")
          : t("confirmOrder");

  return (
    <div className={`bag-root${open ? " open" : ""}`} aria-hidden={!open}>
      <button
        type="button"
        className="bag-backdrop"
        aria-label={t("closeBag")}
        onClick={onClose}
        tabIndex={open ? 0 : -1}
      />
      <aside className="bag-panel" role="dialog" aria-modal="true" aria-label={t("bag")}>
        <header className="bag-head">
          <p className="kicker">
            {view === "success"
              ? t("order")
              : view === "track"
                ? t("trackOrderTitle")
                : view === "form"
                  ? t("order")
                  : t("bag")}
          </p>
          <div className="bag-head-actions">
            {view !== "track" && (
              <button
                type="button"
                className="track-switch-btn"
                onClick={() => {
                  setView("track");
                  if (lastOrderId && !trackedId) setTrackedId(lastOrderId);
                }}
              >
                {t("trackOrderBtn")}
              </button>
            )}
            <button type="button" className="text-btn" onClick={onClose}>
              {t("close")}
            </button>
          </div>
        </header>

        {view === "track" ? (
          <div className="bag-scroll">
            <form className="track-form" onSubmit={handleTrackSearch}>
              <label className="field-label">
                <span>{t("trackOrderTitle")}</span>
                <input
                  className="field latin"
                  value={trackQuery}
                  onChange={(e) => {
                    setTrackQuery(e.target.value);
                    setTrackNotFound(false);
                  }}
                  placeholder={t("trackOrderPlaceholder")}
                />
              </label>
              <button type="submit" className="gold-btn wide">
                <span>{t("trackSearchBtn")}</span>
              </button>
            </form>

            {trackNotFound && <p className="fit-note warn">{t("trackNotFound")}</p>}

            {trackedOrder && (
              <OrderStatusCard order={trackedOrder} lang={lang} />
            )}

            <button type="button" className="text-btn" onClick={() => setView("list")}>
              {t("returnToBag")}
            </button>
          </div>
        ) : view === "success" && liveReceiptOrder ? (
          <div className="bag-scroll success">
            <p className="success-z" aria-hidden>
              Z
            </p>
            <h3>
              {liveReceiptOrder.status === "pending"
                ? t("pendingAdminTitle")
                : t(STATUS_KEYS[liveReceiptOrder.status])}
            </h3>
            <p className="order-no latin">{liveReceiptOrder.id}</p>
            <p className="prose">{tf("pendingAdminNote", { order: liveReceiptOrder.id })}</p>

            <OrderStatusCard order={liveReceiptOrder} lang={lang} />

            <button type="button" className="gold-btn solid wide" onClick={onBackToRail}>
              <span>{t("backToRail")}</span>
            </button>
          </div>
        ) : showEmpty ? (
          <div className="bag-scroll empty-bag">
            <p className="empty-mark">—</p>
            <h3>{t("emptyBag")}</h3>
            <p className="prose">{t("emptyBagSub")}</p>
            <button type="button" className="gold-btn" onClick={onBackToRail}>
              <span>{t("backToRail")}</span>
            </button>
          </div>
        ) : view === "form" ? (
          <form className="bag-scroll" onSubmit={submit}>
            <ul className="bag-lines compact">
              {lines.map((line) => {
                const product = findProduct(line.productId);
                if (!product) return null;
                const copy = piece(product, lang);
                const selectedColor = findColor(product, line.color);
                const colorName = lang === "ar" ? selectedColor.nameAr : selectedColor.name;
                return (
                  <li key={line.id}>
                    <img
                      key={`${product.id}-${line.color}`}
                      src={product.front}
                      alt=""
                      style={{
                        filter: selectedColor.id === "noir" ? "none" : `url(#cloth-${selectedColor.id})`,
                      }}
                    />
                    <div>
                      <strong>{copy.name}</strong>
                      <small>
                        {line.size} · {colorName} · ×{line.qty}
                      </small>
                    </div>
                    <span className="latin">{formatNumber(product.price * line.qty)}</span>
                  </li>
                );
              })}
            </ul>
            <label className={`field-label${errors.includes("name") ? " bad" : ""}`}>
              <span>{t("name")}</span>
              <input
                className="field"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                placeholder={t("yourName")}
              />
            </label>
            <label className={`field-label${errors.includes("phone") ? " bad" : ""}`}>
              <span>{t("mobile")}</span>
              <input
                className="field latin"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
                inputMode="tel"
                placeholder="01xxxxxxxxx"
              />
            </label>
            <label className={`field-label${errors.includes("city") ? " bad" : ""}`}>
              <span>{t("city")}</span>
              <select className="field" value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="">{t("select")}</option>
                {cities.map((item) => (
                  <option key={item.id} value={item.id}>
                    {t(item.key)}
                  </option>
                ))}
              </select>
            </label>
            <label className={`field-label${errors.includes("address") ? " bad" : ""}`}>
              <span>{t("addressField")}</span>
              <input
                className="field"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                autoComplete="street-address"
                placeholder={t("addressPlaceholder")}
              />
            </label>
            <label className="field-label">
              <span>{t("note")}</span>
              <input
                className="field"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t("optional")}
                maxLength={140}
              />
            </label>

            <div className={`pay-block${errors.includes("pay") ? " bad" : ""}`}>
              <p className="kicker">{t("payMethod")}</p>
              <div className="pay-grid" role="radiogroup" aria-label={t("payMethod")}>
                {methods.map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    role="radio"
                    aria-checked={pay === method.id}
                    className={`pay-card${pay === method.id ? " on" : ""}`}
                    onClick={() => choosePay(method.id)}
                  >
                    <strong>{t(method.label)}</strong>
                    <small>{t(method.note)}</small>
                  </button>
                ))}
              </div>
            </div>

            {pay === "cod" && <p className="pay-help">{t("codHelp")}</p>}

            {(pay === "instapay" || pay === "vodafone") && (
              <div className="pay-panel">
                <div className="wallet-row">
                  <div>
                    <small>{pay === "instapay" ? t("walletInsta") : t("walletVoda")}</small>
                    <strong className="latin">
                      {pay === "instapay" ? settings.instaPayAddress : settings.vodafoneWallet}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="copy-btn"
                    onClick={() =>
                      copyValue(pay, pay === "instapay" ? settings.instaPayAddress : settings.vodafoneWallet)
                    }
                  >
                    {copied === pay ? t("copied") : t("copy")}
                  </button>
                </div>
                <p className="pay-help">
                  {t("amountDue")}: <span className="latin">{formatNumber(grandTotal)} EGP</span>
                  <br />
                  {t("sendExact")}
                </p>
                <label className={`field-label${errors.includes("ref") ? " bad" : ""}`}>
                  <span>{t("refLabel")}</span>
                  <input
                    className="field latin"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder={t("refPh")}
                    inputMode="text"
                  />
                </label>
              </div>
            )}

            {pay === "card" && (
              <div className={`pay-panel card-fields${errors.includes("card") ? " bad" : ""}`}>
                <label className="field-label span-2">
                  <span>{t("cardNumber")}</span>
                  <input
                    className="field latin"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(formatCard(e.target.value))}
                    inputMode="numeric"
                    autoComplete="cc-number"
                    placeholder="•••• •••• •••• ••••"
                  />
                </label>
                <label className="field-label span-2">
                  <span>{t("cardName")}</span>
                  <input
                    className="field latin"
                    value={cardName}
                    onChange={(e) => setCardName(e.target.value)}
                    autoComplete="cc-name"
                    placeholder="NAME"
                  />
                </label>
                <label className="field-label">
                  <span>{t("cardExpiry")}</span>
                  <input
                    className="field latin"
                    value={expiry}
                    onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    placeholder="MM/YY"
                  />
                </label>
                <label className="field-label">
                  <span>{t("cardCvv")}</span>
                  <input
                    className="field latin"
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    placeholder="•••"
                  />
                </label>
              </div>
            )}

            {pay === "fawry" && (
              <div className="pay-panel">
                <div className="wallet-row">
                  <div>
                    <small>{t("fawryCode")}</small>
                    <strong className="latin fawry-code">{fawry}</strong>
                  </div>
                  <button type="button" className="copy-btn" onClick={() => copyValue("fawry", fawry)}>
                    {copied === "fawry" ? t("copied") : t("copy")}
                  </button>
                </div>
                <p className="pay-help">
                  {t("amountDue")}: <span className="latin">{formatNumber(grandTotal)} EGP</span>
                  <br />
                  {t("fawryHelp")}
                </p>
              </div>
            )}

            {errors.includes("name") || errors.includes("phone") || errors.includes("city") ? (
              <p className="fit-note warn">{t("needContact")}</p>
            ) : null}
            {errors.includes("address") && <p className="fit-note warn">{t("needAddress")}</p>}
            {errors.includes("pay") && <p className="fit-note warn">{t("needPay")}</p>}
            {errors.includes("ref") && <p className="fit-note warn">{t("needRef")}</p>}
            {errors.includes("card") && <p className="fit-note warn">{t("needCard")}</p>}

            <div className="checkout-breakdown">
              <div className="breakdown-row">
                <span>{t("subtotalLabel")}</span>
                <span className="latin">{formatNumber(subtotal)} EGP</span>
              </div>
              {city && (
                <div className="breakdown-row">
                  <span>{t("shippingLabel")}</span>
                  <span className="latin">
                    {shippingFee === 0 ? t("freeShipping") : `${formatNumber(shippingFee)} EGP`}
                  </span>
                </div>
              )}
              <div className="bag-total">
                <span>{t("total")}</span>
                <Price value={grandTotal} size="md" />
              </div>
            </div>

            <button type="submit" className="gold-btn solid wide">
              <span>{confirmLabel}</span>
            </button>
            <button type="button" className="text-btn" onClick={() => setView("list")}>
              {t("returnToBag")}
            </button>
          </form>
        ) : (
          <div className="bag-scroll">
            <ul className="bag-lines">
              {lines.map((line) => {
                const product = findProduct(line.productId);
                if (!product) return null;
                const copy = piece(product, lang);
                const selectedColor = findColor(product, line.color);
                const colorName = lang === "ar" ? selectedColor.nameAr : selectedColor.name;
                const maxQty = getSizeQty(product, line.size);
                return (
                  <li key={line.id}>
                    <img
                      key={`${product.id}-${line.color}`}
                      src={product.front}
                      alt=""
                      style={{
                        filter: selectedColor.id === "noir" ? "none" : `url(#cloth-${selectedColor.id})`,
                      }}
                    />
                    <div className="line-copy">
                      <strong>{copy.name}</strong>
                      <small className="line-variant">
                        {line.size}
                        <i style={{ background: selectedColor.hex }} />
                        {colorName}
                      </small>
                      <div className="qty">
                        <button
                          type="button"
                          onClick={() => onChangeQty(line.id, line.qty - 1)}
                          aria-label={t("decrease")}
                        >
                          −
                        </button>
                        <span>{line.qty}</span>
                        <button
                          type="button"
                          disabled={line.qty >= maxQty}
                          onClick={() => onChangeQty(line.id, line.qty + 1)}
                          aria-label={t("increase")}
                        >
                          +
                        </button>
                      </div>
                      <button type="button" className="remove" onClick={() => onRemove(line.id)}>
                        {t("remove")}
                      </button>
                    </div>
                    <Price value={product.price * line.qty} size="sm" />
                  </li>
                );
              })}
            </ul>
            <div className="bag-foot">
              <div className="bag-total">
                <span>{t("total")}</span>
                <Price value={subtotal} size="md" />
              </div>
              <ul className="pay-marks">
                {methods.map((method) => (
                  <li key={method.id}>{t(method.label)}</li>
                ))}
              </ul>
              <button
                type="button"
                className="gold-btn solid wide"
                onClick={() => {
                  onWantCheckout();
                  setView("form");
                }}
              >
                <span>{t("checkout")}</span>
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

function OrderStatusCard({ order, lang }: { order: Order; lang: "ar" | "en" }) {
  const { t } = useI18n();
  return (
    <div className="order-track-card">
      <div className="otc-head">
        <span className={`order-status-pill st-${order.status}`}>{t(STATUS_KEYS[order.status])}</span>
        <span className="latin otc-awb">{order.waybillNo}</span>
      </div>
      <div className="otc-meta">
        <strong>{order.customerName}</strong>
        <span>
          {order.cityLabel} · {order.address}
        </span>
        <span>{order.payDetail}</span>
      </div>
      <ul className="receipt-list">
        {order.items.map((item, idx) => (
          <li key={`${item.productId}-${item.size}-${idx}`}>
            <span>
              {lang === "ar" ? item.nameAr || item.name : item.name}
              <small>
                {item.size} · {lang === "ar" ? item.colorNameAr || item.colorName : item.colorName} · ×
                {item.qty}
              </small>
            </span>
            <span className="latin">{formatNumber(item.price * item.qty)}</span>
          </li>
        ))}
      </ul>
      <div className="bag-total">
        <span>{t("total")}</span>
        <Price value={order.total} size="md" />
      </div>
    </div>
  );
}
