// Types for the skill's editor. The JavaScript beside this file is the skill's own, untouched.
export interface EditorElement {
  id: string;
  kind: string;
  tag: string;
  text: string;
  path: { id: string; tag: string; kind: string }[];
  href: string | null;
  newTab: boolean;
  src: string | null;
  alt: string | null;
  hidden: boolean;
  style: Record<string, string>;
}

export interface EditorImage {
  id: string;
  type: "image" | "background";
  src?: string;
  url: string;
  alt?: string;
}

export interface EditorLink {
  id: string;
  url: string;
  text: string;
  event: string;
}

export interface EditorLayer {
  id: string;
  kind: string;
  tag: string;
  text: string;
  hidden: boolean;
  children: EditorLayer[];
}

export interface EditorHistory {
  undo: number;
  redo: number;
}

export class PageEditor {
  constructor(iframe: HTMLIFrameElement, options?: { locale?: string; baseHref?: string });
  readonly selected: Element | null;
  load(html: string): Promise<void>;
  on(name: "ready" | "change" | "select" | "history", fn: (value: unknown) => void): () => void;
  describe(element?: Element): EditorElement | null;
  getHtml(options?: { final?: boolean }): string;
  setText(text: string, element?: Element): void;
  setStyle(prop: string, value: string, device?: string, element?: Element): void;
  setLink(href: string, options?: { newTab?: boolean }, element?: Element): void;
  replaceImage(src: string, options?: { alt?: string; everywhere?: boolean; id?: string }): void;
  replaceColour(from: string, to: string): number;
  replaceVideo(source: string, element?: Element): void;
  colours(): { colour: string; uses: number }[];
  images(): EditorImage[];
  links(): EditorLink[];
  remove(element?: Element): void;
  duplicate(element?: Element): void;
  /** One step at a time: true when it actually moved. */
  move(direction: number, element?: Element): boolean;
  selectParent(): void;
  undo(): void;
  redo(): void;
  layers(depth?: number): EditorLayer[];
  videos(): { id: string; provider?: string; src: string; original: string; protected: boolean }[];
  missingImages(): { id: string; name?: string; width?: number; height?: number }[];
  insertBlock(kind: string, options?: { columns?: number; theme?: unknown }): void;
  getCustomCss(): string;
  setCustomCss(css: string): void;
  select(element: Element | string): void;
  byId(id: string): Element | null;
  resetStyle(prop?: string, element?: Element): void;
  getElementHtml(element?: Element): string;
  setElementHtml(html: string, element?: Element): boolean;
}
