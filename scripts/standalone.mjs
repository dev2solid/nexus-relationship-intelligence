import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const dist = new URL("../dist/", import.meta.url);
const output = process.argv[2] ?? fileURLToPath(new URL("nexus-demo.html", dist));
const index = await readFile(new URL("index.html", dist), "utf8");
const script = index.match(/<script type="module" crossorigin src="(\.\/assets\/[^"]+\.js)"><\/script>/);
const style = index.match(/<link rel="stylesheet" crossorigin href="(\.\/assets\/[^"]+\.css)">/);

if (!script || !style) throw new Error("Run npm run build before packaging the standalone demo.");

const [js, css] = await Promise.all([script[1], style[1]].map(path => readFile(new URL(path, dist), "utf8")));
const html = index
  .replace(script[0], () => '<script type="module">\n' + js.replace(/<\/script/gi, "<\\/script") + "\n</script>")
  .replace(style[0], () => "<style>\n" + css + "\n</style>");
await writeFile(output, html);
console.log("Wrote " + output);
