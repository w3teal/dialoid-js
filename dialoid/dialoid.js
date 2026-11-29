import { parser, parseConfig } from "./parser.js";
import { applyConfig, render } from "./render.js";

const configUrl = new URL("../scripts/config.dloid", import.meta.url);

const fetchText = async (url, name) => {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Could not load ${name}: ${response.status}`);
  }

  return response.text();
};

const loadScript = async (url, seen) => {
  if (seen.has(url.href)) return [];
  seen.add(url.href);

  const nodes = parser(await fetchText(url, url.pathname.split("/").pop()));
  const resolved = [];

  for (const node of nodes) {
    if (node.type === "import") {
      const imported = await loadScript(new URL(node.path, url), seen);
      resolved.push(...imported);
    } else {
      resolved.push(node);
    }
  }

  return resolved;
};

const config = parseConfig(await fetchText(configUrl, "config.dloid"));

if (!config.init) {
  throw new Error("config.dloid must define an init script");
}

applyConfig(config);

const nodes = await loadScript(new URL(config.init, configUrl), new Set());

await import("../plugins/index.js");
await render(nodes);
