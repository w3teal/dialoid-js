import { renderKeyframe, stageRatio } from "./render.js";

const api = "/dialoid/canvas/api";
const $ = (id) => document.getElementById(id);

const state = {
  projectName: "",
  project: null,
  keyframe: "",
  selected: -1,
  images: [],
};

const clamp = (value) => Math.max(0, Math.min(1, value));
const imageKey = (path) => path.split("/").pop().replace(/\.[^.]+$/, "");
const elements = () => state.project?.keyframes?.[state.keyframe] ?? [];

const setStatus = (text) => {
  $("status").textContent = text;
};

const request = async (path, options) => {
  const response = await fetch(`${api}${path}`, options);
  const data = await response.json();

  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
};

const run = (task) => task().catch((error) => setStatus(error.message));

const loadImages = async () => {
  state.images = await request("/images");
  $("prop-image").replaceChildren(
    ...state.images.map((path) => {
      const option = document.createElement("option");
      option.value = path;
      option.textContent = path;
      return option;
    }),
  );
};

const renderKeyframeOptions = () => {
  $("keyframe").replaceChildren(
    ...Object.keys(state.project.keyframes).map((name) => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      return option;
    }),
  );
};

const loadProject = async (name) => {
  const project = await request(`/projects/${encodeURIComponent(name)}`);

  project.images ??= {};
  project.keyframes ??= {};

  state.projectName = name;
  state.project = project;
  state.selected = -1;
  $("project").value = name;

  if (Object.keys(project.keyframes).length === 0) {
    project.keyframes.main = [];
  }

  renderKeyframeOptions();
  state.keyframe = Object.keys(project.keyframes)[0];
  $("keyframe").value = state.keyframe;
  render();
};

const loadProjects = async (preferred) => {
  const projects = await request("/projects");
  $("project").replaceChildren(
    ...projects.map((name) => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      return option;
    }),
  );

  const name = projects.includes(preferred) ? preferred : projects[0];
  if (!name) {
    setStatus("No projects yet");
    return;
  }

  await loadProject(name);
};

const renderElements = () => {
  $("elements").replaceChildren(
    ...elements().map((item, index) => {
      const entry = document.createElement("li");
      entry.textContent =
        item.text !== undefined ? `Text: ${item.text}` : `Image: ${item.image}`;
      entry.classList.toggle("selected", index === state.selected);
      entry.addEventListener("click", () => {
        state.selected = index;
        renderElements();
        renderProperties();
        renderHandle();
      });
      return entry;
    }),
  );
};

const renderProperties = () => {
  const item = elements()[state.selected];
  const disabled = !item;

  for (const property of ["x", "y", "width", "height"]) {
    $(`prop-${property}`).disabled = disabled;
  }
  $("prop-text").disabled = disabled;
  $("prop-image").disabled = disabled;

  if (!item) {
    $("image-row").hidden = true;
    $("text-row").hidden = true;
    return;
  }

  $("prop-x").value = item.x ?? 0;
  $("prop-y").value = item.y ?? 0;
  $("prop-width").value = item.width ?? 0;
  $("prop-height").value = item.height ?? 0;

  const isText = item.text !== undefined;
  $("image-row").hidden = isText;
  $("text-row").hidden = !isText;

  if (isText) {
    $("prop-text").value = item.text;
  } else {
    const path = state.project.images?.[item.image];
    $("prop-image").value =
      path && state.images.includes(path) ? path : (state.images[0] ?? "");
  }
};

const renderHandle = () => {
  const stage = $("stage");
  stage.querySelectorAll(".editor__handle").forEach((handle) => handle.remove());

  const item = elements()[state.selected];
  if (!item) return;

  const handle = document.createElement("div");
  handle.className = "editor__handle";
  handle.dataset.index = state.selected;
  handle.style.left = `${((item.x ?? 0) + (item.width ?? 0.2)) * 100}%`;
  handle.style.top = `${((item.y ?? 0) + (item.height ?? 0.05)) * 100}%`;
  stage.appendChild(handle);
};

const render = () => {
  if (!state.project) return;

  renderKeyframe($("stage"), state.project, state.keyframe);
  renderElements();
  renderProperties();
  renderHandle();
};

const addElement = (type) => {
  const list = elements();

  if (type === "image") {
    if (state.images.length === 0) {
      setStatus("No images available");
      return;
    }

    const path = state.images[0];
    const key = imageKey(path);
    state.project.images[key] = path;
    list.push({ image: key, x: 0, y: 0, width: 0.5, height: 0.5 });
  } else {
    list.push({ text: "New text", x: 0.1, y: 0.1, height: 0.05 });
  }

  state.selected = list.length - 1;
  render();
};

const deleteElement = () => {
  if (state.selected === -1) return;

  elements().splice(state.selected, 1);
  state.selected = -1;
  render();
};

