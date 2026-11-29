import { get } from "./plugins.js";

export function applyConfig(config) {
  document.documentElement.dataset.init = config.init ?? "";

  if (config.name) {
    document.title = config.name;

    const title = document.querySelector(".dialoid__title");
    if (title) title.textContent = config.name;
  }

  const description = document.querySelector(".dialoid__description");
  const text = config.desc ?? config.description;
  if (description && text) description.textContent = text;
}

export async function render(nodes) {
  const escapeHTML = (value) =>
    String(value).replace(/[&<>"']/g, (char) => {
      const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };

      return entities[char];
    });

  const steps = [];
  let actions = [];

  for (const node of nodes) {
    if (node.type === "plugin") {
      actions.push({ name: node.name, args: node.args });
      continue;
    }

    if (node.type !== "dialogue" && node.type !== "dialogueGroup") continue;

    steps.push({ node, actions });
    actions = [];
  }

  for (const step of steps) {
    for (const action of step.actions) {
      const plugin = get(action.name);
      if (!plugin) {
        console.warn(`Unknown plugin: ${action.name}`);
        continue;
      }

      await plugin.load?.(action);
    }
  }

  const html = steps
    .map(({ node, actions }, index) => {
      const id = escapeHTML(node.id || `d-${index}`);
      const speaker = `<div class="dialogue__speaker">${escapeHTML(node.speaker)}</div>`;
      const attribute = actions.length
        ? ` data-plugin-actions="${escapeHTML(JSON.stringify(actions))}"`
        : "";

      const messageHTML = (content, isFirst) =>
        `<div class="dialogue__message"${isFirst ? attribute : ""}>${escapeHTML(content)}</div>`;

      const messages =
        node.type === "dialogue"
          ? messageHTML(node.message, true)
          : node.message.children
              .map((child, childIndex) =>
                messageHTML(child.content, childIndex === 0),
              )
              .join("");

      return `<div class="dialogue" data-id="${id}">${speaker}${messages}</div>`;
    })
    .join("");

  document.querySelector(".dialoid__dialogues").innerHTML = html;
  document.dispatchEvent(new CustomEvent("dialoid:rendered"));
}
