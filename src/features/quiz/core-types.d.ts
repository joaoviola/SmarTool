/**
 * Declarações para o núcleo do quiz, que é JavaScript simples e vem da skill sem tipos.
 *
 * Escritas à mão e mantidas aqui, fora de `core/`, para uma actualização da skill poder
 * substituir essa pasta inteira sem levar estas com ela.
 */
declare module "*/core/client/builder.js" {
  export function mountBuilder(
    host: HTMLElement,
    options: Record<string, unknown>,
  ): { destroy: () => void; getFunnel: () => unknown; refresh?: () => void };
}

declare module "*/core/shared/schema.js" {
  export function newFunnel(t: unknown, name: string): Record<string, unknown>;
  export const CATALOG: Record<string, unknown>;
  export function preflight(funnel: unknown, t?: unknown): unknown;
}

declare module "*/core/shared/templates.js" {
  export const TEMPLATES: string[];
  export function fromTemplate(id: string, t: unknown): Record<string, unknown>;
  export function templateName(id: string, lang: string): string;
}

declare module "*/core/shared/shop-templates.js" {
  export const SHOP_TEMPLATES: string[];
  export function shopTemplate(id: string, k: unknown): Record<string, unknown>;
}

declare module "*/core/shared/i18n.js" {
  export function translator(preferred: string, extra?: Record<string, unknown>): unknown;
}

declare module "*/core/client/app.js" {
  export function mountQuizApp(
    host: HTMLElement,
    options: Record<string, unknown>,
  ): { destroy: () => void; setTheme: (theme: string) => void; home: () => void };
}

declare module "*/core/shared/publish.js" {
  export function buildPage(
    funnel: unknown,
    options: {
      runtimeUrl: string;
      collectUrl: string;
      couponUrl?: string;
      ownHosts?: string[];
      pageUrl?: string;
    },
  ): string;
  export function publicFunnel(funnel: unknown): unknown;
  export function embedCode(url: string, title?: string): string;
}

declare module "*/core/server/collect.js" {
  export function cleanEvent(funnel: unknown, event: unknown, now?: number): unknown;
}

declare module "*/core/site/runtime.js" {
  export function mountQuiz(
    host: HTMLElement,
    funnel: unknown,
    options: Record<string, unknown>,
  ): { destroy?: () => void };
}