const save = async () => {
  await request(`/projects/${encodeURIComponent(state.projectName)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state.project),
  });
  setStatus("Saved");
};

const newProject = async () => {
  const typedName = prompt("Project name (e.g. risa.json)");
  if (!typedName) return;

  const name = typedName.endsWith(".json") ? typedName : `${typedName}.json`;
  if (!/^[\w-]+\.json$/.test(name)) {
    setStatus("Invalid project name");
    return;
  }

  await request("/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  await loadProjects(name);
  setStatus("Created");
};

const newKeyframe = () => {
  const name = prompt("Keyframe name");
  if (!name || !/^[\w-]+$/.test(name)) {
    setStatus("Invalid keyframe name");
    return;
  }

  state.project.keyframes[name] = [];
  state.keyframe = name;
  state.selected = -1;
  renderKeyframeOptions();
  $("keyframe").value = name;
  render();
};

const setupStageEvents = () => {
  $("stage").addEventListener("pointerdown", (event) => {
    const stage = $("stage");
    const elementNodes = [...stage.children].filter((node) =>
      node.classList.contains("dialoid__canvas-element"),
    );
    const handle = event.target.closest(".editor__handle");
    const target = handle
      ? elementNodes[Number(handle.dataset.index)]
      : event.target.closest(".dialoid__canvas-element");
    const index = elementNodes.indexOf(target);

    if (index === -1) return;

    state.selected = index;
    renderElements();
    renderProperties();
    renderHandle();

    const item = elements()[index];
    const rect = stage.getBoundingClientRect();
    const mode = handle ? "resize" : "move";
    const start = {
      x: event.clientX,
      y: event.clientY,
      itemX: item.x ?? 0,
      itemY: item.y ?? 0,
      width: item.width ?? 0.2,
      height: item.height ?? 0.05,
    };

    const onMove = (moveEvent) => {
      const dx = (moveEvent.clientX - start.x) / rect.width;
      const dy = (moveEvent.clientY - start.y) / rect.height;

      if (mode === "resize") {
        if (item.text === undefined) {
          item.width = clamp(start.width + dx);
          item.height = clamp(start.height + dy);
          target.style.width = `${item.width * 100}%`;
          target.style.height = `${item.height * 100}%`;
        } else {
          item.height = clamp(start.height + dy);
          target.style.fontSize = `${item.height * stageRatio * 100}cqw`;
        }
      } else {
        item.x = clamp(start.itemX + dx);
        item.y = clamp(start.itemY + dy);
        target.style.left = `${item.x * 100}%`;
        target.style.top = `${item.y * 100}%`;
      }

      renderProperties();
      renderHandle();
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      render();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    event.preventDefault();
  });
};

const setupProperties = () => {
  const stageNodes = () => [
    ...$("stage").querySelectorAll(".dialoid__canvas-element"),
  ];

  for (const property of ["x", "y", "width", "height"]) {
    $(`prop-${property}`).addEventListener("input", (event) => {
      const item = elements()[state.selected];
      if (!item) return;

      item[property] = clamp(Number(event.target.value) || 0);

      const node = stageNodes()[state.selected];
      if (node) {
        if (property === "x") node.style.left = `${item.x * 100}%`;
        if (property === "y") node.style.top = `${item.y * 100}%`;
        if (property === "width" && item.text === undefined) {
          node.style.width = `${item.width * 100}%`;
        }
        if (property === "height") {
          if (item.text === undefined) {
            node.style.height = `${item.height * 100}%`;
          } else {
            node.style.fontSize = `${item.height * stageRatio * 100}cqw`;
          }
        }
      }

      renderHandle();
    });
  }

  $("prop-text").addEventListener("input", (event) => {
    const item = elements()[state.selected];
    if (!item) return;

    item.text = event.target.value;

    const node = stageNodes()[state.selected];
    if (node) node.textContent = item.text;

    renderElements();
  });

  $("prop-image").addEventListener("change", (event) => {
    const item = elements()[state.selected];
    if (!item || !event.target.value) return;

    const path = event.target.value;
    const key = imageKey(path);
    state.project.images[key] = path;
    item.image = key;
    render();
  });
};

const init = async () => {
  setupStageEvents();
  setupProperties();

  $("save").addEventListener("click", () => run(save));
  $("new-project").addEventListener("click", () => run(newProject));
  $("new-keyframe").addEventListener("click", newKeyframe);
  $("add-image").addEventListener("click", () => addElement("image"));
  $("add-text").addEventListener("click", () => addElement("text"));
  $("delete-element").addEventListener("click", deleteElement);
  $("project").addEventListener("change", (event) =>
    run(() => loadProject(event.target.value)),
  );
  $("keyframe").addEventListener("change", (event) => {
    state.keyframe = event.target.value;
    state.selected = -1;
    render();
  });

  await loadImages();
  await loadProjects();
};

run(init);
