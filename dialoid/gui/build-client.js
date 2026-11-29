const buildUI = () => {
  let node = document.querySelector("[data-dialoid-build-ui]");

  if (!node) {
    node = document.createElement("div");
    node.dataset.dialoidBuildUi = "status";
    Object.assign(node.style, {
      position: "fixed",
      right: "1rem",
      bottom: "1rem",
      zIndex: "10",
      padding: "0.5rem 0.75rem",
      background: "#111",
      color: "#fff",
      border: "1px solid #555",
      font: "0.85rem system-ui, sans-serif",
    });
    document.body.appendChild(node);
  }

  return node;
};

const setStatus = (text) => {
  buildUI().textContent = text;
};

const canvasFrameId = (args) => {
  const [file, keyframe] = args.split("#");
  const name = file.trim().replace(/\.json$/, "");

  return `canvas-${name}-${keyframe?.trim() ?? ""}`;
};

const canvasActions = (message) => {
  if (!message?.dataset.pluginActions) return [];

  try {
    return JSON.parse(message.dataset.pluginActions)
      .filter((action) => action.name === "canvas" && action.args);
  } catch {
    return [];
  }
};

const captureFrames = () => {
  const stage = document.querySelector(".dialoid__canvas");
  if (!stage) return "";

  const original = stage.innerHTML;
  const frames = new Map();

  for (const message of document.querySelectorAll(".dialogue__message")) {
    for (const action of canvasActions(message)) {
      message.dispatchEvent(
        new CustomEvent("dialoid:reveal", { bubbles: true }),
      );
      frames.set(canvasFrameId(action.args), stage.innerHTML);
    }
  }

  stage.innerHTML = original;

  return [...frames]
    .map(
      ([id, html]) =>
        `<div class="dialoid__canvas-frame" data-keyframe="${id}" hidden>${html}</div>`,
    )
    .join("");
};

const waitForRender = () =>
  new Promise((resolve) => {
    if (document.querySelector(".dialogue__message")) {
      resolve();
      return;
    }

    document.addEventListener("dialoid:rendered", resolve, { once: true });
  });

const build = async () => {
  await waitForRender();

  const frames = captureFrames();
  const clone = document.documentElement.cloneNode(true);
  const stage = clone.querySelector(".dialoid__canvas");
  if (stage) stage.innerHTML = frames;

  clone.querySelectorAll("[data-dialoid-build-ui]").forEach((node) => {
    node.remove();
  });

  const response = await fetch("/dialoid/gui/build", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ html: `<!doctype html>\n${clone.outerHTML}` }),
  });
  const data = await response.json();

  if (!response.ok) throw new Error(data.error || "Build failed");

  setStatus("Built dist/index.html");
};

build().catch((error) => setStatus(`Build failed: ${error.message}`));
