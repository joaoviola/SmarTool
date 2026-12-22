import { BrandMark } from "@/components/brand-logo";

/**
 * Shown while a route loads. The signed-in area is client-only (`ssr: false`), so without
 * this the browser painted an empty page for seconds on every entry and every reload.
 */
export function AppLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background"
    >
      <BrandMark className="size-12 animate-pulse" />
      <span className="sr-only">A carregar</span>
      <span aria-hidden="true" className="h-1 w-28 overflow-hidden rounded-full bg-secondary">
        <span className="block h-full w-1/2 animate-[loading-sweep_1.1s_ease-in-out_infinite] rounded-full bg-primary" />
      </span>
    </div>
  );
}
