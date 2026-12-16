import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Header } from "@/components/shop/Header";
import { Footer } from "@/components/shop/Footer";
import { CartDrawer } from "@/components/shop/CartDrawer";
import { AuthModal } from "@/components/shop/AuthModal";
import { useStore } from "@/lib/store";
import { fetchCategoriesFn, fetchProductsFn, fetchVendorsFn } from "@/lib/api";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Gujju ni Dukan — Shop Beyond Limits" },
      {
        name: "description",
        content:
          "Gujju ni Dukan is a premium multi-vendor marketplace for fashion, electronics, home and beauty.",
      },
      { name: "author", content: "Gujju ni Dukan" },
      { property: "og:title", content: "Gujju ni Dukan — Shop Beyond Limits" },
      {
        property: "og:description",
        content: "A premium multi-vendor marketplace for fashion, electronics, home and beauty.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.jpg", type: "image/jpeg" },
      { rel: "apple-touch-icon", href: "/favicon.jpg" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400;1,500&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useEffect(() => {
    void useStore.persist.rehydrate();
    Promise.all([fetchProductsFn(), fetchVendorsFn(), fetchCategoriesFn()])
      .then(([prods, vends, cats]) => {
        useStore.getState().setCatalog(prods, vends);
        if (cats.length > 0) {
          useStore.getState().setCatalogCategories(
            cats.map((c) => ({
              id: c.id,
              name: c.name,
              image: c.image || "/src/assets/p/watch.jpg",
              commissionRate: c.commissionRate,
              displayOrder: c.displayOrder,
              productCount: c.productCount,
            })),
          );
        }
      })
      .catch(() => {});
  }, []);
  const isDash = useRouterState({
    select: (s) =>
      s.location.pathname.startsWith("/vendor-dashboard") ||
      s.location.pathname.startsWith("/admin"),
  });

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      {!isDash && <Header />}
      {!isDash && <CartDrawer />}
      <AuthModal />
      <main className="min-h-screen pb-20 md:pb-0">
        <Outlet />
      </main>
      {!isDash && <Footer />}
      {!isDash && (
        <button
          onClick={() =>
            toast("Gujju ni Dukan Concierge", {
              description: "Hi! A style advisor will reply within 2 minutes.",
            })
          }
          aria-label="Chat with us"
          className="fixed bottom-20 right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-navy text-pearl shadow-luxe transition hover:scale-110 md:bottom-6"
        >
          <MessageCircle className="h-6 w-6" />
        </button>
      )}
      <Toaster position="top-center" />
    </QueryClientProvider>
  );
}
