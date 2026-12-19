"use client";
/** Cart + auth + toasts, one provider. localStorage: nb_cart, nb_token, nb_customer (CONTRACT.md). */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AuthSession, CartItem, Combo, Customer, Product } from "@/lib/types";

type ToastType = "success" | "error" | "info";
interface Store {
  cart: CartItem[]; count: number; total: number;
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number, opts?: { open?: boolean; silent?: boolean }) => void;
  addProduct: (p: Product, quantity?: number, opts?: { open?: boolean; silent?: boolean }) => void;
  addCombo: (c: Combo, quantity?: number, opts?: { open?: boolean; silent?: boolean }) => void;
  setQty: (type: CartItem["type"], slug: string, quantity: number) => void;
  removeItem: (type: CartItem["type"], slug: string) => void;
  clearCart: () => void; qtyOf: (type: CartItem["type"], slug: string) => number;
  cartOpen: boolean; setCartOpen: (v: boolean) => void; openCart: () => void;
  customer: Customer | null; token: string | null; isLoggedIn: boolean;
  setSession: (s: AuthSession) => void; logout: () => void;
  toast: (message: string, type?: ToastType) => void;
  hydrated: boolean;
}
const Ctx = createContext<Store | null>(null);
export function useStore() { const s = useContext(Ctx); if (!s) throw new Error("useStore outside StoreProvider"); return s; }
export const useCart = useStore; export const useAuth = useStore; export const useToast = useStore;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<{ id: number; message: string; type: ToastType }[]>([]);
  const idRef = useRef(0);

  useEffect(() => {
    try {
      setCart(JSON.parse(localStorage.getItem("nb_cart") ?? "[]"));
      setToken(localStorage.getItem("nb_token"));
      setCustomer(JSON.parse(localStorage.getItem("nb_customer") ?? "null"));
    } catch { /* corrupted storage: start clean */ }
    setHydrated(true);
  }, []);
  useEffect(() => { if (hydrated) localStorage.setItem("nb_cart", JSON.stringify(cart)); }, [cart, hydrated]);

  const toast = useCallback((message: string, type: ToastType = "success") => {
    const id = ++idRef.current;
    setToasts(t => [...t.slice(-2), { id, message, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3200);
  }, []);

  const addItem: Store["addItem"] = useCallback((item, quantity = 1, opts = {}) => {
    setCart(c => {
      const hit = c.find(x => x.type === item.type && x.slug === item.slug);
      return hit
        ? c.map(x => (x === hit ? { ...x, quantity: x.quantity + quantity } : x))
        : [...c, { ...item, quantity }];
    });
    if (!opts.silent) toast(`Added to cart: ${item.title}`);
    if (opts.open) setCartOpen(true);
  }, [toast]);

  const value = useMemo<Store>(() => ({
    cart, hydrated, cartOpen, setCartOpen, openCart: () => setCartOpen(true),
    count: cart.reduce((n, i) => n + i.quantity, 0),
    total: cart.reduce((n, i) => n + i.price * i.quantity, 0),
    addItem,
    addProduct: (p, q, o) => addItem({ type: "product", slug: p.slug, title: p.title, price: p.price, image_path: p.image_path, category_slug: p.category_slug }, q, o),
    addCombo: (c, q, o) => addItem({ type: "combo", slug: c.slug, title: c.title, price: c.price, image_path: c.image_path, category_slug: c.category_slug }, q, o),
    setQty: (type, slug, quantity) => setCart(c => quantity <= 0
      ? c.filter(x => !(x.type === type && x.slug === slug))
      : c.map(x => (x.type === type && x.slug === slug ? { ...x, quantity } : x))),
    removeItem: (type, slug) => setCart(c => c.filter(x => !(x.type === type && x.slug === slug))),
    clearCart: () => setCart([]),
    qtyOf: (type, slug) => cart.find(x => x.type === type && x.slug === slug)?.quantity ?? 0,
    customer, token, isLoggedIn: !!token && !!customer,
    setSession: s => {
      localStorage.setItem("nb_token", s.token);
      localStorage.setItem("nb_customer", JSON.stringify(s.customer));
      setToken(s.token); setCustomer(s.customer);
    },
    logout: () => {
      localStorage.removeItem("nb_token"); localStorage.removeItem("nb_customer");
      setToken(null); setCustomer(null);
    },
    toast,
  }), [cart, hydrated, cartOpen, customer, token, addItem, toast]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="fixed right-4 top-[76px] z-[90] flex w-[min(340px,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={`nb-toast rounded-lg px-4 py-3 text-sm font-medium text-white shadow-pop ${t.type === "error" ? "bg-danger" : t.type === "info" ? "bg-brand" : "bg-success"}`}>
            {t.message}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
