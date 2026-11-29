const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const distDir = path.join(root, "dist");

const cleanHTML = (html) =>
  html
    .replace(
      /<script[^>]*src=["'](?:\.\/|\/)?dialoid\/dialoid\.js["'][^>]*><\/script>\s*/gi,
      "",
    )
    .replace(
      /<script[^>]*src=["'](?:\.\/|\/)?dialoid\/gui\/build-client\.js["'][^>]*><\/script>\s*/gi,
      "",
    )
    .replace(
      /<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?EventSource\(["']\/dialoid\/gui\/events["']\)[\s\S]*?<\/script>/gi,
      "",
    )
    .replace(
      /((?:src|href)=["'])(?:https?:\/\/[^\/"']+)?\/assets\//gi,
      "$1assets/",
    )
    .replace(
      /<div[^>]*data-dialoid-build-ui[^>]*>[\s\S]*?<\/div>/gi,
      "",
    );

const copyDir = (source, target) => {
  fs.mkdirSync(target, { recursive: true });

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(target, entry.name);

    if (entry.isDirectory()) {
      copyDir(from, to);
    } else {
      fs.copyFileSync(from, to);
    }
  }
};

const writeBuild = (html) => {
  if (typeof html !== "string" || !html.includes("dialoid__screen")) {
    throw new Error("Invalid build HTML");
  }

  fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(
    path.join(distDir, "index.html"),
    `${cleanHTML(html).trimEnd()}\n`,
  );
  fs.copyFileSync(path.join(root, "style.css"), path.join(distDir, "style.css"));
  fs.copyFileSync(path.join(root, "ui.js"), path.join(distDir, "ui.js"));
  copyDir(path.join(root, "assets"), path.join(distDir, "assets"));
};

module.exports = { writeBuild };
