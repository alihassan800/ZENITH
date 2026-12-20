import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { FaPrint, FaWhatsapp, FaCheck, FaPlus, FaKey, FaLock, FaShieldHalved, FaEye, FaEyeSlash } from "react-icons/fa6";
import { baseContact, whatsappLink, type ContactInfo } from "../contact";
import {
  baseProducts,
  findColor,
  formatNumber,
  getProductSizeStock,
  getProductTotalStock,
  type ColorOption,
  type Department,
  type GarmentType,
  type Kind,
  type Product,
  type Season,
} from "../data";
import { piece, useI18n, type Key } from "../i18n";
import {
  computeShippingFee,
  generateOrderId,
  generateWaybillNo,
  type Order,
  type OrderItem,
  type OrderStatus,
  type PayMethodId,
} from "../orders";
import { useStore } from "../store";
import { Price } from "./visuals";
import { WaybillModal } from "./WaybillModal";

const AUTH_KEY = "zenith-admin-authed";

const KIND_KEYS: Record<Kind, Key> = {
  tee: "kindTee",
  hoodie: "kindHoodie",
  bomber: "kindBomber",
  coat: "kindCoat",
  zip: "kindZip",
};

const KIND_TO_TYPE: Record<Kind, GarmentType> = {
  tee: "tee",
  hoodie: "hoodie",
  zip: "hoodie",
  bomber: "jacket",
  coat: "jacket",
};

const KIND_CATEGORY: Record<Kind, string> = {
  tee: "T-SHIRT",
  hoodie: "HOODIE",
  zip: "HOODIE",
  bomber: "JACKET",
  coat: "JACKET",
};

const KIND_HEIGHT: Record<Kind, number> = {
  tee: 0.66,
  hoodie: 0.84,
  zip: 0.86,
  bomber: 0.74,
  coat: 1,
};

const STATUS_KEYS: Record<OrderStatus, Key> = {
  pending: "statusPending",
  confirmed: "statusConfirmed",
  shipped: "statusShipped",
  delivered: "statusDelivered",
  cancelled: "statusCancelled",
};

const CITIES: { id: string; key: Key }[] = [
  { id: "cairo", key: "cityCairo" },
  { id: "giza", key: "cityGiza" },
  { id: "alex", key: "cityAlex" },
  { id: "coast", key: "cityCoast" },
  { id: "other", key: "cityOther" },
];

const PAY_METHODS: { id: PayMethodId; key: Key }[] = [
  { id: "cod", key: "payCod" },
  { id: "instapay", key: "payInsta" },
  { id: "vodafone", key: "payVoda" },
  { id: "card", key: "payCard" },
  { id: "fawry", key: "payFawry" },
];

const ALL_SIZES = ["XS", "S", "M", "L", "XL"];

const LIBRARY_IMAGES = Array.from(new Set(baseProducts.flatMap((p) => [p.front, p.back])));

const PALETTE: ColorOption[] = Array.from(
  new Map(baseProducts.flatMap((p) => p.colors).map((c) => [c.id, c])).values(),
);

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1000;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06FF]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "piece"
  );
}

export function Admin({ onExit }: { onExit: () => void }) {
  const { settings } = useStore();
  const [authed, setAuthed] = useState(() => sessionStorage.getItem(AUTH_KEY) === "1");

  if (!authed) {
    return (
      <PinGate
        expectedPin={settings.adminPin}
        onExit={onExit}
        onAuth={() => {
          sessionStorage.setItem(AUTH_KEY, "1");
          setAuthed(true);
        }}
      />
    );
  }

  return <Console onExit={onExit} />;
}

function PinGate({
  expectedPin,
  onAuth,
  onExit,
}: {
  expectedPin: string;
  onAuth: () => void;
  onExit: () => void;
}) {
  const { t, tf } = useI18n();
  const [pin, setPin] = useState("");
  const [wrong, setWrong] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (pin === expectedPin) {
      onAuth();
    } else {
      setWrong(true);
      setPin("");
    }
  }

  return (
    <div className="pin-gate">
      <div className={`pin-panel${wrong ? " shake" : ""}`}>
        <p className="pin-eyebrow">ZÉNITH</p>
        <h1 className="pin-title">{tf("consoleTitle", {})}</h1>
        <p className="pin-sub">{t("consoleSub")}</p>
        <form onSubmit={submit} className="pin-form">
          <label className="pin-label" htmlFor="admin-pin">
            {t("pinLabel")}
          </label>
          <input
            id="admin-pin"
            className={`pin-input${wrong ? " bad" : ""}`}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              setWrong(false);
            }}
            placeholder="••••"
            autoFocus
          />
          {wrong && <p className="pin-error">{t("wrongPin")}</p>}
          <button type="submit" className="gold-btn solid wide">
            <span>{t("unlock")}</span>
          </button>
        </form>
        <button type="button" className="text-btn pin-back" onClick={onExit}>
          {t("backToStore")}
        </button>
      </div>
    </div>
  );
}

type AdminTab = "overview" | "orders" | "products" | "settings" | "contact";
type DraftMode = { mode: "create" } | { mode: "edit"; id: string };

