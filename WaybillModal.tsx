import { useState } from "react";
import { createPortal } from "react-dom";
import type { ContactInfo } from "../contact";
import { formatNumber } from "../data";
import { useI18n } from "../i18n";
import { cityZoneCode, encodeBarcodeBars, type Order } from "../orders";

type WaybillModalProps = {
  order: Order;
  contact: ContactInfo;
  onUpdateOrder: (patch: Partial<Order>) => void;
  onConfirmOrder: () => void;
  onClose: () => void;
};

const COURIER_PRESETS = ["Bosta", "Mylerz", "Aramex", "ZÉNITH Courier"];

function WaybillBarcode({ code }: { code: string }) {
  const bars = encodeBarcodeBars(code);
  const totalUnits = bars.reduce((sum, w) => sum + w, 0);
  let x = 0;

  return (
    <svg
      className="wb-barcode-svg"
      viewBox={`0 0 ${totalUnits} 46`}
      preserveAspectRatio="none"
      aria-label={code}
    >
      {bars.map((w, idx) => {
        const rectX = x;
        x += w;
        if (idx % 2 === 1) return null;
        return <rect key={idx} x={rectX} y={0} width={w} height={46} fill="#000000" />;
      })}
    </svg>
  );
}

function WaybillMatrixMark({ seed }: { seed: string }) {
  const size = 9;
  const cells: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  // Finder corners
  const drawFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        cells[oy + y][ox + x] = !(x === 1 && y === 1);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(size - 3, 0);
  drawFinder(0, size - 3);
  cells[1][1] = true;
  cells[1][size - 2] = true;
  cells[size - 2][1] = true;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if ((x < 3 && y < 3) || (x >= size - 3 && y < 3) || (x < 3 && y >= size - 3)) continue;
      const code = seed.charCodeAt((x * 7 + y * 13) % Math.max(1, seed.length)) || 65;
      cells[y][x] = (code + x * 3 + y * 5) % 2 === 0;
    }
  }

  return (
    <svg className="wb-qr-svg" viewBox={`0 0 ${size} ${size}`} aria-hidden>
      {cells.flatMap((row, y) =>
        row.map((on, x) =>
          on ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#000000" /> : null,
        ),
      )}
    </svg>
  );
}

