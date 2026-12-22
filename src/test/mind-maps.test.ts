import { describe, expect, it } from "vitest";

import { buildScene, estimateText, wrapText } from "@/lib/mind-map-layout";
import { exportFileName } from "@/lib/mind-map-export";
import {
  addChild,
  addSibling,
  buildPreview,
  childrenOf,
  createInitialContent,
  escapeLikePattern,
  MAX_LABEL_LENGTH,
  MAX_NODES,
  MAX_TITLE_LENGTH,
  mindMapContentSchema,
  mindMapTitleSchema,
  moveNode,
  parseStoredContent,
  removeSubtree,
  ROOT_NODE_ID,
  SHARE_TOKEN_PATTERN,
  updateNode,
  type MindMapContent,
} from "@/lib/mind-maps";

const topic = (id: string, parentId: string | null, order = 0) => ({
  id,
  parentId,
  order,
  label: id,
  collapsed: false,
  shape: "none" as const,
  fill: null,
  line: null,
});

function sample(): MindMapContent {
  let content = createInitialContent("Plano");
  content = addChild(content, ROOT_NODE_ID, "a", "A");
  content = addChild(content, ROOT_NODE_ID, "b", "B");
  content = addChild(content, "a", "a1", "A1");
  content = addChild(content, "a", "a2", "A2");
  return content;
}

const labels = (content: MindMapContent, parentId: string) =>
  childrenOf(content, parentId).map((node) => node.id);

describe("mind map content rules", () => {
  it("starts a new map with a single central topic named after the map", () => {
    const content = createInitialContent("Plano");
    expect(content.nodes).toHaveLength(1);
    expect(content.nodes[0]).toMatchObject({ id: ROOT_NODE_ID, parentId: null, label: "Plano" });
    expect(mindMapContentSchema.safeParse(content).success).toBe(true);
  });

  it("rejects a map without a central topic or with two of them", () => {
    expect(mindMapContentSchema.safeParse({ version: 2, nodes: [] }).success).toBe(false);
    expect(
      mindMapContentSchema.safeParse({ version: 2, nodes: [topic("a", null), topic("b", null)] })
        .success,
    ).toBe(false);
  });

  it("rejects a topic under a missing topic, duplicate ids and loops", () => {
    expect(
      mindMapContentSchema.safeParse({ version: 2, nodes: [topic("r", null), topic("a", "x")] })
        .success,
    ).toBe(false);
    expect(
      mindMapContentSchema.safeParse({
        version: 2,
        nodes: [topic("r", null), topic("a", "r"), topic("a", "r")],
      }).success,
    ).toBe(false);
    expect(
      mindMapContentSchema.safeParse({
        version: 2,
        nodes: [topic("r", null), topic("a", "b"), topic("b", "a")],
      }).success,
    ).toBe(false);
  });

  it("limits the number of topics and the length of a topic text", () => {
    const tooMany = [
      topic("r", null),
      ...Array.from({ length: MAX_NODES }, (_, index) => topic(`n${index}`, "r", index)),
    ];
    expect(mindMapContentSchema.safeParse({ version: 2, nodes: tooMany }).success).toBe(false);
    expect(
      mindMapContentSchema.safeParse({
        version: 2,
        nodes: [{ ...topic("r", null), label: "x".repeat(MAX_LABEL_LENGTH + 1) }],
      }).success,
    ).toBe(false);
  });

  it("opens unreadable stored content as a fresh map with the map's name", () => {
    const content = parseStoredContent({ nodes: "broken" }, "Plano");
    expect(content.nodes.map((node) => node.label)).toEqual(["Plano"]);
  });
});

describe("maps saved by the previous editor", () => {
  it("keeps every text, turns links into branches and hangs loose ideas from the centre", () => {
    const converted = parseStoredContent({
      nodes: [
        { id: "root", x: 0, y: 0, label: "Início" },
        { id: "low", x: 300, y: 200, label: "Baixo" },
        { id: "high", x: 300, y: -200, label: "Cima" },
        { id: "deep", x: 600, y: 200, label: "Fundo" },
        { id: "loose", x: 900, y: 0, label: "Solta" },
      ],
      edges: [
        { id: "e1", source: "root", target: "low", sourceHandle: "right", targetHandle: "left" },
        { id: "e2", source: "high", target: "root", sourceHandle: "left", targetHandle: "right" },
        { id: "e3", source: "low", target: "deep", sourceHandle: "right", targetHandle: "left" },
      ],
    });
    expect(mindMapContentSchema.safeParse(converted).success).toBe(true);
    expect(converted.nodes.map((node) => node.label).sort()).toEqual(
      ["Baixo", "Cima", "Fundo", "Início", "Solta"].sort(),
    );
    expect(labels(converted, "root")).toEqual(["high", "loose", "low"]);
    expect(labels(converted, "low")).toEqual(["deep"]);
  });
});

