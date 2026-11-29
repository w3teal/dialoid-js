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

export function render(nodes) {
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

  const dialogues = nodes.filter(
    (node) => node.type === "dialogue" || node.type === "dialogueGroup",
  );

  const html = dialogues
    .map((node, index) => {
      const id = escapeHTML(node.id || `d-${index}`);
      const speaker = `<div class="dialogue__speaker">${escapeHTML(node.speaker)}</div>`;

      const messages =
        node.type === "dialogue"
          ? `<div class="dialogue__message">${escapeHTML(node.message)}</div>`
          : node.message.children
              .map(
                (child) =>
                  `<div class="dialogue__message">${escapeHTML(child.content)}</div>`,
              )
              .join("");

      return `<div class="dialogue" data-id="${id}">${speaker}${messages}</div>`;
    })
    .join("");

  document.querySelector(".dialoid__dialogues").innerHTML = html;
  document.dispatchEvent(new CustomEvent("dialoid:rendered"));
}
