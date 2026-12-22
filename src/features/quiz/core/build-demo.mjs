// Builds demo/index.html: the whole builder in one file, with invented data and nothing sent anywhere.
import { build } from "esbuild";
import { mkdir, writeFile, readFile, copyFile } from "node:fs/promises";
const out = await build({
  entryPoints: ["demo.js"],
  bundle: true,
  format: "iife",
  write: false,
  target: "es2022",
  charset: "utf8",
  legalComments: "none",
});
await build({
  entryPoints: ["site/entry.js"],
  bundle: true,
  minify: true,
  format: "esm",
  outfile: "demo/quiz.js",
  target: "es2022",
});
await mkdir("demo", { recursive: true });
await copyFile("demo-clip.mp4", "demo/clip.mp4");
await writeFile(
  "demo/index.html",
  (await readFile("demo.html", "utf8")).replace("/*APP*/", () =>
    out.outputFiles[0].text.replace(/<\/script/g, "<\\/script"),
  ),
);