export function WaybillModal({
  order,
  contact,
  onUpdateOrder,
  onConfirmOrder,
  onClose,
}: WaybillModalProps) {
  const { t, lang } = useI18n();
  const [paperSize, setPaperSize] = useState<"a5" | "a4">("a5");

  const totalPieces = order.items.reduce((sum, item) => sum + item.qty, 0);
  const codAmount = order.isPaidPrepaid ? 0 : order.total;
  const zone = cityZoneCode(order.cityId);
  const dateStr = new Date(order.createdAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });

  function handlePrint() {
    if (order.status === "pending") {
      onConfirmOrder();
    }
    window.setTimeout(() => {
      window.print();
    }, 60);
  }

  const content = (
    <div className="wb-modal-root" role="dialog" aria-modal="true" aria-label={t("waybillModalTitle")}>
      <button type="button" className="wb-backdrop no-print" onClick={onClose} aria-label={t("close")} />

      <div className="wb-dialog">
        {/* Top Interactive Control Bar — hidden on print */}
        <header className="wb-toolbar no-print">
          <div className="wb-toolbar-title">
            <p className="kicker">{t("waybillModalTitle")}</p>
            <strong className="latin">{order.waybillNo}</strong>
          </div>

          <div className="wb-toolbar-controls">
            <div className="wb-ctrl-group">
              <label>{t("waybillCourierLabel")}</label>
              <div className="wb-courier-row">
                <input
                  className="wb-mini-input"
                  value={order.courier}
                  onChange={(e) => onUpdateOrder({ courier: e.target.value })}
                />
                {COURIER_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`wb-preset-chip${order.courier === c ? " on" : ""}`}
                    onClick={() => onUpdateOrder({ courier: c })}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="wb-ctrl-group">
              <label>{t("shippingLabel")}</label>
              <input
                type="number"
                min={0}
                step={5}
                className="wb-mini-input num latin"
                value={order.shippingFee}
                onChange={(e) => onUpdateOrder({ shippingFee: Math.max(0, Number(e.target.value) || 0) })}
              />
            </div>

            <div className="wb-ctrl-group">
              <label>{t("payment")}</label>
              <button
                type="button"
                className={`wb-toggle-btn${order.isPaidPrepaid ? " paid" : ""}`}
                onClick={() => onUpdateOrder({ isPaidPrepaid: !order.isPaidPrepaid })}
              >
                {order.isPaidPrepaid ? t("waybillTogglePaid") : t("waybillToggleCod")}
              </button>
            </div>

            <label className="wb-check-label">
              <input
                type="checkbox"
                checked={order.allowOpenPackage}
                onChange={(e) => onUpdateOrder({ allowOpenPackage: e.target.checked })}
              />
              <span>{t("waybillAllowOpen")}</span>
            </label>

            <div className="wb-paper-seg">
              <button
                type="button"
                className={paperSize === "a5" ? "on" : ""}
                onClick={() => setPaperSize("a5")}
              >
                {t("waybillFormatLabel")}
              </button>
              <button
                type="button"
                className={paperSize === "a4" ? "on" : ""}
                onClick={() => setPaperSize("a4")}
              >
                {t("waybillFormatA4")}
              </button>
            </div>
          </div>

          <div className="wb-toolbar-actions">
            <button type="button" className="gold-btn solid" onClick={handlePrint}>
              <span>{t("waybillPrintNow")}</span>
            </button>
            <button type="button" className="text-btn" onClick={onClose}>
              {t("close")}
            </button>
          </div>
        </header>

        {/* Printable Waybill Sheet */}
        <div className="wb-stage">
          <article
            id="zenith-waybill-print"
            className={`wb-sheet paper-${paperSize}`}
            dir={lang === "ar" ? "rtl" : "ltr"}
          >
            {/* Header Row */}
            <div className="wb-head">
              <div className="wb-brand-block">
                <div className="wb-logo-mark">ZÉNITH</div>
                <div className="wb-brand-sub">CAIRO ATELIER · SHIPPING WAYBILL</div>
              </div>

              <div className="wb-zone-block">
                <span className="wb-courier-tag">{order.courier || "EXPRESS"}</span>
                <strong className="wb-zone-code">{zone}</strong>
              </div>
            </div>

            {/* Barcode + Tracking Row */}
            <div className="wb-barcode-row">
              <div className="wb-barcode-main">
                <WaybillBarcode code={order.waybillNo} />
                <div className="wb-barcode-meta">
                  <strong className="latin">{order.waybillNo}</strong>
                  <span className="latin">
                    REF: {order.id} · {dateStr}
                  </span>
                </div>
              </div>
              <div className="wb-qr-box">
                <WaybillMatrixMark seed={`${order.waybillNo}-${order.phone}`} />
              </div>
            </div>

            {/* Prominent COD Collection Banner */}
            <div className={`wb-cod-banner${order.isPaidPrepaid ? " is-prepaid" : ""}`}>
              <div className="wb-cod-label">
                <span>{order.isPaidPrepaid ? t("waybillPrepaidBadge") : t("waybillCodCollect")}</span>
                <small>{order.payDetail}</small>
              </div>
              <div className="wb-cod-amount latin">
                {formatNumber(codAmount)} <span>EGP</span>
              </div>
            </div>

            {/* Receiver & Sender Grid */}
            <div className="wb-parties">
              <div className="wb-party receiver">
                <div className="wb-party-head">{t("waybillReceiver")}</div>
                <div className="wb-party-name">{order.customerName}</div>
                <div className="wb-party-phone latin">{order.phone}</div>
                <div className="wb-party-city">{order.cityLabel}</div>
                <div className="wb-party-addr">{order.address || order.cityLabel}</div>
                {order.note && <div className="wb-party-note">• {order.note}</div>}
              </div>

              <div className="wb-party sender">
                <div className="wb-party-head">{t("waybillSender")}</div>
                <div className="wb-party-name">ZÉNITH — Cairo Atelier</div>
                <div className="wb-party-phone latin">{contact.waDisplay || contact.phone}</div>
                <div className="wb-party-addr">{contact.address}</div>
                {order.adminNote && <div className="wb-party-note">• {order.adminNote}</div>}
              </div>
            </div>

            {/* Contents & Quantities Table */}
            <div className="wb-items-section">
              <div className="wb-section-bar">
                <span>{t("waybillItemsHeader")}</span>
                <span>
                  {t("waybillTotalPieces")}: <strong className="latin">{totalPieces}</strong>
                </span>
              </div>

              <table className="wb-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{t("waybillColItem")}</th>
                    <th>{t("waybillColSize")}</th>
                    <th>{t("waybillColColor")}</th>
                    <th>{t("waybillColQty")}</th>
                    <th>{t("waybillColPrice")}</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item, idx) => (
                    <tr key={`${item.productId}-${item.size}-${item.colorId}-${idx}`}>
                      <td className="latin">{idx + 1}</td>
                      <td>
                        <strong>{lang === "ar" ? item.nameAr || item.name : item.name}</strong>
                        <small className="latin">{item.sku}</small>
                      </td>
                      <td className="latin wb-center">{item.size}</td>
                      <td>{lang === "ar" ? item.colorNameAr || item.colorName : item.colorName}</td>
                      <td className="latin wb-center wb-qty-cell">×{item.qty}</td>
                      <td className="latin wb-end">{formatNumber(item.price * item.qty)} EGP</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="wb-totals-strip">
                <span>
                  {t("subtotalLabel")}: <strong className="latin">{formatNumber(order.subtotal)}</strong>
                </span>
                <span>
                  {t("shippingLabel")}:{" "}
                  <strong className="latin">
                    {order.shippingFee === 0 ? t("freeShipping") : `${formatNumber(order.shippingFee)} EGP`}
                  </strong>
                </span>
                {order.discount > 0 && (
                  <span>
                    {t("discountLabel")}: <strong className="latin">-{formatNumber(order.discount)} EGP</strong>
                  </span>
                )}
                <span className="wb-grand-total">
                  {t("total")}: <strong className="latin">{formatNumber(order.total)} EGP</strong>
                </span>
              </div>
            </div>

            {/* Inspection Rule + Receiver Signature Footer */}
            <div className="wb-footer">
              <div className="wb-inspection-box">
                <span className="wb-check-square">{order.allowOpenPackage ? "✓" : "✕"}</span>
                <span>
                  {order.allowOpenPackage ? t("waybillOpenAllowedText") : t("waybillOpenClosedText")}
                </span>
              </div>
              <div className="wb-sign-box">
                <span>{t("waybillSignature")}</span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
