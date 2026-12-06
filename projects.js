const PKG = (name, deps, dev) => JSON.stringify({ name, private: true, version: "0.0.0", type: "module", scripts: { dev: "vite", build: "vite build", preview: "vite preview" }, dependencies: deps, devDependencies: dev }, null, 2) + "\n";
window.PROJECTS = {
  react: { label: "React + Vite", desc: "Components, hooks, hot reload", files: {
    "package.json": PKG("react-app", { react: "^18.3.1", "react-dom": "^18.3.1" }, { "@vitejs/plugin-react": "^4.3.1", vite: "^5.4.0" }),
    "vite.config.js": `import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\n\nexport default defineConfig({ plugins: [react()] });\n`,
    "index.html": `<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>React app</title>\n  </head>\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/src/main.jsx"></script>\n  </body>\n</html>\n`,
    "src/main.jsx": `import React from "react";\nimport { createRoot } from "react-dom/client";\nimport App from "./App.jsx";\nimport "./App.css";\n\ncreateRoot(document.getElementById("root")).render(<App />);\n`,
    "src/App.jsx": `import { useState } from "react";\n\nexport default function App() {\n  const [count, setCount] = useState(0);\n  return (\n    <main className="card">\n      <h1>Hello from React</h1>\n      <p>Edit src/App.jsx and save.</p>\n      <button onClick={() => setCount(count + 1)}>Count is {count}</button>\n    </main>\n  );\n}\n`,
    "src/App.css": `body { margin: 0; font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; display: grid; place-items: center; min-height: 100vh; }\n.card { text-align: center; padding: 32px; }\nbutton { padding: 12px 20px; font-size: 16px; border: 0; border-radius: 10px; background: #6366f1; color: white; }\n`,
    ".gitignore": "node_modules\ndist\n" } },
  vue: { label: "Vue + Vite", desc: "Single-file components", files: {
    "package.json": PKG("vue-app", { vue: "^3.4.38" }, { "@vitejs/plugin-vue": "^5.1.0", vite: "^5.4.0" }),
    "vite.config.js": `import { defineConfig } from "vite";\nimport vue from "@vitejs/plugin-vue";\n\nexport default defineConfig({ plugins: [vue()] });\n`,
    "index.html": `<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>Vue app</title>\n  </head>\n  <body>\n    <div id="app"></div>\n    <script type="module" src="/src/main.js"></script>\n  </body>\n</html>\n`,
    "src/main.js": `import { createApp } from "vue";\nimport App from "./App.vue";\n\ncreateApp(App).mount("#app");\n`,
    "src/App.vue": `<script setup>\nimport { ref } from "vue";\nconst count = ref(0);\n</script>\n\n<template>\n  <main class="card">\n    <h1>Hello from Vue</h1>\n    <p>Edit src/App.vue and save.</p>\n    <button @click="count++">Count is {{ count }}</button>\n  </main>\n</template>\n\n<style>\nbody { margin: 0; font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; display: grid; place-items: center; min-height: 100vh; }\n.card { text-align: center; padding: 32px; }\nbutton { padding: 12px 20px; font-size: 16px; border: 0; border-radius: 10px; background: #10b981; color: white; }\n</style>\n`,
    ".gitignore": "node_modules\ndist\n" } },
  vanilla: { label: "JavaScript + Vite", desc: "Plain HTML, CSS, JS with hot reload", files: {
    "package.json": PKG("web-app", {}, { vite: "^5.4.0" }),
    "index.html": `<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>My site</title>\n    <link rel="stylesheet" href="/style.css" />\n  </head>\n  <body>\n    <h1>Hello, world</h1>\n    <button id="btn">Click me</button>\n    <p id="out"></p>\n    <script type="module" src="/main.js"></script>\n  </body>\n</html>\n`,
    "main.js": `let n = 0;\ndocument.getElementById("btn").onclick = () => {\n  n++;\n  document.getElementById("out").textContent = "Clicked " + n + " times";\n};\n`,
    "style.css": `body { font-family: system-ui, sans-serif; text-align: center; margin-top: 60px; }\nbutton { padding: 12px 20px; font-size: 16px; border: 0; border-radius: 10px; background: #4f46e5; color: white; }\n`,
    ".gitignore": "node_modules\ndist\n" } },
  static: { label: "Plain HTML (no install)", desc: "Instant preview, works in any browser", files: {
    "index.html": `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>My page</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Hello, world</h1>\n  <button id="btn">Click me</button>\n  <p id="out"></p>\n  <script src="script.js"></script>\n</body>\n</html>\n`,
    "style.css": `body { font-family: system-ui, sans-serif; text-align: center; margin-top: 60px; }\nbutton { padding: 12px 20px; font-size: 16px; border: 0; border-radius: 10px; background: #4f46e5; color: white; }\n`,
    "script.js": `let n = 0;\ndocument.getElementById("btn").onclick = () => {\n  n++;\n  document.getElementById("out").textContent = "Clicked " + n + " times";\n};\n` } }
};
