const registry = new Map();

export const register = (name, plugin) => {
  if (registry.has(name)) console.warn(`Plugin already registered: ${name}`);
  registry.set(name, plugin);
};

export const get = (name) => registry.get(name);

document.addEventListener("dialoid:reveal", (event) => {
  const raw = event.target.dataset.pluginActions;
  if (!raw) return;

  let actions;
  try {
    actions = JSON.parse(raw);
  } catch {
    console.warn("Invalid plugin actions", raw);
    return;
  }

  for (const action of actions) {
    const plugin = get(action.name);
    if (!plugin) {
      console.warn(`Unknown plugin: ${action.name}`);
      continue;
    }

    plugin.onReveal?.(event.target, action);
  }
});
