import { estimateText, MAP_FONT_FAMILY, type MeasureText } from "./mind-map-layout";

const cache = new Map<string, number>();
let context: CanvasRenderingContext2D | null | undefined;

/** Measures text with the browser's real font, so topics are exactly as wide as their words. */
export const measureWithCanvas: MeasureText = (text, fontSize, fontWeight) => {
  if (typeof document === "undefined") return estimateText(text, fontSize, fontWeight);
  if (context === undefined) context = document.createElement("canvas").getContext("2d");
  if (!context) return estimateText(text, fontSize, fontWeight);
  const key = `${fontWeight}|${fontSize}|${text}`;
  const known = cache.get(key);
  if (known !== undefined) return known;
  context.font = `${fontWeight} ${fontSize}px ${MAP_FONT_FAMILY}`;
  const width = context.measureText(text).width;
  if (cache.size > 5000) cache.clear();
  cache.set(key, width);
  return width;
};

/** Widths measured before the web font arrived are wrong; forget them once it has loaded. */
export function resetTextMeasurements() {
  cache.clear();
}
