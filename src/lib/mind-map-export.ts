import {
  branchPath,
  branchWidth,
  buildScene,
  MAP_BACKGROUND_HEX,
  MAP_FONT_FAMILY,
  MAP_TEXT_HEX,
  type SceneNode,
} from "./mind-map-layout";
import { drawIcon, ICON_GAP } from "./mind-map-icons";
import { measureWithCanvas, resetTextMeasurements } from "./mind-map-measure";
import type { MindMapContent } from "./mind-maps";

const MARGIN = 56;
const MAX_SIDE = 8000;
const MUTED_TEXT_HEX = "#75675f";

interface Header {
  title: string;
  subtitle: string;
}

function drawBox(ctx: CanvasRenderingContext2D, node: SceneNode) {
  if (node.shape === "none") return;
  ctx.beginPath();
  ctx.roundRect(node.x, node.y, node.width, node.height, node.radius);
  ctx.fillStyle = node.fill ?? MAP_BACKGROUND_HEX;
  ctx.fill();
  if (!node.fill) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = node.color;
    ctx.stroke();
  }
}

/** Draws the whole map, every branch open, on a canvas of its own. */
async function renderMap(content: MindMapContent, header?: Header): Promise<HTMLCanvasElement> {
  await Promise.all(
    [500, 600, 800].map((weight) => document.fonts.load(`${weight} 16px ${MAP_FONT_FAMILY}`)),
  ).catch(() => undefined);
  resetTextMeasurements();

  const scene = buildScene(content, measureWithCanvas, { expandAll: true });
  const headerHeight = header ? 84 : 0;
  const headerWidth = header
    ? Math.max(
        measureWithCanvas(header.title, 28, 800),
        measureWithCanvas(header.subtitle, 14, 500),
      )
    : 0;
  const width = Math.max(scene.bounds.width, headerWidth) + MARGIN * 2;
  const height = scene.bounds.height + headerHeight + MARGIN * 2;
  const scale = Math.min(2, MAX_SIDE / Math.max(width, height));

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");

  ctx.scale(scale, scale);
  ctx.fillStyle = MAP_BACKGROUND_HEX;
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = "middle";

  if (header) {
    ctx.fillStyle = MAP_TEXT_HEX;
    ctx.font = `800 28px ${MAP_FONT_FAMILY}`;
    ctx.fillText(header.title, MARGIN, MARGIN + 14);
    ctx.fillStyle = MUTED_TEXT_HEX;
    ctx.font = `500 14px ${MAP_FONT_FAMILY}`;
    ctx.fillText(header.subtitle, MARGIN, MARGIN + 46);
  }

  ctx.translate(
    MARGIN - scene.bounds.x + (width - MARGIN * 2 - scene.bounds.width) / 2,
    MARGIN + headerHeight - scene.bounds.y,
  );

  const byId = new Map(scene.nodes.map((node) => [node.id, node]));
  ctx.lineCap = "round";
  for (const node of scene.nodes) {
    const parent = node.parentId ? byId.get(node.parentId) : undefined;
    if (!parent) continue;
    ctx.strokeStyle = node.color;
    ctx.lineWidth = branchWidth(node.depth);
    ctx.stroke(
      new Path2D(
        branchPath(
          parent.x + parent.width,
          parent.y + parent.height / 2,
          node.x,
          node.y + node.height / 2,
        ),
      ),
    );
  }

  for (const node of scene.nodes) {
    drawBox(ctx, node);

    // An icon takes the left of the topic and pushes the text across, exactly as in the editor.
    const offset = node.icon ? node.iconSize + ICON_GAP : 0;
    if (node.icon) {
      drawIcon(
        ctx,
        node.icon,
        node.x + node.padX,
        node.y + (node.height - node.iconSize) / 2,
        node.iconSize,
        node.textColor,
      );
    }

    ctx.fillStyle = node.textColor;
    ctx.font = `${node.fontWeight} ${node.fontSize}px ${MAP_FONT_FAMILY}`;
    const centered = node.parentId === null;
    ctx.textAlign = centered ? "center" : "left";
    const textLeft = node.x + node.padX + offset;
    const textHeight = node.lines.length * node.lineHeight;
    node.lines.forEach((line, index) => {
      ctx.fillText(
        line,
        centered ? textLeft + (node.width - node.padX * 2 - offset) / 2 : textLeft,
        // Centre the block of lines, so an icon taller than the text does not push it off.
        node.y + (node.height - textHeight) / 2 + index * node.lineHeight + node.lineHeight / 2,
      );
    });
  }
  return canvas;
}

export function exportFileName(title: string, extension: string): string {
  const safe = title
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return `${safe || "SmartMind"}.${extension}`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Phones get the share sheet (with "Save to Files"); computers get a normal download. */
async function deliverFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  const touch = window.matchMedia("(pointer: coarse)").matches;
  if (touch && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  downloadBlob(blob, filename);
}

export async function exportMapAsPng(content: MindMapContent, title: string) {
  const canvas = await renderMap(content);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not create the image");
  await deliverFile(blob, exportFileName(title, "png"));
}

export async function exportMapAsPdf(content: MindMapContent, title: string, subtitle: string) {
  const canvas = await renderMap(content, { title, subtitle });
  const { jsPDF } = await import("jspdf");
  const landscape = canvas.width >= canvas.height;
  const pdf = new jsPDF({
    orientation: landscape ? "landscape" : "portrait",
    unit: "pt",
    format: "a4",
  });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const border = 24;
  const ratio = Math.min(
    (pageWidth - border * 2) / canvas.width,
    (pageHeight - border * 2) / canvas.height,
  );
  const drawWidth = canvas.width * ratio;
  const drawHeight = canvas.height * ratio;
  pdf.setProperties({ title });
  pdf.addImage(
    canvas.toDataURL("image/jpeg", 0.95),
    "JPEG",
    (pageWidth - drawWidth) / 2,
    border,
    drawWidth,
    drawHeight,
  );
  await deliverFile(pdf.output("blob"), exportFileName(title, "pdf"));
}
