import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { loadContact, saveContact, type ContactInfo } from "./contact";
import {
  baseProducts,
  getProductSizeStock,
  getProductTotalStock,
  type Product,
} from "./data";
import {
  baseSettings,
  loadOrders,
  loadSettings,
  recomputeOrderTotals,
  saveOrders,
  saveSettings,
  type Order,
  type OrderItem,
  type OrderStatus,
  type StoreSettings,
} from "./orders";

const STORAGE_KEY = "zenith-products";

function normalizeProductStock(product: Product): Product {
  const sizeStock = getProductSizeStock(product);
  const stock = Object.values(sizeStock).reduce((sum, n) => sum + n, 0);
  return { ...product, sizeStock, stock };
}

function isValidProduct(value: unknown): value is Product {
  if (!value || typeof value !== "object") return false;
  const p = value as Partial<Product>;
  return (
    typeof p.id === "string" &&
    typeof p.name === "string" &&
    typeof p.price === "number" &&
    typeof p.kind === "string" &&
    typeof p.front === "string" &&
    typeof p.back === "string" &&
    Array.isArray(p.colors) &&
    Array.isArray(p.sizes)
  );
}

function loadCatalog(): Product[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as unknown;
    if (!Array.isArray(raw) || raw.length === 0) {
      return baseProducts.map(normalizeProductStock);
    }
    const valid = raw.filter(isValidProduct).map(normalizeProductStock);
    return valid.length > 0 ? valid : baseProducts.map(normalizeProductStock);
  } catch {
    return baseProducts.map(normalizeProductStock);
  }
}

function applyOrderStockDelta(
  catalog: Product[],
  items: OrderItem[],
  direction: "deduct" | "restore",
): Product[] {
  const factor = direction === "deduct" ? -1 : 1;
  return catalog.map((product) => {
    const matching = items.filter((it) => it.productId === product.id);
    if (matching.length === 0) return product;
    const sizeStock = { ...getProductSizeStock(product) };
    for (const it of matching) {
      const current = sizeStock[it.size] ?? 0;
      sizeStock[it.size] = Math.max(0, current + factor * it.qty);
    }
    const stock = Object.values(sizeStock).reduce((sum, n) => sum + n, 0);
    return { ...product, sizeStock, stock };
  });
}

type StoreCtx = {
  products: Product[];
  orders: Order[];
  settings: StoreSettings;
  contact: ContactInfo;
  pendingOrdersCount: number;
  updateContact: (next: ContactInfo) => void;
  updateSettings: (patch: Partial<StoreSettings>) => void;
  resetSettings: () => void;
  findProduct: (id: string) => Product | undefined;
  addProduct: (product: Product) => void;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  removeProduct: (id: string) => void;
  setSizeQuantity: (productId: string, size: string, qty: number) => void;
  adjustSizeQuantity: (productId: string, size: string, delta: number) => void;
  setUniformProductStock: (productId: string, perSizeQty: number) => void;
  resetCatalog: () => void;
  replaceCatalog: (list: Product[]) => void;
  nextIndex: () => string;
  placeOrder: (order: Order) => void;
  confirmOrder: (orderId: string) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  updateOrder: (orderId: string, patch: Partial<Order>) => void;
  updateOrderItemQty: (orderId: string, itemIndex: number, nextQty: number) => void;
  deleteOrder: (orderId: string) => void;
};

