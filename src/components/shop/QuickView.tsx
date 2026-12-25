import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { MessageCircle, X } from "lucide-react";
import { toast } from "sonner";
import { discount, inr, type Product } from "@/lib/data";
import { resolveImg } from "@/lib/images";
import { useStore } from "@/lib/store";
import { Stars } from "./bits";

export function QuickView({ product, onClose }: { product: Product; onClose: () => void }) {
  return (
    <motion.div
      className="fixed inset-0 z-[80] grid place-items-center bg-navy/50 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ scale: 0.92, y: 30 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 20 }}
        transition={{ type: "spring", damping: 24 }}
        className="relative grid w-full max-w-3xl overflow-hidden rounded-3xl bg-card shadow-luxe md:grid-cols-2"
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full bg-muted"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="bg-[#faf6ef] p-6 dark:bg-[#f4efe6]">
          <img
            src={resolveImg(product.image)}
            alt={product.name}
            className="h-full w-full object-contain mix-blend-multiply"
          />
        </div>
        <div className="p-7">
          <h3 className="font-display text-2xl text-foreground">{product.name}</h3>
          <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Stars value={product.rating} /> {product.reviews} reviews
          </div>
          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-2xl font-bold text-foreground">{inr(product.price)}</span>
            {product.mrp > product.price && (
              <>
                <span className="text-muted-foreground line-through">{inr(product.mrp)}</span>
                <span className="font-semibold text-sale">{discount(product)}% off</span>
              </>
            )}
          </div>
          <p className="mt-4 text-sm text-muted-foreground">{product.description}</p>
          <div className="mt-6 flex gap-3">
            {product.paymentModes?.includes("whatsapp") &&
            !product.paymentModes?.includes("online") &&
            !product.paymentModes?.includes("cod") ? (
              <Link
                to="/product/$id"
                params={{ id: product.id }}
                onClick={onClose}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#25D366] py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1fb857]"
              >
                <MessageCircle className="h-4 w-4" />
                Inquire on WhatsApp
              </Link>
            ) : (
              <button
                disabled={product.stock === 0}
                onClick={() => {
                  useStore.getState().add(product.id, 1, product.colors[0]);
                  toast.success("Added to bag");
                  onClose();
                }}
                className="flex-1 rounded-full bg-gold-gradient py-3 text-sm font-semibold text-gold-foreground shadow-gold disabled:opacity-50"
              >
                {product.stock === 0 ? "Sold out" : "Add to bag"}
              </button>
            )}
            <Link
              to="/product/$id"
              params={{ id: product.id }}
              className="rounded-full border border-border px-5 py-3 text-sm font-semibold"
            >
              Details
            </Link>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
