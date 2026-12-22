import { ICON_SHAPES, ICON_VIEWBOX, type MapIcon } from "@/lib/mind-map-icons";

/**
 * Draws a catalogue icon as inline SVG. The export canvas draws the same shapes
 * through drawIcon, so the editor and a downloaded PNG never disagree.
 */
export function TopicIcon({
  icon,
  size,
  className,
}: {
  icon: MapIcon;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${ICON_VIEWBOX} ${ICON_VIEWBOX}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {ICON_SHAPES[icon].map((shape, index) => {
        switch (shape.tag) {
          case "path":
            return <path key={index} d={shape.d} />;
          case "line":
            return <line key={index} x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2} />;
          case "circle":
            return <circle key={index} cx={shape.cx} cy={shape.cy} r={shape.r} />;
          case "rect":
            return (
              <rect
                key={index}
                x={shape.x}
                y={shape.y}
                width={shape.width}
                height={shape.height}
                rx={shape.rx}
              />
            );
        }
      })}
    </svg>
  );
}
