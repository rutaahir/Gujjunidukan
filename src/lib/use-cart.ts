import { getProduct } from "./data";
import { useStore } from "./store";

export function useCartGroups() {
  const cart = useStore((s) => s.cart);
  const groups: Record<string, typeof cart> = {};
  cart.forEach((c) => {
    const v = getProduct(c.id)?.vendorId ?? "x";
    (groups[v] ??= []).push(c);
  });
  const subtotal = cart.reduce((a, c) => a + (getProduct(c.id)?.price ?? 0) * c.qty, 0);
  return { cart, groups, subtotal };
}
