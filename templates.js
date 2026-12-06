window.TEMPLATES = {
  html: { name: "HTML + CSS + JS", files: {
"index.html": `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>My first page</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1>Hello, world 👋</h1>
  <p>Edit the files and press Run.</p>
  <button id="btn">Click me</button>
  <p id="out"></p>
  <script src="script.js"></script>
</body>
</html>
`,
"style.css": `body {
  font-family: system-ui, sans-serif;
  max-width: 480px;
  margin: 40px auto;
  padding: 0 16px;
  text-align: center;
}
button {
  padding: 12px 20px;
  font-size: 16px;
  border: 0;
  border-radius: 10px;
  background: #4f46e5;
  color: white;
}
`,
"script.js": `let count = 0;
document.getElementById("btn").addEventListener("click", () => {
  count++;
  document.getElementById("out").textContent = "Clicked " + count + " times";
  console.log("count is", count);
});
`}},
  react: { name: "React (no build needed)", files: {
"index.html": `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>React app</title>
  <link rel="stylesheet" href="style.css">
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
</head>
<body>
  <div id="root"></div>
  <script type="text/babel" src="app.jsx"></script>
</body>
</html>
`,
"app.jsx": `function App() {
  const [todos, setTodos] = React.useState(["Learn React"]);
  const [text, setText] = React.useState("");
  const add = () => {
    if (!text.trim()) return;
    setTodos([...todos, text]);
    setText("");
  };
  return (
    <div className="box">
      <h1>My todos</h1>
      <div className="row">
        <input value={text} onChange={e => setText(e.target.value)} placeholder="Add a task" />
        <button onClick={add}>Add</button>
      </div>
      <ul>{todos.map((t, i) => <li key={i}>{t}</li>)}</ul>
    </div>
  );
}
ReactDOM.createRoot(document.getElementById("root")).render(<App />);
`,
"style.css": `body { font-family: system-ui, sans-serif; background: #f1f5f9; margin: 0; }
.box { max-width: 420px; margin: 30px auto; padding: 20px; background: white; border-radius: 14px; }
.row { display: flex; gap: 8px; }
input { flex: 1; padding: 10px; font-size: 16px; }
button { padding: 10px 16px; border: 0; border-radius: 8px; background: #2563eb; color: white; }
`}},
  vue: { name: "Vue (no build needed)", files: {
"index.html": `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Vue app</title>
  <link rel="stylesheet" href="style.css">
  <script src="https://unpkg.com/vue@3/dist/vue.global.prod.js"></script>
</head>
<body>
  <div id="app">
    <h1>{{ title }}</h1>
    <button @click="count++">Count is {{ count }}</button>
  </div>
  <script src="app.js"></script>
</body>
</html>
`,
"app.js": `const { createApp, ref } = Vue;

createApp({
  setup() {
    const title = ref("Hello Vue");
    const count = ref(0);
    return { title, count };
  }
}).mount("#app");
`,
"style.css": `body { font-family: system-ui, sans-serif; text-align: center; margin-top: 40px; }
button { padding: 12px 20px; font-size: 16px; border: 0; border-radius: 10px; background: #10b981; color: white; }
`}}
};
