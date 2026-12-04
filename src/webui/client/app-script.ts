export function getAppScript(): string {
  return `
    (function () {
      const treeEl = document.getElementById("file-tree");
      const searchInput = document.getElementById("search-input");
      const searchResultsEl = document.getElementById("search-results");
      const editorSplitEl = document.getElementById("editor-split");
      const editorEl = document.getElementById("editor");
      const previewEl = document.getElementById("preview");
      const activeFileEl = document.getElementById("active-file-label");
      const statNotesEl = document.getElementById("stat-notes");
      const statLinksEl = document.getElementById("stat-links");
      const statConflictsEl = document.getElementById("stat-conflicts");
      const newNoteBtn = document.getElementById("new-note-btn");
      const saveBtn = document.getElementById("save-btn");
      const reindexBtn = document.getElementById("reindex-btn");
      const connEl = document.getElementById("connections-list");
      const eventsEl = document.getElementById("events-list");
      const conflictsEl = document.getElementById("conflicts-list");

      let files = [];
      let currentPath = "";
      let searchTimer = null;
      const collapsedCats = new Set();

      function escHtml(s) {
        return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      }

      function cleanTitle(raw) {
        return String(raw || "")
          .replace(/^#+\\s*/gm, "")
          .replace(/\\\\([_*\\\`])/g, "$1")
          .replace(/\\*\\*|__|\\\`/g, "")
          .trim();
      }

      function parseFrontmatter(md) {
        const normalized = String(md || "")
          .replace(/^\\uFEFF/, "")
          .replace(/\\r\\n|\\r/g, "\\n");
        const m = normalized.match(/^---\\n([\\s\\S]*?)\\n---(?:\\n|$)/);
        if (!m) return { props: {}, body: normalized };
        const props = {};
        for (const line of m[1].split("\\n")) {
          const idx = line.indexOf(":");
          if (idx <= 0) continue;
          const k = line.slice(0, idx).trim();
          const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
          if (k && v) props[k] = v;
        }
        return { props, body: normalized.slice(m[0].length) };
      }

      function noteExists(target) {
        const norm = String(target || "").trim().toLowerCase().replace(/\\.md$/, "");
        return files.some((f) => {
          const p = (f.path || "").toLowerCase().replace(/\\.md$/, "");
          const base = p.split("/").pop();
          const id = (f.id || "").toLowerCase();
          return p === norm || base === norm || id === norm;
        });
      }

      function renderPropertiesBar(props) {
        const keys = ["type", "priority", "status", "tags", "applies_to", "updated"];
        const chips = [];
        for (const k of keys) {
          if (!props[k]) continue;
          const val = String(props[k]);
          const isCrit = k === "priority" && val.toLowerCase() === "critical";
          chips.push(
            '<span class="prop-chip' + (isCrit ? " prop-critical" : "") + '">' +
              '<span class="prop-key">' + escHtml(k) + ':</span> ' + escHtml(val) +
            '</span>'
          );
        }
        if (!chips.length) return "";
        return '<div class="props-card"><span class="props-title">Properties</span>' + chips.join("") + '</div>';
      }

      function renderMarkdown(md) {
        const parsed = parseFrontmatter(md);
        let html = escHtml(parsed.body);
        html = html.replace(/\`\`\`([\\s\\S]*?)\`\`\`/g, (_, code) => "<pre><code>" + code + "</code></pre>");
        html = html.replace(/\`([^\`]+)\`/g, "<code>$1</code>");
        html = html.replace(/^### (.+)$/gm, "<h3>$1</h3>");
        html = html.replace(/^## (.+)$/gm, "<h2>$1</h2>");
        html = html.replace(/^# (.+)$/gm, "<h1>$1</h1>");
        html = html.replace(/\\[\\[([^\\]]+)\\]\\]/g, (_, rawTarget) => {
          const parts = rawTarget.split("|");
          const target = parts[0].trim();
          const label = (parts[1] || parts[0]).trim();
          const exists = noteExists(target);
          const cls = exists ? "wikilink" : "wikilink wikilink-ghost";
          const prefix = exists ? "" : "+ ";
          return '<span class="' + cls + '" data-wikilink="' + escHtml(target) + '">' + prefix + escHtml(label) + '</span>';
        });
        return renderPropertiesBar(parsed.props) + html.replace(/\\n/g, "<br>");
      }

      function categorizeFile(f) {
        const p = (f.path || "").toLowerCase();
        const t = (f.type || "").toLowerCase();
        if (t === "rule" || p.includes("rule") || p.includes("threat")) return "Rules";
        if (p.includes("module") || p.includes("rag") || p.includes("graph") || p.includes("webui")) return "Modules";
        if (t === "decision" || p.includes("decision") || p.includes("adr")) return "Decisions";
        if (t === "handoff" || p.includes("session") || p.includes("handover")) return "Sessions";
        return "Core & Docs";
      }

      const CAT_META = [
        { name: "Rules", color: "#a78bfa" },
        { name: "Modules", color: "#f59e0b" },
        { name: "Decisions", color: "#34d399" },
        { name: "Sessions", color: "#f87171" },
        { name: "Core & Docs", color: "#60a5fa" },
      ];

      async function loadTree() {
        const res = await fetch("/api/tree");
        const data = await res.json();
        files = data.files || [];
        if (statNotesEl) statNotesEl.textContent = files.length + " Notes";
        renderTree();
      }

      function renderTree() {
        treeEl.innerHTML = "";
        const groups = new Map(CAT_META.map((c) => [c.name, []]));
        for (const f of files) {
          const cat = categorizeFile(f);
          groups.get(cat).push(f);
        }
        for (const cat of CAT_META) {
          const items = groups.get(cat.name) || [];
          if (!items.length) continue;
          const grp = document.createElement("div");
          grp.className = "cat-group" + (collapsedCats.has(cat.name) ? " collapsed" : "");
          const hdr = document.createElement("div");
          hdr.className = "cat-header";
          hdr.innerHTML =
            '<span class="cat-left"><span class="cat-dot" style="background:' + cat.color + '"></span>' +
            escHtml(cat.name) + '</span><span class="badge">' + items.length + '</span>';
          hdr.onclick = () => {
            if (collapsedCats.has(cat.name)) collapsedCats.delete(cat.name);
            else collapsedCats.add(cat.name);
            grp.classList.toggle("collapsed");
          };
          const list = document.createElement("div");
          list.className = "cat-items";
          for (const f of items) {
            const div = document.createElement("div");
            div.className = "tree-item" + (f.path === currentPath ? " active" : "");
            const title = cleanTitle(f.title || f.path);
            div.innerHTML = '<div class="tree-title">' + escHtml(title) + '</div><div class="tree-path">' + escHtml(f.path) + '</div>';
            div.onclick = () => openFile(f.path);
            list.appendChild(div);
          }
          grp.appendChild(hdr);
          grp.appendChild(list);
          treeEl.appendChild(grp);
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
          const label = typeof l === "string"
            ? l
            : String((l && (l.alias || l.title || l.target || l.filePath || l.path)) || "");
          const target = typeof l === "string"
            ? l
            : String((l && (l.target || l.filePath || l.path || l.alias || l.title)) || "");
          if (!label && !target) continue;
          const d = document.createElement("div");
          d.className = "conn-item";
          d.textContent = label || target;
          d.onclick = () => openOrCreate(target.endsWith(".md") ? target : target + ".md", label || target);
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
          searchResultsEl.classList.remove("open");
          return;
        }
        const res = await fetch("/api/search?q=" + encodeURIComponent(q) + "&topK=8");
        const data = await res.json();
        searchResultsEl.innerHTML = "";
        searchResultsEl.classList.add("open");
        for (const r of data.results || []) {
          const d = document.createElement("div");
          d.className = "search-item";
          d.innerHTML = '<div>' + escHtml(r.chunk.filePath) + ' <span class="badge badge-score">' + Number(r.score).toFixed(2) + '</span></div><div style="font-size:11px;color:#9ca3af">' + escHtml(r.chunk.heading || "") + '</div>';
          d.onclick = () => openFile(r.chunk.filePath);
          searchResultsEl.appendChild(d);
        }
      }

      async function loadConflicts() {
        const res = await fetch("/api/conflicts");
        const data = await res.json();
        const list = data.conflicts || [];
        if (statConflictsEl) {
          statConflictsEl.textContent = list.length + " Conflicts";
          statConflictsEl.classList.toggle("has-conflicts", list.length > 0);
        }
        conflictsEl.innerHTML = "";
        for (const c of list) {
          const d = document.createElement("div");
          d.className = "conn-item";
          d.innerHTML = '<span class="badge badge-high">' + escHtml(c.severity) + '</span> ' + escHtml(c.ruleA.file) + ':' + c.ruleA.line + ' vs ' + escHtml(c.ruleB.file) + ':' + c.ruleB.line;
          d.onclick = () => openFile(c.ruleA.file);
          conflictsEl.appendChild(d);
        }
        if (!list.length) {
          conflictsEl.innerHTML = '<div class="badge">No rule conflicts detected</div>';
        }
      }

      function appendEvent(label, payload) {
        const d = document.createElement("div");
        d.className = "event-item";
        d.innerHTML = '<span class="badge">' + escHtml(label) + '</span> <span style="font-size:12px">' + escHtml(JSON.stringify(payload)) + '</span>';
        eventsEl.prepend(d);
      }

      function switchTab(tabName) {
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
        document.querySelectorAll(".tab-content").forEach((c) => c.classList.toggle("active", c.id === "tab-" + tabName));
      }

      document.querySelectorAll("#view-mode-group .seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll("#view-mode-group .seg-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          editorSplitEl.className = "editor-split mode-" + btn.dataset.mode;
        });
      });

      if (statConflictsEl) statConflictsEl.onclick = () => switchTab("inspector");
      if (newNoteBtn) {
        newNoteBtn.onclick = () => {
          const name = window.prompt("New note path (e.g. notes/my-note.md):");
          if (!name || !name.trim()) return;
          const clean = name.trim().endsWith(".md") ? name.trim() : name.trim() + ".md";
          openOrCreate(clean, clean.replace(/\\.md$/, "").split("/").pop());
        };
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
        btn.addEventListener("click", () => switchTab(btn.dataset.tab));
      });

      const es = new EventSource("/api/events");
      es.addEventListener("file-updated", (ev) => appendEvent("file-updated", JSON.parse(ev.data)));
      es.addEventListener("index-completed", (ev) => appendEvent("index-completed", JSON.parse(ev.data)));
      es.addEventListener("telemetry", (ev) => appendEvent("telemetry", JSON.parse(ev.data)));

      window.megamanOpenFile = openFile;
      window.megamanOpenOrCreate = openOrCreate;
      window.megamanUpdateLinkStat = (count) => {
        if (statLinksEl) statLinksEl.textContent = count + " Links";
      };

      loadTree().then(() => {
        if (files.length > 0) openFile(files[0].path);
      });
      loadConflicts();
    })();
  `;
}