function Console({ onExit }: { onExit: () => void }) {
  const { t, tf, lang } = useI18n();
  const {
    products,
    orders,
    pendingOrdersCount,
    removeProduct,
    resetCatalog,
    setSizeQuantity,
    adjustSizeQuantity,
    contact,
    updateContact,
    confirmOrder,
    updateOrderStatus,
    updateOrder,
    updateOrderItemQty,
    deleteOrder,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>(() => (pendingOrdersCount > 0 ? "orders" : "overview"));
  const [orderStatusFilter, setOrderStatusFilter] = useState<"all" | OrderStatus>("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out">("all");
  const [productSearch, setProductSearch] = useState("");
  const [draft, setDraft] = useState<DraftMode | null>(null);
  const [changePassOpen, setChangePassOpen] = useState(false);
  const [manualOrderOpen, setManualOrderOpen] = useState(false);
  const [waybillOrderId, setWaybillOrderId] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingOrderId, setDeletingOrderId] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  function showToast(message: string) {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2800);
  }

  const confirmedRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status === "confirmed" || o.status === "shipped" || o.status === "delivered")
        .reduce((sum, o) => sum + o.total, 0),
    [orders],
  );

  const totalStockUnits = useMemo(
    () => products.reduce((sum, p) => sum + getProductTotalStock(p), 0),
    [products],
  );

  const lowOrOutProducts = useMemo(
    () => products.filter((p) => getProductTotalStock(p) <= 8),
    [products],
  );

  const catalogRetailValue = useMemo(
    () => products.reduce((sum, p) => sum + p.price * Math.max(1, getProductTotalStock(p)), 0),
    [products],
  );

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((ord) => {
      if (orderStatusFilter !== "all" && ord.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        ord.id.toLowerCase().includes(q) ||
        ord.waybillNo.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.phone.toLowerCase().includes(q) ||
        ord.cityLabel.toLowerCase().includes(q)
      );
    });
  }, [orders, orderStatusFilter, orderSearch]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((prod) => {
      const tot = getProductTotalStock(prod);
      if (stockFilter === "out" && tot > 0) return false;
      if (stockFilter === "low" && (tot === 0 || tot > 8)) return false;
      if (!q) return true;
      const arName = piece(prod, "ar").name.toLowerCase();
      return (
        prod.name.toLowerCase().includes(q) ||
        arName.includes(q) ||
        prod.sku.toLowerCase().includes(q) ||
        prod.id.toLowerCase().includes(q)
      );
    });
  }, [products, stockFilter, productSearch]);

  function exportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      products,
      orders,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zenith-atelier-data.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  const typeRows: { type: GarmentType; key: Key }[] = [
    { type: "tee", key: "filterTee" },
    { type: "hoodie", key: "filterHoodie" },
    { type: "jacket", key: "filterJacket" },
  ];

  const activeWaybillOrder = waybillOrderId
    ? orders.find((o) => o.id === waybillOrderId) ?? null
    : null;

  return (
    <div className="admin">
      <header className="admin-top">
        <div className="admin-brand">
          <span className="admin-z">Z</span>
          <div>
            <h1>{t("consoleTitle")}</h1>
            <p>{t("consoleSub")}</p>
          </div>
        </div>
        <div className="admin-top-actions">
          <button
            type="button"
            className="gold-btn"
            onClick={() => setChangePassOpen(true)}
          >
            <FaKey aria-hidden />
            <span>{t("changePasswordBtn")}</span>
          </button>
          <button
            type="button"
            className="gold-btn"
            onClick={() => {
              setTab("orders");
              setManualOrderOpen(true);
            }}
          >
            <FaPlus aria-hidden />
            <span>{t("newManualOrder")}</span>
          </button>
          <button
            type="button"
            className="gold-btn solid"
            onClick={() => {
              setTab("products");
              setDraft({ mode: "create" });
            }}
          >
            <FaPlus aria-hidden />
            <span>{t("newPiece")}</span>
          </button>
          <button type="button" className="text-btn" onClick={onExit}>
            {t("backToStore")}
          </button>
        </div>
      </header>

      <div className="admin-body">
        <aside className="admin-side">
          <nav className="admin-nav">
            <button
              type="button"
              className={tab === "overview" ? "on" : ""}
              onClick={() => setTab("overview")}
            >
              <span className="admin-nav-no latin">01</span>
              {t("tabOverview")}
            </button>
            <button
              type="button"
              className={tab === "orders" ? "on" : ""}
              onClick={() => setTab("orders")}
            >
              <span className="admin-nav-no latin">02</span>
              {t("tabOrders")}
              <em className={`latin${pendingOrdersCount > 0 ? " alert-em" : ""}`}>
                {pendingOrdersCount > 0 ? pendingOrdersCount : orders.length}
              </em>
            </button>
            <button
              type="button"
              className={tab === "products" ? "on" : ""}
              onClick={() => setTab("products")}
            >
              <span className="admin-nav-no latin">03</span>
              {t("tabProducts")}
              <em className="latin">{products.length}</em>
            </button>
            <button
              type="button"
              className={tab === "settings" ? "on" : ""}
              onClick={() => setTab("settings")}
            >
              <span className="admin-nav-no latin">04</span>
              {t("tabSettings")}
            </button>
            <button
              type="button"
              className={tab === "contact" ? "on" : ""}
              onClick={() => setTab("contact")}
            >
              <span className="admin-nav-no latin">05</span>
              {t("contactTab")}
            </button>
          </nav>

          <div className="admin-side-foot">
            <button
              type="button"
              className="side-action"
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                  return;
                }
                resetCatalog();
                setConfirmReset(false);
                showToast(t("savedToast"));
              }}
            >
              {confirmReset ? t("resetConfirm") : t("resetCatalog")}
            </button>
            <button type="button" className="side-action" onClick={exportJson}>
              {t("exportCatalog")}
            </button>
            <p className="side-note">{t("consoleNote")}</p>
          </div>
        </aside>

        <main className="admin-main">
          {tab === "overview" && (
            <div className="admin-overview">
              {pendingOrdersCount > 0 && (
                <div className="pending-alert-bar">
                  <div>
                    <span className="pending-dot" aria-hidden />
                    <strong>{tf("pendingAlertBanner", { n: pendingOrdersCount })}</strong>
                  </div>
                  <button
                    type="button"
                    className="gold-btn solid"
                    onClick={() => {
                      setOrderStatusFilter("pending");
                      setTab("orders");
                    }}
                  >
                    <span>{t("reviewPendingBtn")}</span>
                  </button>
                </div>
              )}

              <div className="stat-ledger">
                <div className="stat-tile wide">
                  <span className="stat-num latin">{formatNumber(confirmedRevenue)}</span>
                  <span className="stat-label">
                    {t("statRevenue")} · {t("egpUnit")}
                  </span>
                </div>
                <div className="stat-tile wide">
                  <span className="stat-num latin">{formatNumber(catalogRetailValue)}</span>
                  <span className="stat-label">
                    {t("statValue")} · {t("egpUnit")}
                  </span>
                </div>
                <div className="stat-tile">
                  <span className="stat-num latin">{orders.length}</span>
                  <span className="stat-label">{t("statOrdersTotal")}</span>
                </div>
                <div className="stat-tile">
                  <span className="stat-num latin">{pendingOrdersCount}</span>
                  <span className="stat-label">{t("statusPending")}</span>
                </div>
                <div className="stat-tile">
                  <span className="stat-num latin">{totalStockUnits}</span>
                  <span className="stat-label">{t("statTotalUnits")}</span>
                </div>
                <div className="stat-tile">
                  <span className="stat-num latin">{lowOrOutProducts.length}</span>
                  <span className="stat-label">{t("statLowStock")}</span>
                </div>
              </div>

              <div className="overview-columns">
                <div className="type-split">
                  <p className="kicker">{t("typeSplit")}</p>
                  {typeRows.map((row) => {
                    const n = products.filter((p) => p.type === row.type).length;
                    const pct = products.length > 0 ? (n / products.length) * 100 : 0;
                    return (
                      <div className="split-row" key={row.type}>
                        <span className="split-name">{t(row.key)}</span>
                        <span className="split-track">
                          <i style={{ width: `${pct}%` }} />
                        </span>
                        <span className="split-num latin">{n}</span>
                      </div>
                    );
                  })}
                </div>

                {lowOrOutProducts.length > 0 && (
                  <div className="type-split">
                    <p className="kicker">{t("statLowStock")}</p>
                    {lowOrOutProducts.slice(0, 5).map((prod) => {
                      const pName = lang === "ar" ? piece(prod, "ar").name : prod.name;
                      const tot = getProductTotalStock(prod);
                      return (
                        <div className="low-stock-row" key={prod.id}>
                          <span>{pName}</span>
                          <span className={`stock-pill${tot === 0 ? " out" : " low"}`}>
                            {tot === 0 ? t("outOfStockBadge") : tf("lowStockBadge", { n: tot })}
                          </span>
                          <button
                            type="button"
                            className="row-btn"
                            onClick={() => {
                              setTab("products");
                              setDraft({ mode: "edit", id: prod.id });
                            }}
                          >
                            {t("editPiece")}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "orders" && (
            <div className="admin-orders-wrap">
              <div className="admin-SectionToolbar">
                <div className="filter-pills">
                  {(
                    [
                      ["all", t("filterAll"), orders.length],
                      ["pending", t("statusPending"), orders.filter((o) => o.status === "pending").length],
                      [
                        "confirmed",
                        t("statusConfirmed"),
                        orders.filter((o) => o.status === "confirmed").length,
                      ],
                      ["shipped", t("statusShipped"), orders.filter((o) => o.status === "shipped").length],
                      [
                        "delivered",
                        t("statusDelivered"),
                        orders.filter((o) => o.status === "delivered").length,
                      ],
                      [
                        "cancelled",
                        t("statusCancelled"),
                        orders.filter((o) => o.status === "cancelled").length,
                      ],
                    ] as const
                  ).map(([val, label, count]) => (
                    <button
                      key={val}
                      type="button"
                      className={`filter-pill${orderStatusFilter === val ? " on" : ""}`}
                      onClick={() => setOrderStatusFilter(val)}
                    >
                      {label} <span className="latin">({count})</span>
                    </button>
                  ))}
                </div>

                <input
                  className="admin-search-input"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder={t("orderSearchPh")}
                />
              </div>

              {filteredOrders.length === 0 ? (
                <p className="admin-empty">{t("noOrdersMatch")}</p>
              ) : (
                <div className="orders-list">
                  {filteredOrders.map((order) => (
                    <OrderAdminCard
                      key={order.id}
                      order={order}
                      deleting={deletingOrderId === order.id}
                      onConfirm={() => {
                        confirmOrder(order.id);
                        showToast(t("orderConfirmedToast"));
                      }}
                      onSetStatus={(st) => {
                        updateOrderStatus(order.id, st);
                        showToast(st === "confirmed" ? t("orderConfirmedToast") : t("orderStatusToast"));
                      }}
                      onUpdate={(patch) => updateOrder(order.id, patch)}
                      onChangeItemQty={(idx, nextQty) => updateOrderItemQty(order.id, idx, nextQty)}
                      onPrintWaybill={() => setWaybillOrderId(order.id)}
                      onDelete={() => {
                        if (deletingOrderId !== order.id) {
                          setDeletingOrderId(order.id);
                          return;
                        }
                        deleteOrder(order.id);
                        setDeletingOrderId(null);
                        showToast(t("orderDeletedToast"));
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "products" && (
            <div className="admin-products-wrap">
              <div className="admin-SectionToolbar">
                <div className="filter-pills">
                  {(
                    [
                      ["all", t("filterStockAll")],
                      ["low", t("filterStockLow")],
                      ["out", t("filterStockOut")],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`filter-pill${stockFilter === val ? " on" : ""}`}
                      onClick={() => setStockFilter(val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <input
                  className="admin-search-input"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder={`${t("tabProducts")} / SKU...`}
                />
              </div>

              <div className="admin-products">
                {filteredProducts.length === 0 && <p className="admin-empty">{t("noPieces")}</p>}
                {filteredProducts.map((product) => (
                  <ProductRow
                    key={product.id}
                    product={product}
                    deleting={deletingId === product.id}
                    onSetSizeQty={(sz, q) => setSizeQuantity(product.id, sz, q)}
                    onAdjustSizeQty={(sz, delta) => adjustSizeQuantity(product.id, sz, delta)}
                    onEdit={() => setDraft({ mode: "edit", id: product.id })}
                    onDelete={() => {
                      if (deletingId !== product.id) {
                        setDeletingId(product.id);
                        return;
                      }
                      removeProduct(product.id);
                      setDeletingId(null);
                      showToast(t("deletedToast"));
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {tab === "settings" && <SettingsForm onToast={showToast} onOpenChangePass={() => setChangePassOpen(true)} />}

          {tab === "contact" && (
            <ContactForm contact={contact} onChange={updateContact} onToast={showToast} />
          )}
        </main>
      </div>

      {changePassOpen && (
        <ChangePasswordModal
          expectedPin={useStore().settings.adminPin}
          onClose={() => setChangePassOpen(false)}
          onSaved={(message) => {
            setChangePassOpen(false);
            showToast(message);
          }}
        />
      )}

      {draft && (
        <ProductDrawer
          mode={draft.mode}
          productId={draft.mode === "edit" ? draft.id : undefined}
          onClose={() => setDraft(null)}
          onSaved={(message) => {
            setDraft(null);
            showToast(message);
          }}
        />
      )}

      {manualOrderOpen && (
        <ManualOrderDrawer
          onClose={() => setManualOrderOpen(false)}
          onCreated={() => {
            setManualOrderOpen(false);
            showToast(t("orderCreatedToast"));
          }}
        />
      )}

      {activeWaybillOrder && (
        <WaybillModal
          order={activeWaybillOrder}
          contact={contact}
          onUpdateOrder={(patch) => updateOrder(activeWaybillOrder.id, patch)}
          onConfirmOrder={() => {
            confirmOrder(activeWaybillOrder.id);
            showToast(t("orderConfirmedToast"));
          }}
          onClose={() => setWaybillOrderId(null)}
        />
      )}

      {toast && (
        <div className="admin-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

function OrderAdminCard({
  order,
  deleting,
  onConfirm,
  onSetStatus,
  onUpdate,
  onChangeItemQty,
  onPrintWaybill,
  onDelete,
}: {
  order: Order;
  deleting: boolean;
  onConfirm: () => void;
  onSetStatus: (status: OrderStatus) => void;
  onUpdate: (patch: Partial<Order>) => void;
  onChangeItemQty: (itemIndex: number, nextQty: number) => void;
  onPrintWaybill: () => void;
  onDelete: () => void;
}) {
  const { t, lang } = useI18n();
  const totalQty = order.items.reduce((sum, item) => sum + item.qty, 0);
  const dateStr = new Date(order.createdAt).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  const waConfirmMsg =
    lang === "ar"
      ? `مرحباً ${order.customerName}، تم تأكيد طلبك من ZÉNITH رقم ${order.id} (بوليصة شحن: ${order.waybillNo}) بإجمالي ${formatNumber(order.total)} ج.م. سيتم التواصل معك للتسليم.`
      : `Hello ${order.customerName}, your ZÉNITH order ${order.id} (Waybill: ${order.waybillNo}) for ${formatNumber(order.total)} EGP is confirmed.`;

  return (
    <article className={`order-card st-border-${order.status}`}>
      {/* Header Row */}
      <div className="order-card-head">
        <div className="order-id-group">
          <strong className="order-code latin">{order.id}</strong>
          <span className="order-awb-tag latin">{order.waybillNo}</span>
          <span className={`order-status-pill st-${order.status}`}>
            {t(STATUS_KEYS[order.status])}
          </span>
          <span className="order-time">{dateStr}</span>
        </div>

        <div className="order-head-actions">
          {order.status === "pending" && (
            <button type="button" className="gold-btn solid sm-btn" onClick={onConfirm}>
              <FaCheck aria-hidden />
              <span>{t("confirmOrderAdminBtn")}</span>
            </button>
          )}
          <button type="button" className="waybill-trigger-btn" onClick={onPrintWaybill}>
            <FaPrint aria-hidden />
            <span>{t("printWaybillBtn")}</span>
          </button>
          <a
            className="wa-order-btn"
            href={whatsappLink(order.phone, waConfirmMsg)}
            target="_blank"
            rel="noreferrer noopener"
          >
            <FaWhatsapp aria-hidden />
            <span>{t("whatsappCustomerBtn")}</span>
          </a>
        </div>
      </div>

      {/* Customer + Shipping + Payment Grid */}
      <div className="order-card-grid">
        <div className="order-customer-box">
          <div className="oc-row">
            <strong>{order.customerName}</strong>
            <a href={`tel:${order.phone}`} className="latin oc-phone">
              {order.phone}
            </a>
          </div>
          <div className="oc-addr-row">
            <span className="oc-city-badge">{order.cityLabel}</span>
            <input
              className="oc-inline-input"
              value={order.address}
              onChange={(e) => onUpdate({ address: e.target.value })}
              placeholder={t("addressPlaceholder")}
            />
          </div>
          {order.note && <p className="oc-cust-note">“{order.note}”</p>}
          <input
            className="oc-inline-input muted"
            value={order.adminNote}
            onChange={(e) => onUpdate({ adminNote: e.target.value })}
            placeholder={t("adminNotePh")}
          />
        </div>

        {/* Ordered Items with Editable Quantities */}
        <div className="order-items-box">
          <ul className="order-items-list">
            {order.items.map((item, idx) => (
              <li key={`${item.productId}-${item.size}-${item.colorId}-${idx}`}>
                <img src={item.front} alt="" />
                <div className="oi-info">
                  <strong>{lang === "ar" ? item.nameAr || item.name : item.name}</strong>
                  <small>
                    <span className="latin">{item.size}</span> ·{" "}
                    {lang === "ar" ? item.colorNameAr || item.colorName : item.colorName} ·{" "}
                    <span className="latin">{item.sku}</span>
                  </small>
                </div>
                <div className="oi-qty-ctrl" aria-label={t("qtyShort")}>
                  <button
                    type="button"
                    onClick={() => onChangeItemQty(idx, item.qty - 1)}
                    disabled={item.qty <= 1}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    className="latin"
                    value={item.qty}
                    onChange={(e) => onChangeItemQty(idx, Number(e.target.value) || 1)}
                  />
                  <button type="button" onClick={() => onChangeItemQty(idx, item.qty + 1)}>
                    +
                  </button>
                </div>
                <span className="oi-price latin">{formatNumber(item.price * item.qty)}</span>
              </li>
            ))}
          </ul>

          <div className="order-totals-bar">
            <span>
              {t("waybillTotalPieces")}: <strong className="latin">{totalQty}</strong>
            </span>
            <label className="ot-inline-fee">
              <span>{t("shippingLabel")}:</span>
              <input
                type="number"
                min={0}
                step={5}
                className="latin"
                value={order.shippingFee}
                onChange={(e) => onUpdate({ shippingFee: Math.max(0, Number(e.target.value) || 0) })}
              />
            </label>
            <button
              type="button"
              className={`paid-toggle-chip${order.isPaidPrepaid ? " is-paid" : ""}`}
              onClick={() => onUpdate({ isPaidPrepaid: !order.isPaidPrepaid })}
              title={order.payDetail}
            >
              {order.isPaidPrepaid ? t("waybillTogglePaid") : t("waybillToggleCod")} · {order.payDetail}
            </button>
            <strong className="ot-grand latin">
              {formatNumber(order.total)} {t("egpUnit")}
            </strong>
          </div>
        </div>
      </div>

      {/* Status Lifecycle Footer */}
      <div className="order-card-foot">
        <div className="status-step-btns">
          {order.status !== "confirmed" && order.status !== "pending" && (
            <button
              type="button"
              className="row-btn"
              onClick={() => onSetStatus("confirmed")}
            >
              {t("confirmOrderAdminBtn")}
            </button>
          )}
          {order.status !== "shipped" && order.status !== "cancelled" && (
            <button type="button" className="row-btn" onClick={() => onSetStatus("shipped")}>
              {t("markShippedBtn")}
            </button>
          )}
          {order.status !== "delivered" && order.status !== "cancelled" && (
            <button type="button" className="row-btn" onClick={() => onSetStatus("delivered")}>
              {t("markDeliveredBtn")}
            </button>
          )}
          {order.status !== "pending" && (
            <button type="button" className="row-btn" onClick={() => onSetStatus("pending")}>
              {t("reopenPendingBtn")}
            </button>
          )}
          {order.status !== "cancelled" && (
            <button
              type="button"
              className="row-btn danger"
              onClick={() => onSetStatus("cancelled")}
            >
              {t("cancelOrderBtn")}
            </button>
          )}
        </div>

        <button
          type="button"
          className={`row-btn danger${deleting ? " armed" : ""}`}
          onClick={onDelete}
        >
          {deleting ? t("confirmDelete") : t("deletePiece")}
        </button>
      </div>
    </article>
  );
}

function ProductRow({
  product,
  deleting,
  onSetSizeQty,
  onAdjustSizeQty,
  onEdit,
  onDelete,
}: {
  product: Product;
  deleting: boolean;
  onSetSizeQty: (size: string, qty: number) => void;
  onAdjustSizeQty: (size: string, delta: number) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t, tf, lang } = useI18n();
  const imgFilter = product.defaultColor === "noir" ? "none" : `url(#cloth-${product.defaultColor})`;
  const name = lang === "ar" ? piece(product, "ar").name : product.name;
  const sizeMap = getProductSizeStock(product);
  const totalStock = getProductTotalStock(product);

  return (
    <div className="product-row with-stock">
      <span className="product-index latin">{product.index}</span>
      <span className="product-thumb">
        <img src={product.front} alt="" style={{ filter: imgFilter }} />
      </span>
      <div className="product-id">
        <strong>{name}</strong>
        <small className="latin">{product.sku || product.id}</small>
        <div className="product-badges">
          <span>{t(KIND_KEYS[product.kind])}</span>
          <span>{product.department === "men" ? t("deptMenBadge") : t("deptWomenBadge")}</span>
          <span>{product.season === "summer" ? t("seasonSummerBadge") : t("seasonWinterBadge")}</span>
        </div>
      </div>

      {/* Inline Per-Size Quantities Editor */}
      <div className="product-stock-cell">
        <div className="psc-head">
          <span
            className={`stock-pill${totalStock === 0 ? " out" : totalStock <= 8 ? " low" : ""}`}
          >
            {totalStock === 0
              ? t("outOfStockBadge")
              : `${t("totalStockLabel")}: ${tf("inStockBadge", { n: totalStock })}`}
          </span>
        </div>
        <div className="psc-sizes">
          {product.sizes.map((sz) => {
            const q = sizeMap[sz] ?? 0;
            return (
              <div key={sz} className={`psc-chip${q === 0 ? " zero" : ""}`}>
                <span className="psc-sz latin">{sz}</span>
                <div className="psc-spin">
                  <button
                    type="button"
                    onClick={() => onAdjustSizeQty(sz, -1)}
                    aria-label={`${sz} -1`}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={0}
                    className="latin"
                    value={q}
                    onChange={(e) => onSetSizeQty(sz, Math.max(0, Number(e.target.value) || 0))}
                    aria-label={`${name} ${sz}`}
                  />
                  <button
                    type="button"
                    onClick={() => onAdjustSizeQty(sz, 1)}
                    aria-label={`${sz} +1`}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <span className="product-price">
        <Price value={product.price} size="sm" />
      </span>

      <div className="product-actions">
        <button type="button" className="row-btn" onClick={onEdit}>
          {t("editPiece")}
        </button>
        <button
          type="button"
          className={`row-btn danger${deleting ? " armed" : ""}`}
          onClick={onDelete}
        >
          {deleting ? t("confirmDelete") : t("deletePiece")}
        </button>
      </div>
    </div>
  );
}

function SettingsForm({ onToast, onOpenChangePass }: { onToast: (msg: string) => void; onOpenChangePass: () => void }) {
  const { t } = useI18n();
  const { settings, updateSettings, resetSettings } = useStore();
  const [draft, setDraft] = useState(settings);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  function submit(e: FormEvent) {
    e.preventDefault();
    updateSettings(draft);
    onToast(t("savedToast"));
  }

  return (
    <form className="contact-form" onSubmit={submit}>
      <p className="admin-section-note">{t("consoleNote")}</p>

      <p className="kicker cf-sub">{t("settingsShippingTitle")}</p>
      <div className="cf-grid">
        {CITIES.map((c) => (
          <label className="field-label" key={c.id}>
            <span>{t(c.key)}</span>
            <input
              type="number"
              min={0}
              step={5}
              className="field latin"
              value={draft.shippingRates[c.id] ?? 100}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  shippingRates: {
                    ...draft.shippingRates,
                    [c.id]: Math.max(0, Number(e.target.value) || 0),
                  },
                })
              }
            />
          </label>
        ))}

        <label className="field-label">
          <span>{t("settingsFreeThreshold")}</span>
          <input
            type="number"
            min={0}
            step={100}
            className="field latin"
            value={draft.freeShippingThreshold}
            onChange={(e) =>
              setDraft({ ...draft, freeShippingThreshold: Math.max(0, Number(e.target.value) || 0) })
            }
          />
        </label>

        <label className="field-label">
          <span>{t("settingsDefaultCourier")}</span>
          <input
            className="field"
            value={draft.defaultCourier}
            onChange={(e) => setDraft({ ...draft, defaultCourier: e.target.value })}
          />
        </label>

        <label className="wb-check-label span-2">
          <input
            type="checkbox"
            checked={draft.allowOpenPackageDefault}
            onChange={(e) => setDraft({ ...draft, allowOpenPackageDefault: e.target.checked })}
          />
          <span>{t("waybillAllowOpen")}</span>
        </label>
      </div>

      <p className="kicker cf-sub">{t("settingsPayTitle")}</p>
      <div className="pay-toggles-row">
        {PAY_METHODS.map((pm) => {
          const on = draft.enabledPayments[pm.id] !== false;
          return (
            <button
              key={pm.id}
              type="button"
              className={`filter-pill${on ? " on" : ""}`}
              aria-pressed={on}
              onClick={() =>
                setDraft({
                  ...draft,
                  enabledPayments: { ...draft.enabledPayments, [pm.id]: !on },
                })
              }
            >
              {on ? "✓ " : ""}
              {t(pm.key)}
            </button>
          );
        })}
      </div>

      <div className="cf-grid">
        <label className="field-label">
          <span>{t("walletInsta")}</span>
          <input
            className="field latin"
            value={draft.instaPayAddress}
            onChange={(e) => setDraft({ ...draft, instaPayAddress: e.target.value })}
          />
        </label>
        <label className="field-label">
          <span>{t("walletVoda")}</span>
          <input
            className="field latin"
            value={draft.vodafoneWallet}
            onChange={(e) => setDraft({ ...draft, vodafoneWallet: e.target.value })}
          />
        </label>
      </div>

      <p className="kicker cf-sub">{t("consoleTitle")}</p>
      <div className="cf-grid">
        <label className="field-label">
          <span>{t("settingsDropAr")}</span>
          <input
            className="field"
            value={draft.dropTitleAr}
            onChange={(e) => setDraft({ ...draft, dropTitleAr: e.target.value })}
          />
        </label>
        <label className="field-label">
          <span>{t("settingsDropEn")}</span>
          <input
            className="field latin"
            value={draft.dropTitleEn}
            onChange={(e) => setDraft({ ...draft, dropTitleEn: e.target.value })}
          />
        </label>
      </div>

      <p className="kicker cf-sub">{t("securityTitle")}</p>
      <div className="admin-security-card">
        <div className="asc-info">
          <FaShieldHalved className="asc-icon" aria-hidden />
          <div>
            <strong>{t("settingsPinLabel")}</strong>
            <p className="latin">••••••••</p>
          </div>
        </div>
        <button
          type="button"
          className="gold-btn solid"
          onClick={onOpenChangePass}
        >
          <FaKey aria-hidden />
          <span>{t("changePasswordBtn")}</span>
        </button>
      </div>

      <div className="cf-actions">
        <button type="submit" className="gold-btn solid">
          <span>{t("saveChanges")}</span>
        </button>
        <button
          type="button"
          className="side-action"
          onClick={() => {
            resetSettings();
            onToast(t("savedToast"));
          }}
        >
          {t("resetCatalog")}
        </button>
      </div>
    </form>
  );
}

const CONTACT_FIELDS: { key: keyof ContactInfo; label: Key; hint?: string; latin?: boolean }[] = [
  { key: "waNumber", label: "channelWhats", hint: "201002485000", latin: true },
  { key: "waDisplay", label: "channelWhats", hint: "+20 100 248 5000", latin: true },
  { key: "phone", label: "channelCall", latin: true },
  { key: "email", label: "channelMail", latin: true },
  { key: "address", label: "channelMap" },
  { key: "addressUrl", label: "findUs", latin: true },
  { key: "hours", label: "hoursLabel" },
  { key: "replyNote", label: "replyLabel" },
  { key: "handle", label: "socialShort", latin: true },
];

const SOCIAL_FIELDS: { key: keyof ContactInfo; label: string }[] = [
  { key: "instagram", label: "Instagram" },
  { key: "tiktok", label: "TikTok" },
  { key: "facebook", label: "Facebook" },
  { key: "x", label: "X" },
  { key: "pinterest", label: "Pinterest" },
  { key: "youtube", label: "YouTube" },
];

function ContactForm({
  contact,
  onChange,
  onToast,
}: {
  contact: ContactInfo;
  onChange: (next: ContactInfo) => void;
  onToast: (message: string) => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<ContactInfo>(contact);

  useEffect(() => {
    setDraft(contact);
  }, [contact]);

  function submit(e: FormEvent) {
    e.preventDefault();
    onChange(draft);
    onToast(t("savedToast"));
  }

  return (
    <form className="contact-form" onSubmit={submit}>
      <p className="admin-section-note">{t("consoleNote")}</p>

      <div className="cf-grid">
        {CONTACT_FIELDS.map((field) => (
          <label
            className={`field-label${
              field.key === "address" || field.key === "hours" || field.key === "replyNote"
                ? " span-2"
                : ""
            }`}
            key={field.key}
          >
            <span>{t(field.label)}</span>
            <input
              className={`field${field.latin ? " latin" : ""}`}
              value={draft[field.key]}
              placeholder={field.hint}
              onChange={(e) => setDraft({ ...draft, [field.key]: e.target.value })}
            />
          </label>
        ))}
      </div>

      <p className="kicker cf-sub">{t("socialLabel")}</p>
      <div className="cf-grid">
        {SOCIAL_FIELDS.map((field) => (
          <label className="field-label" key={field.key}>
            <span className="latin">{field.label}</span>
            <input
              className="field latin"
              value={draft[field.key]}
              placeholder="https://"
              onChange={(e) => setDraft({ ...draft, [field.key]: e.target.value })}
            />
          </label>
        ))}
      </div>

      <div className="cf-actions">
        <button type="submit" className="gold-btn solid">
          <span>{t("saveChanges")}</span>
        </button>
        <button
          type="button"
          className="side-action"
          onClick={() => {
            setDraft(baseContact);
            onChange(baseContact);
            onToast(t("savedToast"));
          }}
        >
          {t("resetCatalog")}
        </button>
      </div>
    </form>
  );
}

function blankProduct(nextIndex: string): Product {
  return {
    id: "",
    index: nextIndex,
    name: "",
    kind: "tee",
    type: "tee",
    department: "men",
    season: "summer",
    category: "T-SHIRT",
    price: 2500,
    blurb: "",
    fabric: "",
    details: [],
    care: "",
    fit: "",
    color: "Noir",
    defaultColor: "noir",
    colors: [PALETTE[0]].filter(Boolean) as ColorOption[],
    sizes: [...ALL_SIZES],
    sizeStock: { XS: 5, S: 8, M: 10, L: 8, XL: 5 },
    stock: 36,
    sku: "",
    edition: "Atelier",
    front: LIBRARY_IMAGES[0] ?? "/images/aureum-front.jpg",
    back: LIBRARY_IMAGES[1] ?? "/images/aureum-back.jpg",
    height: 0.66,
    nameAr: "",
    blurbAr: "",
  };
}

function ProductDrawer({
  mode,
  productId,
  onClose,
  onSaved,
}: {
  mode: "create" | "edit";
  productId?: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { t } = useI18n();
  const { addProduct, updateProduct, nextIndex, findProduct } = useStore();
  const existing = mode === "edit" && productId ? findProduct(productId) : undefined;
  const [draft, setDraft] = useState<Product>(() =>
    existing
      ? { ...existing, sizeStock: getProductSizeStock(existing) }
      : blankProduct(nextIndex()),
  );
  const [detailsText, setDetailsText] = useState<string>(() =>
    existing ? existing.details.join("\n") : "",
  );
  const [uniformQty, setUniformQty] = useState(8);
  const [error, setError] = useState(false);

  const deptOptions: Department[] = ["men", "women"];
  const seasonOptions: Season[] = ["summer", "winter"];
  const kindOptions: Kind[] = ["tee", "hoodie", "bomber", "coat", "zip"];

  const currentSizeMap = getProductSizeStock(draft);
  const totalQty = Object.values(currentSizeMap).reduce((s, n) => s + n, 0);

  function patch(next: Partial<Product>) {
    setDraft((prev) => ({ ...prev, ...next }));
  }

  function setSizeStockVal(size: string, val: number) {
    const clean = Math.max(0, Math.floor(val));
    setDraft((prev) => {
      const nextMap = { ...getProductSizeStock(prev), [size]: clean };
      const stock = Object.values(nextMap).reduce((s, n) => s + n, 0);
      return { ...prev, sizeStock: nextMap, stock };
    });
  }

  function applyUniformSizes() {
    const clean = Math.max(0, Math.floor(uniformQty));
    setDraft((prev) => {
      const nextMap: Record<string, number> = {};
      for (const s of prev.sizes) nextMap[s] = clean;
      return { ...prev, sizeStock: nextMap, stock: clean * prev.sizes.length };
    });
  }

  function toggleColor(color: ColorOption) {
    setDraft((prev) => {
      const has = prev.colors.some((c) => c.id === color.id);
      const colors = has ? prev.colors.filter((c) => c.id !== color.id) : [...prev.colors, color];
      const defaultColor = colors.some((c) => c.id === prev.defaultColor)
        ? prev.defaultColor
        : colors[0]?.id ?? prev.defaultColor;
      return { ...prev, colors, defaultColor };
    });
  }

  function toggleSize(size: string) {
    setDraft((prev) => {
      const nextSizes = prev.sizes.includes(size)
        ? prev.sizes.filter((s) => s !== size)
        : [...prev.sizes, size].sort((a, b) => ALL_SIZES.indexOf(a) - ALL_SIZES.indexOf(b));
      const nextMap: Record<string, number> = {};
      for (const s of nextSizes) {
        nextMap[s] = prev.sizeStock?.[s] ?? 5;
      }
      return { ...prev, sizes: nextSizes, sizeStock: nextMap };
    });
  }

  function save(e: FormEvent) {
    e.preventDefault();
    const price = Number(draft.price);
    if (
      !draft.name.trim() ||
      !Number.isFinite(price) ||
      price <= 0 ||
      draft.colors.length === 0 ||
      draft.sizes.length === 0
    ) {
      setError(true);
      return;
    }
    const details = detailsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const type = KIND_TO_TYPE[draft.kind];
    const sizeStock = getProductSizeStock(draft);
    const stock = Object.values(sizeStock).reduce((s, n) => s + n, 0);

    if (mode === "create") {
      const id = `${slugify(draft.name)}-${Date.now().toString(36).slice(-4)}`;
      const sku = draft.sku.trim() || `ZN-04-${type.slice(0, 2).toUpperCase()}-${draft.index}`;
      addProduct({
        ...draft,
        id,
        sku,
        type,
        category: KIND_CATEGORY[draft.kind],
        height: KIND_HEIGHT[draft.kind],
        details,
        price,
        sizeStock,
        stock,
        color: PALETTE.find((c) => c.id === draft.defaultColor)?.name ?? draft.color,
      });
      onSaved(t("addedToast"));
    } else if (existing) {
      updateProduct(existing.id, {
        ...draft,
        id: existing.id,
        type,
        category: KIND_CATEGORY[draft.kind],
        height: KIND_HEIGHT[draft.kind],
        details,
        price,
        sizeStock,
        stock,
        color: PALETTE.find((c) => c.id === draft.defaultColor)?.name ?? draft.color,
      });
      onSaved(t("savedToast"));
    }
  }

  return (
    <div className="drawer-root">
      <button type="button" className="drawer-backdrop" aria-label={t("close")} onClick={onClose} />
      <aside
        className="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-label={mode === "create" ? t("newPiece") : t("editPiece")}
      >
        <header className="drawer-head">
          <div>
            <p className="kicker">
              {mode === "create" ? t("newPiece") : `${t("editPiece")} · ${draft.index}`}
            </p>
            <h2 className="drawer-title latin">{draft.name || "—"}</h2>
          </div>
          <button type="button" className="text-btn" onClick={onClose}>
            {t("close")}
          </button>
        </header>

        <form className="drawer-scroll" onSubmit={save}>
          <div className="form-grid">
            <label className="field-label">
              <span>{t("fieldEnName")}</span>
              <input
                className="field latin"
                value={draft.name}
                onChange={(e) => patch({ name: e.target.value })}
                placeholder="AUREUM TEE"
              />
            </label>
            <label className="field-label">
              <span>{t("fieldArName")}</span>
              <input
                className="field"
                value={draft.nameAr ?? ""}
                onChange={(e) => patch({ nameAr: e.target.value })}
                placeholder="تيشيرت أوريوم"
              />
            </label>
          </div>

          <div className="form-row-3">
            <label className="field-label">
              <span>{t("fieldPrice")}</span>
              <input
                className="field latin"
                type="number"
                min={0}
                step={50}
                value={draft.price}
                onChange={(e) => patch({ price: Number(e.target.value) })}
              />
            </label>
            <label className="field-label">
              <span>{t("fieldKind")}</span>
              <select
                className="field"
                value={draft.kind}
                onChange={(e) => patch({ kind: e.target.value as Kind })}
              >
                {kindOptions.map((kind) => (
                  <option key={kind} value={kind}>
                    {t(KIND_KEYS[kind])}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              <span>{t("fieldDept")}</span>
              <select
                className="field"
                value={draft.department}
                onChange={(e) => patch({ department: e.target.value as Department })}
              >
                {deptOptions.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept === "men" ? t("deptMenBadge") : t("deptWomenBadge")}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="form-row-3">
            <label className="field-label">
              <span>{t("fieldSeason")}</span>
              <select
                className="field"
                value={draft.season}
                onChange={(e) => patch({ season: e.target.value as Season })}
              >
                {seasonOptions.map((season) => (
                  <option key={season} value={season}>
                    {season === "summer" ? t("seasonSummerBadge") : t("seasonWinterBadge")}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              <span>SKU</span>
              <input
                className="field latin"
                value={draft.sku}
                onChange={(e) => patch({ sku: e.target.value })}
                placeholder="ZN-04-TE-01"
              />
            </label>
            <label className="field-label">
              <span>{t("fieldDefaultColor")}</span>
              <select
                className="field"
                value={draft.defaultColor}
                onChange={(e) => patch({ defaultColor: e.target.value })}
              >
                {draft.colors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/*Sizes + Per-Size Stock Quantities Block */}
          <div className="field-label">
            <span>{t("fieldSizes")}</span>
            <div className="size-pick-row">
              {ALL_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  className={`size-pick latin${draft.sizes.includes(size) ? " on" : ""}`}
                  aria-pressed={draft.sizes.includes(size)}
                  onClick={() => toggleSize(size)}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <div className="drawer-stock-box">
            <div className="dsb-head">
              <span className="kicker">{t("stockQuantitiesLabel")}</span>
              <strong className="latin">
                {t("totalStockLabel")}: {totalQty}
              </strong>
            </div>

            <div className="dsb-grid">
              {draft.sizes.map((sz) => {
                const q = currentSizeMap[sz] ?? 0;
                return (
                  <div key={sz} className="dsb-cell">
                    <span className="latin dsb-sz">{sz}</span>
                    <div className="psc-spin">
                      <button type="button" onClick={() => setSizeStockVal(sz, q - 1)}>
                        −
                      </button>
                      <input
                        type="number"
                        min={0}
                        className="latin"
                        value={q}
                        onChange={(e) => setSizeStockVal(sz, Number(e.target.value) || 0)}
                      />
                      <button type="button" onClick={() => setSizeStockVal(sz, q + 1)}>
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="dsb-uniform">
              <span>{t("fillAllSizesLabel")}:</span>
              <input
                type="number"
                min={0}
                className="wb-mini-input num latin"
                value={uniformQty}
                onChange={(e) => setUniformQty(Math.max(0, Number(e.target.value) || 0))}
              />
              <button type="button" className="row-btn" onClick={applyUniformSizes}>
                {t("applyQtyBtn")}
              </button>
            </div>
          </div>

          <div className="field-label">
            <span>{t("fieldColors")}</span>
            <div className="color-pick-row">
              {PALETTE.map((color) => {
                const on = draft.colors.some((c) => c.id === color.id);
                return (
                  <button
                    key={color.id}
                    type="button"
                    className={`color-pick${on ? " on" : ""}${
                      draft.defaultColor === color.id ? " is-default" : ""
                    }`}
                    title={color.name}
                    aria-pressed={on}
                    onClick={() => toggleColor(color)}
                  >
                    <i style={{ background: color.hex }} />
                  </button>
                );
              })}
            </div>
          </div>

          <label className="field-label">
            <span>{t("fieldBlurb")}</span>
            <input
              className="field latin"
              value={draft.blurb}
              onChange={(e) => patch({ blurb: e.target.value })}
            />
          </label>
          <label className="field-label">
            <span>{t("fieldBlurbAr")}</span>
            <input
              className="field"
              value={draft.blurbAr ?? ""}
              onChange={(e) => patch({ blurbAr: e.target.value })}
            />
          </label>
          <label className="field-label">
            <span>{t("fieldFabric")}</span>
            <textarea
              className="field"
              rows={3}
              value={draft.fabric}
              onChange={(e) => patch({ fabric: e.target.value })}
            />
          </label>
          <label className="field-label">
            <span>{t("fieldDetails")}</span>
            <textarea
              className="field"
              rows={3}
              value={detailsText}
              onChange={(e) => setDetailsText(e.target.value)}
            />
          </label>
          <div className="form-grid">
            <label className="field-label">
              <span>{t("fieldCare")}</span>
              <input
                className="field"
                value={draft.care}
                onChange={(e) => patch({ care: e.target.value })}
              />
            </label>
            <label className="field-label">
              <span>{t("fieldFit")}</span>
              <input
                className="field"
                value={draft.fit}
                onChange={(e) => patch({ fit: e.target.value })}
              />
            </label>
          </div>

          <div className="form-grid">
            <ImagePicker
              label={t("fieldFront")}
              value={draft.front}
              tint={draft.defaultColor}
              onChange={(v) => patch({ front: v })}
            />
            <ImagePicker
              label={t("fieldBack")}
              value={draft.back}
              tint={draft.defaultColor}
              onChange={(v) => patch({ back: v })}
            />
          </div>

          {error && <p className="fit-note warn">{t("requiredFields")}</p>}

          <div className="drawer-foot">
            <button type="submit" className="gold-btn solid wide">
              <span>{mode === "create" ? t("addPieceBtn") : t("saveChanges")}</span>
            </button>
            <button type="button" className="text-btn" onClick={onClose}>
              {t("cancel")}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

function ManualOrderDrawer({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const { t, lang } = useI18n();
  const { products, settings, placeOrder, confirmOrder } = useStore();
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [cityId, setCityId] = useState("cairo");
  const [address, setAddress] = useState("");
  const [payMethod, setPayMethod] = useState<PayMethodId>("cod");
  const [autoConfirm, setAutoConfirm] = useState(true);
  const [selectedProdId, setSelectedProdId] = useState(products[0]?.id ?? "");
  const [selectedSize, setSelectedSize] = useState("M");
  const [selectedColorId, setSelectedColorId] = useState(products[0]?.defaultColor ?? "noir");
  const [qty, setQty] = useState(1);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [err, setErr] = useState(false);

  const selectedProduct = products.find((p) => p.id === selectedProdId) ?? products[0];

  function addItemToDraft() {
    if (!selectedProduct) return;
    const col = findColor(selectedProduct, selectedColorId);
    const arCopy = piece(selectedProduct, "ar");
    setItems((prev) => [
      ...prev,
      {
        productId: selectedProduct.id,
        sku: selectedProduct.sku,
        name: selectedProduct.name,
        nameAr: arCopy.name,
        size: selectedSize,
        colorId: col.id,
        colorName: col.name,
        colorNameAr: col.nameAr,
        qty: Math.max(1, qty),
        price: selectedProduct.price,
        front: selectedProduct.front,
      },
    ]);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (customerName.trim().length < 2 || phone.trim().length < 8 || items.length === 0) {
      setErr(true);
      return;
    }
    const orderId = generateOrderId();
    const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
    const shippingFee = computeShippingFee(cityId, subtotal, settings);
    const cityLabel = t(CITIES.find((c) => c.id === cityId)?.key ?? "cityCairo");
    const payLabel = t(PAY_METHODS.find((m) => m.id === payMethod)?.key ?? "payCod");

    const order: Order = {
      id: orderId,
      waybillNo: generateWaybillNo(orderId),
      createdAt: new Date().toISOString(),
      status: "pending",
      stockDeducted: false,
      customerName: customerName.trim(),
      phone: phone.trim(),
      cityId,
      cityLabel,
      address: address.trim() || cityLabel,
      note: "",
      adminNote: "",
      courier: settings.defaultCourier,
      allowOpenPackage: settings.allowOpenPackageDefault,
      payMethod,
      payDetail: payLabel,
      isPaidPrepaid: payMethod !== "cod",
      items,
      subtotal,
      shippingFee,
      discount: 0,
      total: subtotal + shippingFee,
    };

    placeOrder(order);
    if (autoConfirm) {
      confirmOrder(orderId);
    }
    onCreated();
  }

  return (
    <div className="drawer-root">
      <button type="button" className="drawer-backdrop" aria-label={t("close")} onClick={onClose} />
      <aside className="drawer-panel" role="dialog" aria-modal="true" aria-label={t("newManualOrder")}>
        <header className="drawer-head">
          <div>
            <p className="kicker">{t("tabOrders")}</p>
            <h2 className="drawer-title">{t("newManualOrder")}</h2>
          </div>
          <button type="button" className="text-btn" onClick={onClose}>
            {t("close")}
          </button>
        </header>

        <form className="drawer-scroll" onSubmit={submit}>
          <div className="form-grid">
            <label className="field-label">
              <span>{t("name")}</span>
              <input
                className="field"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t("yourName")}
              />
            </label>
            <label className="field-label">
              <span>{t("mobile")}</span>
              <input
                className="field latin"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01xxxxxxxxx"
              />
            </label>
          </div>

          <div className="form-grid">
            <label className="field-label">
              <span>{t("city")}</span>
              <select className="field" value={cityId} onChange={(e) => setCityId(e.target.value)}>
                {CITIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {t(c.key)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              <span>{t("payMethod")}</span>
              <select
                className="field"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PayMethodId)}
              >
                {PAY_METHODS.map((pm) => (
                  <option key={pm.id} value={pm.id}>
                    {t(pm.key)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="field-label">
            <span>{t("addressField")}</span>
            <input
              className="field"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t("addressPlaceholder")}
            />
          </label>

          {/* Add Pieces to Manual Order */}
          <div className="drawer-stock-box">
            <span className="kicker">{t("selectProductLabel")}</span>
            <div className="form-grid">
              <select
                className="field"
                value={selectedProduct?.id ?? ""}
                onChange={(e) => {
                  const p = products.find((x) => x.id === e.target.value);
                  setSelectedProdId(e.target.value);
                  if (p) {
                    setSelectedColorId(p.defaultColor);
                    setSelectedSize(p.sizes[0] ?? "M");
                  }
                }}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {lang === "ar" ? piece(p, "ar").name : p.name} ({formatNumber(p.price)} EGP)
                  </option>
                ))}
              </select>

              <div className="manual-item-controls">
                <select
                  className="field latin"
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                >
                  {(selectedProduct?.sizes ?? ALL_SIZES).map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
                <select
                  className="field"
                  value={selectedColorId}
                  onChange={(e) => setSelectedColorId(e.target.value)}
                >
                  {(selectedProduct?.colors ?? PALETTE).map((col) => (
                    <option key={col.id} value={col.id}>
                      {lang === "ar" ? col.nameAr : col.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={20}
                  className="wb-mini-input num latin"
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                />
                <button type="button" className="row-btn" onClick={addItemToDraft}>
                  +
                </button>
              </div>
            </div>

            {items.length > 0 && (
              <ul className="receipt-list">
                {items.map((it, idx) => (
                  <li key={`${it.productId}-${idx}`}>
                    <span>
                      {lang === "ar" ? it.nameAr : it.name} ({it.size} · ×{it.qty})
                    </span>
                    <span>
                      <strong className="latin">{formatNumber(it.price * it.qty)}</strong>{" "}
                      <button
                        type="button"
                        className="remove"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        ✕
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <label className="wb-check-label">
            <input
              type="checkbox"
              checked={autoConfirm}
              onChange={(e) => setAutoConfirm(e.target.checked)}
            />
            <span>{t("confirmOrderAdminBtn")}</span>
          </label>

          {err && <p className="fit-note warn">{t("needContact")}</p>}

          <div className="drawer-foot">
            <button type="submit" className="gold-btn solid wide">
              <span>{t("newManualOrder")}</span>
            </button>
            <button type="button" className="text-btn" onClick={onClose}>
              {t("cancel")}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

function ImagePicker({
  label,
  value,
  tint,
  onChange,
}: {
  label: string;
  value: string;
  tint: string;
  onChange: (next: string) => void;
}) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [urlDraft, setUrlDraft] = useState("");
  const imgFilter = tint === "noir" ? "none" : `url(#cloth-${tint})`;

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      onChange(dataUrl);
    } catch {
      /* keep current image */
    }
    e.target.value = "";
  }

  return (
    <div className="field-label">
      <span>{label}</span>
      <div className="img-picker">
        <span className="img-preview">
          <img src={value} alt="" style={{ filter: imgFilter }} />
        </span>
        <div className="img-picker-tools">
          <div className="img-lib">
            {LIBRARY_IMAGES.map((path) => (
              <button
                key={path}
                type="button"
                className={`img-lib-btn${value === path ? " on" : ""}`}
                onClick={() => onChange(path)}
                aria-label={path}
              >
                <img src={path} alt="" />
              </button>
            ))}
          </div>
          <div className="img-actions">
            <button type="button" className="row-btn" onClick={() => fileRef.current?.click()}>
              {t("upload")}
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
          </div>
          <input
            className="field latin"
            placeholder={t("orUrl")}
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            onBlur={() => {
              if (urlDraft.trim()) onChange(urlDraft.trim());
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (urlDraft.trim()) onChange(urlDraft.trim());
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}


function ChangePasswordModal({
  expectedPin,
  onClose,
  onSaved,
}: {
  expectedPin: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { t } = useI18n();
  const { updateSettings } = useStore();
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorKey, setErrorKey] = useState<Key | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (currentPin.trim() !== expectedPin) {
      setErrorKey("errCurrentPassWrong");
      return;
    }
    if (newPin.trim().length < 4) {
      setErrorKey("errPassTooShort");
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setErrorKey("errPassMismatch");
      return;
    }
    updateSettings({ adminPin: newPin.trim() });
    onSaved(t("passwordChangedToast"));
  }

  return (
    <div className="drawer-root">
      <button type="button" className="drawer-backdrop" aria-label={t("close")} onClick={onClose} />
      <div className="pass-modal" role="dialog" aria-modal="true" aria-label={t("changePasswordTitle")}>
        <header className="drawer-head">
          <div className="pass-modal-brand">
            <FaLock className="pass-modal-icon" aria-hidden />
            <div>
              <p className="kicker">{t("securityTitle")}</p>
              <h2 className="drawer-title">{t("changePasswordTitle")}</h2>
            </div>
          </div>
          <button type="button" className="text-btn" onClick={onClose}>
            {t("close")}
          </button>
        </header>

        <form onSubmit={submit} className="pass-modal-form">
          <label className="field-label">
            <span>{t("currentPasswordLabel")}</span>
            <div className="pass-input-wrap">
              <input
                className="field latin"
                type={showCurrent ? "text" : "password"}
                autoComplete="current-password"
                value={currentPin}
                onChange={(e) => {
                  setCurrentPin(e.target.value);
                  setErrorKey(null);
                }}
                placeholder="••••"
                autoFocus
              />
              <button
                type="button"
                className="pass-eye-btn"
                onClick={() => setShowCurrent((v) => !v)}
                aria-label={showCurrent ? t("hidePassword") : t("showPassword")}
              >
                {showCurrent ? <FaEyeSlash aria-hidden /> : <FaEye aria-hidden />}
              </button>
            </div>
          </label>

          <label className="field-label">
            <span>{t("newPasswordLabel")}</span>
            <div className="pass-input-wrap">
              <input
                className="field latin"
                type={showNew ? "text" : "password"}
                autoComplete="new-password"
                value={newPin}
                onChange={(e) => {
                  setNewPin(e.target.value);
                  setErrorKey(null);
                }}
                placeholder="••••"
              />
              <button
                type="button"
                className="pass-eye-btn"
                onClick={() => setShowNew((v) => !v)}
                aria-label={showNew ? t("hidePassword") : t("showPassword")}
              >
                {showNew ? <FaEyeSlash aria-hidden /> : <FaEye aria-hidden />}
              </button>
            </div>
          </label>

          <label className="field-label">
            <span>{t("confirmNewPasswordLabel")}</span>
            <div className="pass-input-wrap">
              <input
                className="field latin"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPin}
                onChange={(e) => {
                  setConfirmPin(e.target.value);
                  setErrorKey(null);
                }}
                placeholder="••••"
              />
              <button
                type="button"
                className="pass-eye-btn"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? t("hidePassword") : t("showPassword")}
              >
                {showConfirm ? <FaEyeSlash aria-hidden /> : <FaEye aria-hidden />}
              </button>
            </div>
          </label>

          {errorKey && <p className="fit-note warn">{t(errorKey)}</p>}

          <div className="drawer-foot">
            <button type="submit" className="gold-btn solid wide">
              <span>{t("saveChanges")}</span>
            </button>
            <button type="button" className="text-btn" onClick={onClose}>
              {t("cancel")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
