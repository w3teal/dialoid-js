import { register } from "../../dialoid/plugins.js";
import { canvasAssetURL, renderKeyframe } from "./render.js";

const projects = new Map();

const parseTarget = (args) => {
  const [file, keyframe] = args.split("#");
  const name = file.trim();

  return {
    file: name.endsWith(".json") ? name : `${name}.json`,
    keyframe: keyframe?.trim(),
  };
};

const loadProject = async (file) => {
  if (!/^[\w.-]+\.json$/.test(file)) {
    throw new Error(`Invalid canvas project name: ${file}`);
  }

  if (!projects.has(file)) {
    const response = await fetch(canvasAssetURL(file));

    if (!response.ok) {
      throw new Error(`Could not load canvas project: ${file}`);
    }

    projects.set(file, await response.json());
  }

  return projects.get(file);
};

register("canvas", {
  async load({ args }) {
    const { file } = parseTarget(args);
    try {
      await loadProject(file);
    } catch (error) {
      console.warn(error.message);
    }
  },

  onReveal(_step, { args }) {
    const { file, keyframe } = parseTarget(args);
    const project = projects.get(file);
    const stage = document.querySelector(".dialoid__canvas");

    if (!project || !stage) {
      console.warn(`Canvas project not ready: ${file}`);
      return;
    }

    renderKeyframe(stage, project, keyframe);
  },
});
