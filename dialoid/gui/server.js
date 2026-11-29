const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { writeBuild } = require("../build.js");

const root = path.resolve(__dirname, "../..");
const gamePage = path.join(root, "index.html");
const canvasDir = path.join(root, "assets/canvas");
const imageDir = path.join(canvasDir, "img");
const projectNamePattern = /^[\w-]+\.json$/;
const clients = new Set();
let reloadTimer = null;
let suppressReload = false;

const reloadScript = `<script>
  new EventSource("/dialoid/gui/events").addEventListener("reload", () => {
    window.dispatchEvent(new Event("dialoid:reload"));
    location.reload();
  });
</script>`;

const buildClientScript = `<script src="/dialoid/gui/build-client.js" data-dialoid-build-ui></script>`;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".dloid": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

const resolvePath = (pathname) => {
  try {
    const resolved = path.resolve(root, `.${decodeURIComponent(pathname)}`);

    if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
      return null;
    }

    return resolved;
  } catch {
    return null;
  }
};

const send = (res, status, body) => {
  res.writeHead(status);
  res.end(body);
};

const sendJSON = (res, status, data) => {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
};

const readBody = (req, limit = 1024 * 1024) =>
  new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > limit) reject(new Error("Body too large"));
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });

const injectReload = (html) => {
  const injected = html.replace(/<\/body>/i, () => `${reloadScript}</body>`);
  return injected === html ? `${html}${reloadScript}` : injected;
};

const injectBuildClient = (html) => {
  const injected = html.replace(
    /<\/body>/i,
    () => `${buildClientScript}</body>`,
  );
  return injected === html ? `${html}${buildClientScript}` : injected;
};

const serveFile = (res, filePath, url) => {
  fs.stat(filePath, (error, stats) => {
    if (error || !stats.isFile()) {
      send(res, 404, "Not found");
      return;
    }

    const headers = {
      "Content-Type":
        mimeTypes[path.extname(filePath)] ?? "application/octet-stream",
      "Cache-Control": "no-store",
    };

    if (path.extname(filePath) === ".html") {
      fs.readFile(filePath, "utf8", (readError, html) => {
        if (readError) {
          send(res, 500, "Could not read file");
          return;
        }

        let served = html;

        if (filePath === gamePage) {
          served = url?.searchParams.has("build")
            ? injectBuildClient(html)
            : injectReload(html);
        }

        res.writeHead(200, headers);
        res.end(served);
      });
      return;
    }

    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(res);
  });
};

const serveStatic = (res, pathname, url) => {
  const filePath = resolvePath(pathname);
  if (!filePath) {
    send(res, 403, "Forbidden");
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (!error && stats.isDirectory()) {
      serveFile(res, path.join(filePath, "index.html"), url);
      return;
    }

    serveFile(res, filePath, url);
  });
};

const handleEvents = (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.write(": connected\n\n");
  clients.add(res);
  req.on("close", () => clients.delete(res));
};

const notifyReload = () => {
  for (const client of clients) {
    client.write("event: reload\ndata: \n\n");
  }
};

const handleCanvasAPI = async (req, res, url) => {
  const pathname = url.pathname;

  if (pathname === "/dialoid/canvas/api/projects" && req.method === "GET") {
    const files = await fs.promises.readdir(canvasDir);
    sendJSON(
      res,
      200,
      files.filter((file) => file.endsWith(".json")).sort(),
    );
    return true;
  }

  if (pathname === "/dialoid/canvas/api/projects" && req.method === "POST") {
    const body = JSON.parse(await readBody(req));
    const name = body?.name;

    if (!projectNamePattern.test(name)) {
      sendJSON(res, 400, { error: "Invalid project name" });
      return true;
    }

    const target = path.join(canvasDir, name);
    if (fs.existsSync(target)) {
      sendJSON(res, 409, { error: "Project already exists" });
      return true;
    }

    await fs.promises.writeFile(
      target,
      JSON.stringify({ images: {}, keyframes: { main: [] } }, null, 2),
    );
    sendJSON(res, 201, { name });
    return true;
  }

  const projectMatch = pathname.match(
    /^\/dialoid\/canvas\/api\/projects\/([\w-]+\.json)$/,
  );
  if (projectMatch) {
    const name = projectMatch[1];
    const target = path.join(canvasDir, name);

    if (req.method === "GET") {
      try {
        const project = JSON.parse(await fs.promises.readFile(target, "utf8"));
        sendJSON(res, 200, project);
      } catch {
        sendJSON(res, 404, { error: "Project not found" });
      }
      return true;
    }

    if (req.method === "PUT") {
      let project;
      try {
        project = JSON.parse(await readBody(req));
      } catch {
        sendJSON(res, 400, { error: "Invalid JSON" });
        return true;
      }

      if (
        !project ||
        typeof project !== "object" ||
        !project.keyframes ||
        typeof project.keyframes !== "object"
      ) {
        sendJSON(res, 400, { error: "Invalid project" });
        return true;
      }

      await fs.promises.writeFile(target, JSON.stringify(project, null, 2));
      sendJSON(res, 200, { name });
      return true;
    }
  }

  if (pathname === "/dialoid/canvas/api/images" && req.method === "GET") {
    const files = await fs.promises.readdir(imageDir);
    const images = files
      .filter((file) => /\.(png|jpe?g|gif|webp|svg)$/i.test(file))
      .map((file) => `img/${file}`);
    sendJSON(res, 200, images.sort());
    return true;
  }

  return false;
};

const handleBuild = async (req, res) => {
  let body;

  try {
    body = JSON.parse(await readBody(req, 4 * 1024 * 1024));
  } catch {
    sendJSON(res, 400, { error: "Invalid build request" });
    return;
  }

  if (typeof body?.html !== "string" || !body.html.includes("dialoid__screen")) {
    sendJSON(res, 400, { error: "Invalid build HTML" });
    return;
  }

  suppressReload = true;

  try {
    writeBuild(body.html);
    sendJSON(res, 200, { ok: true });
  } catch (error) {
    sendJSON(res, 500, { error: error.message });
  } finally {
    setTimeout(() => {
      suppressReload = false;
    }, 500);
  }
};

fs.watch(root, { recursive: true }, () => {
  if (suppressReload) return;

  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(notifyReload, 100);
});

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (url.pathname === "/dialoid/gui/events") {
    handleEvents(req, res);
    return;
  }

  if (url.pathname === "/dialoid/gui/build" && req.method === "POST") {
    await handleBuild(req, res);
    return;
  }

  if (url.pathname.startsWith("/dialoid/canvas/api/")) {
    try {
      if (!(await handleCanvasAPI(req, res, url))) {
        sendJSON(res, 404, { error: "Not found" });
      }
    } catch (error) {
      sendJSON(res, 500, { error: error.message });
    }
    return;
  }

  serveStatic(res, url.pathname, url);
});

server.listen(3000, "127.0.0.1", () => {
  console.log("Dialoid GUI: http://127.0.0.1:3000/dialoid/gui/ (live reload on)");
});
