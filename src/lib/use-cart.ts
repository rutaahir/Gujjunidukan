import { useStore } from "./store";

export function useCartGroups() {
  const cart = useStore((s) => s.cart);
  const catalogProducts = useStore((s) => s.catalogProducts);
  const findProduct = (id: string) => catalogProducts.find((p) => p.id === id);
  const groups: Record<string, typeof cart> = {};
  cart.forEach((c) => {
    const v = findProduct(c.id)?.vendorId ?? "x";
    (groups[v] ??= []).push(c);
  });
  const subtotal = cart.reduce((a, c) => a + (findProduct(c.id)?.price ?? 0) * c.qty, 0);
  return { cart, groups, subtotal, findProduct };
}
