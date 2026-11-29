const STAGE_SIZE = { width: 1280, height: 1080 };
export const stageRatio = STAGE_SIZE.height / STAGE_SIZE.width;

export const canvasAssetURL = (path) =>
  new URL(`../../assets/canvas/${path}`, import.meta.url).pathname;

const createElement = (item, project) => {
  const isText = item.text !== undefined;
  const node = document.createElement(isText ? "div" : "img");

  node.className = isText
    ? "dialoid__canvas-element"
    : "dialoid__canvas-element dialoid__canvas-image";
  node.style.left = `${(item.x ?? 0) * 100}%`;
  node.style.top = `${(item.y ?? 0) * 100}%`;

  if (isText) {
    node.textContent = item.text;
    const height = item.height ?? 0.05;
    node.style.fontSize = `${height * stageRatio * 100}cqw`;
  } else {
    if (item.width !== undefined) {
      node.style.width = `${item.width * 100}%`;
    }

    if (item.height !== undefined) {
      node.style.height = `${item.height * 100}%`;
    }

    const path = project.images?.[item.image];
    if (!path) {
      console.warn(`Canvas image not found: ${item.image}`);
      return node;
    }

    node.src = canvasAssetURL(path);
    node.alt = "";
  }

  return node;
};

export const renderKeyframe = (stage, project, name) => {
  const keyframe = project.keyframes?.[name];
  if (!keyframe) {
    console.warn(`Canvas keyframe not found: ${name}`);
    return;
  }

  stage.replaceChildren(...keyframe.map((item) => createElement(item, project)));
};
