export function getAppScript(): string {
  return `
    (function () {
      const treeEl = document.getElementById("file-tree");
      const searchInput = document.getElementById("search-input");
      const searchResultsEl = document.getElementById("search-results");
      const editorEl = document.getElementById("editor");
      const previewEl = document.getElementById("preview");
      const activeFileEl = document.getElementById("active-file-label");
      const saveBtn = document.getElementById("save-btn");
      const reindexBtn = document.getElementById("reindex-btn");
      const connEl = document.getElementById("connections-list");
      const eventsEl = document.getElementById("events-list");
      const conflictsEl = document.getElementById("conflicts-list");

      let files = [];
      let currentPath = "";
      let searchTimer = null;

      function escHtml(s) {
        return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      }

      function renderMarkdown(md) {
        let html = escHtml(md);
        html = html.replace(/\`\`\`([\\s\\S]*?)\`\`\`/g, (_, code) => "<pre><code>" + code + "</code></pre>");
        html = html.replace(/\`([^\`]+)\`/g, "<code>$1</code>");
        html = html.replace(/^### (.+)$/gm, "<h3>$1</h3>");
        html = html.replace(/^## (.+)$/gm, "<h2>$1</h2>");
        html = html.replace(/^# (.+)$/gm, "<h1>$1</h1>");
        html = html.replace(/\\[\\[([^\\]]+)\\]\\]/g, (_, target) => {
          return '<span class="wikilink" data-wikilink="' + escHtml(target) + '">[[' + escHtml(target) + ']]</span>';
        });
        return html.replace(/\\n/g, "<br>");
      }

      async function loadTree() {
        const res = await fetch("/api/tree");
        const data = await res.json();
        files = data.files || [];
        renderTree();
      }

      function renderTree() {
        treeEl.innerHTML = "";
        for (const f of files) {
          const div = document.createElement("div");
          div.className = "tree-item" + (f.path === currentPath ? " active" : "");
          div.innerHTML = '<div>' + escHtml(f.title || f.path) + '</div><div class="badge">' + escHtml(f.path) + '</div>';
          div.onclick = () => openFile(f.path);
          treeEl.appendChild(div);
        }
      }

      async function openFile(filePath) {
        const res = await fetch("/api/file?path=" + encodeURIComponent(filePath));
        if (!res.ok) return false;
        const data = await res.json();
        currentPath = data.path;
        window.megamanActiveId = data.frontmatter?.id || filePath;
        activeFileEl.textContent = currentPath;
        editorEl.value = data.content || "";
        previewEl.innerHTML = renderMarkdown(editorEl.value);
        renderTree();
        renderConnections(data.links || [], data.neighbors || []);
        if (window.megamanReloadGraph) window.megamanReloadGraph();
        return true;
      }

      async function openOrCreate(filePath, title) {
        const ok = await openFile(filePath);
        if (ok) return;
        const res = await fetch("/api/file/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: filePath, title: title || filePath.replace(/\\.md$/, ""), type: "doc" }),
        });
        if (res.ok) {
          await loadTree();
          await openFile(filePath);
        }
      }

      function renderConnections(links, neighbors) {
        connEl.innerHTML = '<div class="section-title">Outbound Links</div>';
        for (const l of links) {
          const d = document.createElement("div");
          d.className = "conn-item";
          d.textContent = "[[" + l + "]]";
          d.onclick = () => openOrCreate(l.endsWith(".md") ? l : l + ".md", l);
          connEl.appendChild(d);
        }
        connEl.innerHTML += '<div class="section-title">Semantic Neighbors (RAG)</div>';
        for (const n of neighbors) {
          const d = document.createElement("div");
          d.className = "conn-item";
          d.innerHTML = '<div>' + escHtml(n.chunk.heading || n.chunk.filePath) + '</div><span class="badge badge-score">score ' + Number(n.score).toFixed(2) + '</span>';
          d.onclick = () => openFile(n.chunk.filePath);
          connEl.appendChild(d);
        }
      }

      async function saveCurrentFile() {
        if (!currentPath) return;
        await fetch("/api/file", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: currentPath, content: editorEl.value }),
        });
        await loadConflicts();
        if (window.megamanReloadGraph) window.megamanReloadGraph();
      }

      async function runSearch(q) {
        if (!q.trim()) {
          searchResultsEl.innerHTML = "";
          return;
        }
        const res = await fetch("/api/search?q=" + encodeURIComponent(q) + "&topK=8");
        const data = await res.json();
        searchResultsEl.innerHTML = "";
        for (const r of data.results || []) {
          const d = document.createElement("div");
          d.className = "search-item";
          d.innerHTML = '<div>' + escHtml(r.chunk.filePath) + ' <span class="badge badge-score">' + Number(r.score).toFixed(2) + '</span></div><div style="font-size:11px;color:#94A3B8">' + escHtml(r.chunk.heading || "") + '</div>';
          d.onclick = () => openFile(r.chunk.filePath);
          searchResultsEl.appendChild(d);
        }
      }

      async function loadConflicts() {
        const res = await fetch("/api/conflicts");
        const data = await res.json();
        conflictsEl.innerHTML = "";
        for (const c of data.conflicts || []) {
          const d = document.createElement("div");
          d.className = "conn-item";
          d.innerHTML = '<span class="badge badge-high">' + escHtml(c.severity) + '</span> ' + escHtml(c.ruleA.file) + ':' + c.ruleA.line + ' vs ' + escHtml(c.ruleB.file) + ':' + c.ruleB.line;
          d.onclick = () => openFile(c.ruleA.file);
          conflictsEl.appendChild(d);
        }
        if (!(data.conflicts || []).length) {
          conflictsEl.innerHTML = '<div class="badge">No rule conflicts detected</div>';
        }
      }

      function appendEvent(label, payload) {
        const d = document.createElement("div");
        d.className = "event-item";
        d.innerHTML = '<span class="badge">' + escHtml(label) + '</span> <span style="font-size:12px">' + escHtml(JSON.stringify(payload)) + '</span>';
        eventsEl.prepend(d);
      }

      editorEl.addEventListener("input", () => {
        previewEl.innerHTML = renderMarkdown(editorEl.value);
      });
      previewEl.addEventListener("click", (e) => {
        const t = e.target.closest("[data-wikilink]");
        if (!t) return;
        const link = t.getAttribute("data-wikilink");
        openOrCreate(link.endsWith(".md") ? link : link + ".md", link);
      });
      searchInput.addEventListener("input", () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => runSearch(searchInput.value), 180);
      });
      window.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          searchInput.focus();
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          saveCurrentFile();
        }
      });
      saveBtn.onclick = saveCurrentFile;
      reindexBtn.onclick = async () => {
        await fetch("/api/reindex", { method: "POST" });
        await loadTree();
        if (window.megamanReloadGraph) window.megamanReloadGraph();
      };

      document.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
          document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
          btn.classList.add("active");
          document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
        });
      });

      const es = new EventSource("/api/events");
      es.addEventListener("file-updated", (ev) => appendEvent("file-updated", JSON.parse(ev.data)));
      es.addEventListener("index-completed", (ev) => appendEvent("index-completed", JSON.parse(ev.data)));
      es.addEventListener("telemetry", (ev) => appendEvent("telemetry", JSON.parse(ev.data)));

      window.megamanOpenFile = openFile;
      window.megamanOpenOrCreate = openOrCreate;

      loadTree().then(() => {
        if (files.length > 0) openFile(files[0].path);
      });
      loadConflicts();
    })();
  `;
}
