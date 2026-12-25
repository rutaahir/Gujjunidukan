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
import { Toaster } from "@/components/ui/sonner";
import { Header } from "@/components/shop/Header";
import { Footer } from "@/components/shop/Footer";
import { CartDrawer } from "@/components/shop/CartDrawer";
import { FlyToCartLayer } from "@/components/shop/FlyToCartLayer";
import { AuthModal } from "@/components/shop/AuthModal";
import { QuickMenu } from "@/components/shop/QuickMenu";
import { SnowfallOverlay } from "@/components/shop/SnowfallOverlay";
import { ScrollProgressBar } from "@/components/shop/bits";
import { useStore } from "@/lib/store";
import { fetchCategoriesFn, fetchProductsFn, fetchVendorsFn, getUserProfileFn } from "@/lib/api";
import { img, resolveImg } from "@/lib/images";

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
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", href: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { rel: "icon", href: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { rel: "icon", href: "/favicon-192x192.png", type: "image/png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      { rel: "manifest", href: "/site.webmanifest" },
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
        <script
          async
          src="https://www.googletagmanager.com/gtm.js?id=G-6EKESYVYW6"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-6EKESYVYW6');
            `,
          }}
        />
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
  const snowEnabled = useStore((s) => s.snowEnabled);
  const theme = useStore((s) => s.theme);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  useEffect(() => {
    void useStore.persist.rehydrate();
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel("gujju-snow-mode");
      ch.onmessage = (ev) => {
        if (typeof ev.data?.snowEnabled === "boolean") {
          useStore.setState({ snowEnabled: ev.data.snowEnabled });
        }
        if (typeof ev.data?.christmasEnabled === "boolean") {
          useStore.setState({ christmasEnabled: ev.data.christmasEnabled });
        }
      };
    } catch { }
    Promise.all([fetchProductsFn(), fetchVendorsFn(), fetchCategoriesFn()])
      .then(([prods, vends, cats]) => {
        useStore.getState().setCatalog(prods, vends);
        if (cats.length > 0) {
          useStore.getState().setCatalogCategories(
            cats.map((c) => ({
              id: c.id,
              name: c.name,
              image: resolveImg(c.image || img.watch),
              commissionRate: c.commissionRate,
              displayOrder: c.displayOrder,
              productCount: c.productCount,
            })),
          );
        }
      })
      .catch(() => { });
    const uid = useStore.getState().user?.id;
    if (uid && uid !== "usr_demo_01") {
      getUserProfileFn({ data: uid })
        .then((freshUser) => {
          if (freshUser) {
            useStore.getState().updateUser({ gujjuCash: freshUser.gujjuCash ?? 0 });
          }
        })
        .catch(() => {});
    }
    return () => {
      ch?.close();
    };
  }, []);
  const isDash = useRouterState({
    select: (s) =>
      s.location.pathname.startsWith("/vendor-dashboard") ||
      s.location.pathname.startsWith("/admin"),
  });

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      {!isDash && <ScrollProgressBar />}
      {!isDash && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="animate-aura absolute -left-32 top-20 h-96 w-96 rounded-full bg-[#e9c5a2]/20 blur-3xl" />
          <div className="animate-aura absolute -right-32 top-[42%] h-[28rem] w-[28rem] rounded-full bg-[#d4a34e]/15 blur-3xl [animation-delay:-6s]" />
        </div>
      )}
      {!isDash && <Header />}
      {!isDash && <SnowfallOverlay enabled={snowEnabled} />}
      {!isDash && <CartDrawer />}
      {!isDash && <FlyToCartLayer />}
      <AuthModal />
      <main className="min-h-screen pb-20 md:pb-0">
        <Outlet />
      </main>
      {!isDash && <Footer />}
      {!isDash && <QuickMenu />}
      <Toaster position="top-center" />
    </QueryClientProvider>
  );
}