describe("editing the tree", () => {
  it("adds a subtopic at the end and a sibling right below the selected topic", () => {
    let content = sample();
    content = addSibling(content, "a", "between", "Entre");
    expect(labels(content, ROOT_NODE_ID)).toEqual(["a", "between", "b"]);
    content = addSibling(content, ROOT_NODE_ID, "c", "C");
    expect(labels(content, ROOT_NODE_ID)).toEqual(["a", "between", "b", "c"]);
    expect(mindMapContentSchema.safeParse(content).success).toBe(true);
  });

  it("opens a collapsed topic when it receives a subtopic", () => {
    const collapsed = updateNode(sample(), "a", { collapsed: true });
    const next = addChild(collapsed, "a", "a3", "A3");
    expect(next.nodes.find((node) => node.id === "a")?.collapsed).toBe(false);
  });

  it("deletes a topic together with its subtopics but never the central topic", () => {
    const content = removeSubtree(sample(), "a");
    expect(content.nodes.map((node) => node.id).sort()).toEqual(["b", ROOT_NODE_ID].sort());
    expect(removeSubtree(content, ROOT_NODE_ID)).toBe(content);
  });

  it("moves a topic to another branch and reorders siblings", () => {
    let content = moveNode(sample(), "a2", "b", 0);
    expect(labels(content, "a")).toEqual(["a1"]);
    expect(labels(content, "b")).toEqual(["a2"]);
    content = moveNode(content, "b", ROOT_NODE_ID, 0);
    expect(labels(content, ROOT_NODE_ID)).toEqual(["b", "a"]);
    expect(mindMapContentSchema.safeParse(content).success).toBe(true);
  });

  it("never moves a topic into its own branch", () => {
    const content = sample();
    expect(moveNode(content, "a", "a1", 0)).toBe(content);
    expect(moveNode(content, ROOT_NODE_ID, "a", 0)).toBe(content);
  });

  it("stops adding topics at the limit", () => {
    let content = createInitialContent("Plano");
    for (let index = 0; index < MAX_NODES + 5; index += 1) {
      content = addChild(content, ROOT_NODE_ID, `n${index}`, "x");
    }
    expect(content.nodes).toHaveLength(MAX_NODES);
  });
});

describe("automatic arrangement", () => {
  it("places subtopics to the right of their topic without overlapping", () => {
    const scene = buildScene(sample(), estimateText);
    const byId = new Map(scene.nodes.map((node) => [node.id, node]));
    for (const node of scene.nodes) {
      const parent = node.parentId ? byId.get(node.parentId) : undefined;
      if (parent) expect(node.x).toBeGreaterThan(parent.x + parent.width);
    }
    for (const first of scene.nodes) {
      for (const second of scene.nodes) {
        if (first.id >= second.id) continue;
        const apart =
          first.x + first.width <= second.x ||
          second.x + second.width <= first.x ||
          first.y + first.height <= second.y ||
          second.y + second.height <= first.y;
        expect(apart).toBe(true);
      }
    }
  });

  it("keeps a topic at the vertical middle of its subtopics", () => {
    const scene = buildScene(sample(), estimateText);
    const middle = (id: string) => {
      const node = scene.nodes.find((item) => item.id === id);
      if (!node) throw new Error(`missing ${id}`);
      return node.y + node.height / 2;
    };
    expect(middle("a")).toBeCloseTo((middle("a1") + middle("a2")) / 2);
  });

  it("hides the subtopics of a collapsed topic and counts them, except in exports", () => {
    const content = updateNode(sample(), "a", { collapsed: true });
    const scene = buildScene(content, estimateText);
    expect(scene.nodes.map((node) => node.id).sort()).toEqual(["a", "b", ROOT_NODE_ID].sort());
    expect(scene.nodes.find((node) => node.id === "a")?.hiddenCount).toBe(2);
    expect(buildScene(content, estimateText, { expandAll: true }).nodes).toHaveLength(5);
  });

  it("breaks long texts, even a single endless word, so they stay inside the topic", () => {
    const measure = (value: string) => value.length * 10;
    const lines = wrapText(`ideia ${"g".repeat(60)} fim`, 200, measure);
    expect(lines.length).toBeGreaterThan(3);
    for (const line of lines) expect(measure(line)).toBeLessThanOrEqual(200);
    expect(lines.join("")).toBe(`ideia${"g".repeat(60)}fim`);
  });
});

describe("list miniature", () => {
  it("keeps a valid, smaller copy of a large map", () => {
    let content = createInitialContent("Plano");
    for (let index = 0; index < 120; index += 1) {
      content = addChild(
        content,
        index % 2 === 0 ? ROOT_NODE_ID : `n${index - 1}`,
        `n${index}`,
        "x",
      );
    }
    const preview = buildPreview(content);
    expect(preview.nodes.length).toBeLessThanOrEqual(40);
    expect(mindMapContentSchema.safeParse(preview).success).toBe(true);
  });
});

describe("public links and exported files", () => {
  it("accepts only link addresses with the exact generated format", () => {
    expect(SHARE_TOKEN_PATTERN.test("A".repeat(43))).toBe(true);
    expect(SHARE_TOKEN_PATTERN.test("A".repeat(42))).toBe(false);
    expect(SHARE_TOKEN_PATTERN.test(`${"A".repeat(42)}%`)).toBe(false);
  });

  it("names the exported file after the map, without characters a file cannot have", () => {
    expect(exportFileName("Plano: 2025/26?", "pdf")).toBe("Plano 2025 26.pdf");
    expect(exportFileName("   ", "png")).toBe("SmartMind.png");
  });
});

describe("mind map titles", () => {
  it("trims the title and rejects empty or oversized ones", () => {
    expect(mindMapTitleSchema.parse("  Projeto  ")).toBe("Projeto");
    expect(mindMapTitleSchema.safeParse("   ").success).toBe(false);
    expect(mindMapTitleSchema.safeParse("x".repeat(MAX_TITLE_LENGTH + 1)).success).toBe(false);
  });
});

describe("title search", () => {
  it("treats wildcard characters in the search text literally", () => {
    expect(escapeLikePattern("100%_a\\b")).toBe("100\\%\\_a\\\\b");
  });
});
