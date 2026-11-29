const unescapeText = (value) => value.replace(/\\(.)/gs, "$1");

const parseDialogueLine = (line) => {
  const separatorPosition = line.indexOf("=>");

  return {
    speaker: line.slice(0, separatorPosition).trim(),
    message: line.slice(separatorPosition + 2).trim(),
  };
};

export const parseConfig = (text) => {
  const lines = text.trim().split("\n");
  if (lines[0]?.trim() !== "---") return {};

  const config = {};

  for (const line of lines.slice(1)) {
    const trimmed = line.trim();

    if (trimmed === "---") break;
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separatorPosition = trimmed.indexOf(":");
    if (separatorPosition === -1) continue;

    const key = trimmed.slice(0, separatorPosition).trim();
    config[key] = unescapeText(trimmed.slice(separatorPosition + 1).trim());
  }

  return config;
};

export const parser = (text) => {
  const lines = text.trim().split("\n");
  const nodes = [];
  let index = 0;
  let pendingId = null;

  while (index < lines.length) {
    const line = lines[index].trim();

    if (!line || line.startsWith("#")) {
      index++;
      continue;
    }

    if (line.startsWith("===") && line.endsWith("===")) {
      pendingId = line.slice(3, -3).trim();
      index++;
      continue;
    }

    if (line.startsWith("@import(") && line.endsWith(")")) {
      nodes.push({
        type: "import",
        path: unescapeText(line.slice("@import(".length, -1).trim()),
      });
      index++;
      continue;
    }

    const plugin = line.match(/^@([\w-]+)\((.*)\)$/s);
    if (plugin) {
      nodes.push({
        type: "plugin",
        name: plugin[1],
        args: unescapeText(plugin[2]),
      });
      index++;
      continue;
    }

    const dialogue = line.includes("=>") ? parseDialogueLine(line) : null;

    if (dialogue && dialogue.message === "::") {
      const children = [];
      let nextIndex = index + 1;

      while (nextIndex < lines.length && lines[nextIndex].trim() !== "::") {
        const content = lines[nextIndex].trim();

        if (content && !content.startsWith("#")) {
          children.push({ type: "text", content: unescapeText(content) });
        }

        nextIndex++;
      }

      if (nextIndex === lines.length) {
        throw new Error(`Unclosed dialogue group for ${dialogue.speaker}`);
      }

      nodes.push({
        type: "dialogueGroup",
        id: pendingId,
        speaker: unescapeText(dialogue.speaker),
        message: { children },
      });
      pendingId = null;

      index = nextIndex + 1;
    } else if (dialogue) {
      nodes.push({
        type: "dialogue",
        id: pendingId,
        speaker: unescapeText(dialogue.speaker),
        message: unescapeText(dialogue.message),
      });
      pendingId = null;

      index++;
    } else {
      nodes.push({
        type: "text",
        content: unescapeText(line),
      });

      index++;
    }
  }

  return nodes;
};
