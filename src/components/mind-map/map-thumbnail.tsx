import { useMemo } from "react";

import { branchPath, buildScene, estimateText, MAP_BACKGROUND_HEX } from "@/lib/mind-map-layout";
import type { MindMapContent } from "@/lib/mind-maps";

/** A small drawing of the map's branches and colors; texts are too small to read, so they are left out. */
export function MapThumbnail({ content }: { content: MindMapContent }) {
  const scene = useMemo(() => buildScene(content, estimateText), [content]);
  const byId = useMemo(() => new Map(scene.nodes.map((node) => [node.id, node])), [scene]);
  const { bounds } = scene;
  const pad = Math.max(bounds.width, bounds.height) * 0.06 + 12;
  const stroke = Math.max(3, Math.max(bounds.width / 16, bounds.height / 9) / 22);

  return (
    <svg
      aria-hidden="true"
      className="size-full"
      viewBox={`${bounds.x - pad} ${bounds.y - pad} ${bounds.width + pad * 2} ${bounds.height + pad * 2}`}
      preserveAspectRatio="xMidYMid meet"
    >
      {scene.nodes.map((node) => {
        const parent = node.parentId ? byId.get(node.parentId) : undefined;
        if (!parent) return null;
        return (
          <path
            key={`line-${node.id}`}
            d={branchPath(
              parent.x + parent.width,
              parent.y + parent.height / 2,
              node.x,
              node.y + node.height / 2,
            )}
            fill="none"
            stroke={node.color}
            strokeWidth={stroke}
            strokeLinecap="round"
          />
        );
      })}
      {scene.nodes.map((node) => (
        <rect
          key={node.id}
          x={node.x}
          y={node.y + node.height * 0.12}
          width={node.width}
          height={node.height * 0.76}
          rx={Math.min(node.height * 0.38, 14)}
          fill={node.fill ?? MAP_BACKGROUND_HEX}
          stroke={node.fill ?? node.color}
          strokeWidth={stroke}
        />
      ))}
    </svg>
  );
}