const StoreContext = createContext<StoreCtx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>(loadCatalog);
  const [orders, setOrders] = useState<Order[]>(loadOrders);
  const [settings, setSettings] = useState<StoreSettings>(loadSettings);
  const [contact, setContact] = useState<ContactInfo>(loadContact);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
    } catch {
      /* storage may be full */
    }
  }, [products]);

  useEffect(() => {
    saveOrders(orders);
  }, [orders]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const value = useMemo<StoreCtx>(() => {
    const nextIndex = () => {
      const max = products.reduce((acc, p) => {
        const n = Number.parseInt(p.index, 10);
        return Number.isFinite(n) && n > acc ? n : acc;
      }, 0);
      return String(max + 1).padStart(2, "0");
    };

    const setOrderStatusInternal = (orderId: string, nextStatus: OrderStatus) => {
      setOrders((prevOrders) =>
        prevOrders.map((ord) => {
          if (ord.id !== orderId) return ord;
          const shouldDeduct =
            nextStatus === "confirmed" || nextStatus === "shipped" || nextStatus === "delivered";
          let stockDeducted = ord.stockDeducted;

          if (shouldDeduct && !ord.stockDeducted) {
            setProducts((cat) => applyOrderStockDelta(cat, ord.items, "deduct"));
            stockDeducted = true;
          } else if (!shouldDeduct && ord.stockDeducted) {
            setProducts((cat) => applyOrderStockDelta(cat, ord.items, "restore"));
            stockDeducted = false;
          }

          const now = new Date().toISOString();
          return {
            ...ord,
            status: nextStatus,
            stockDeducted,
            confirmedAt:
              nextStatus === "confirmed" && !ord.confirmedAt ? now : ord.confirmedAt,
            shippedAt: nextStatus === "shipped" && !ord.shippedAt ? now : ord.shippedAt,
            deliveredAt:
              nextStatus === "delivered" && !ord.deliveredAt ? now : ord.deliveredAt,
          };
        }),
      );
    };

    return {
      products,
      orders,
      settings,
      contact,
      pendingOrdersCount: orders.filter((o) => o.status === "pending").length,
      updateContact: (next) => {
        setContact(next);
        saveContact(next);
      },
      updateSettings: (patch) => setSettings((prev) => ({ ...prev, ...patch })),
      resetSettings: () => setSettings(baseSettings),
      findProduct: (id) => products.find((p) => p.id === id),
      addProduct: (product) => setProducts((prev) => [...prev, normalizeProductStock(product)]),
      updateProduct: (id, patch) =>
        setProducts((prev) =>
          prev.map((p) => (p.id === id ? normalizeProductStock({ ...p, ...patch, id }) : p)),
        ),
      removeProduct: (id) => setProducts((prev) => prev.filter((p) => p.id !== id)),
      setSizeQuantity: (productId, size, qty) =>
        setProducts((prev) =>
          prev.map((p) => {
            if (p.id !== productId) return p;
            const sizeStock = { ...getProductSizeStock(p), [size]: Math.max(0, Math.floor(qty)) };
            return { ...p, sizeStock, stock: getProductTotalStock({ ...p, sizeStock }) };
          }),
        ),
      adjustSizeQuantity: (productId, size, delta) =>
        setProducts((prev) =>
          prev.map((p) => {
            if (p.id !== productId) return p;
            const map = getProductSizeStock(p);
            const nextVal = Math.max(0, (map[size] ?? 0) + delta);
            const sizeStock = { ...map, [size]: nextVal };
            return { ...p, sizeStock, stock: getProductTotalStock({ ...p, sizeStock }) };
          }),
        ),
      setUniformProductStock: (productId, perSizeQty) =>
        setProducts((prev) =>
          prev.map((p) => {
            if (p.id !== productId) return p;
            const clean = Math.max(0, Math.floor(perSizeQty));
            const sizeStock: Record<string, number> = {};
            for (const s of p.sizes) sizeStock[s] = clean;
            return { ...p, sizeStock, stock: getProductTotalStock({ ...p, sizeStock }) };
          }),
        ),
      resetCatalog: () => setProducts(baseProducts.map(normalizeProductStock)),
      replaceCatalog: (list) => setProducts(list.map(normalizeProductStock)),
      nextIndex,
      placeOrder: (order) => setOrders((prev) => [recomputeOrderTotals(order), ...prev]),
      confirmOrder: (orderId) => setOrderStatusInternal(orderId, "confirmed"),
      updateOrderStatus: setOrderStatusInternal,
      updateOrder: (orderId, patch) =>
        setOrders((prev) =>
          prev.map((ord) => (ord.id === orderId ? recomputeOrderTotals({ ...ord, ...patch, id: orderId }) : ord)),
        ),
      updateOrderItemQty: (orderId, itemIndex, nextQty) => {
        setOrders((prev) =>
          prev.map((ord) => {
            if (ord.id !== orderId) return ord;
            const target = ord.items[itemIndex];
            if (!target) return ord;
            const clamped = Math.max(1, Math.min(50, Math.floor(nextQty)));
            const diff = clamped - target.qty;
            if (diff === 0) return ord;
            if (ord.stockDeducted) {
              setProducts((cat) =>
                applyOrderStockDelta(
                  cat,
                  [{ ...target, qty: Math.abs(diff) }],
                  diff > 0 ? "deduct" : "restore",
                ),
              );
            }
            const nextItems = ord.items.map((it, idx) =>
              idx === itemIndex ? { ...it, qty: clamped } : it,
            );
            return recomputeOrderTotals({ ...ord, items: nextItems });
          }),
        );
      },
      deleteOrder: (orderId) =>
        setOrders((prev) => {
          const target = prev.find((o) => o.id === orderId);
          if (target && target.stockDeducted && target.status !== "delivered") {
            setProducts((cat) => applyOrderStockDelta(cat, target.items, "restore"));
          }
          return prev.filter((o) => o.id !== orderId);
        }),
    };
  }, [products, orders, settings, contact]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
