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

      window.megamanNoteExists = noteExists;

      function renderMarkdown(md) {
        const parsed = parseFrontmatter(md);
        const bodyHtml = window.megamanRenderMarkdown
          ? window.megamanRenderMarkdown(parsed.body)
          : escHtml(parsed.body)
              .replace(/^### (.+)$/gm, "<h3>$1</h3>")
              .replace(/^## (.+)$/gm, "<h2>$1</h2>")
              .replace(/^# (.+)$/gm, "<h1>$1</h1>")
              .replace(/\\n/g, "<br>");
        return renderPropertiesBar(parsed.props) + bodyHtml;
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
          const isCollapsed = collapsedCats.has(cat.name);
          grp.className = "cat-group" + (isCollapsed ? " collapsed" : "");
          const listId = "cat-items-" + cat.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
          const hdr = document.createElement("button");
          hdr.type = "button";
          hdr.className = "cat-header";
          hdr.setAttribute("aria-expanded", String(!isCollapsed));
          hdr.setAttribute("aria-controls", listId);
          hdr.innerHTML =
            '<span class="cat-left"><span class="cat-dot" style="background:' + cat.color + '"></span>' +
            escHtml(cat.name) + '</span><span class="badge">' + items.length + '</span>';
          hdr.onclick = () => {
            if (collapsedCats.has(cat.name)) collapsedCats.delete(cat.name);
            else collapsedCats.add(cat.name);
            grp.classList.toggle("collapsed");
            hdr.setAttribute("aria-expanded", String(!collapsedCats.has(cat.name)));
          };
          const list = document.createElement("div");
          list.id = listId;
          list.className = "cat-items";
          for (const f of items) {
            const btn = document.createElement("button");
            btn.type = "button";
            const isActive = f.path === currentPath;
            btn.className = "tree-item" + (isActive ? " active" : "");
            if (isActive) btn.setAttribute("aria-current", "page");
            const title = cleanTitle(f.title || f.path);
            btn.innerHTML = '<span class="tree-title">' + escHtml(title) + '</span><span class="tree-path">' + escHtml(f.path) + '</span>';
            btn.onclick = () => openFile(f.path);
            list.appendChild(btn);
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
        connEl.innerHTML = "";
        const outboundTitle = document.createElement("div");
        outboundTitle.className = "section-title";
        outboundTitle.textContent = "Outbound Links";
        connEl.appendChild(outboundTitle);
        for (const l of links) {
          const rawLabel = typeof l === "string"
            ? l
            : String((l && (l.alias || l.title || l.target || l.filePath || l.path)) || "");
          const label = rawLabel.replace(/^\`+|\`+$/g, "").trim();
          const target = typeof l === "string"
            ? l
            : String((l && (l.target || l.filePath || l.path || l.alias || l.title)) || "");
          if (!label && !target) continue;
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "conn-item";
          btn.textContent = label || target;
          btn.onclick = () => openOrCreate(target.endsWith(".md") ? target : target + ".md", label || target);
          connEl.appendChild(btn);
        }
        const neighborsTitle = document.createElement("div");
        neighborsTitle.className = "section-title";
        neighborsTitle.textContent = "Semantic Neighbors (RAG)";
        connEl.appendChild(neighborsTitle);
        for (const n of neighbors) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "conn-item";
          btn.innerHTML = '<span class="conn-label">' + escHtml(n.chunk.heading || n.chunk.filePath) + '</span><span class="badge badge-score">score ' + Number(n.score).toFixed(2) + '</span>';
          btn.onclick = () => openFile(n.chunk.filePath);
          connEl.appendChild(btn);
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
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "search-item";
          btn.innerHTML = '<span class="search-item-row">' + escHtml(r.chunk.filePath) + ' <span class="badge badge-score">' + Number(r.score).toFixed(2) + '</span></span><span class="search-item-heading">' + escHtml(r.chunk.heading || "") + '</span>';
          btn.onclick = () => openFile(r.chunk.filePath);
          searchResultsEl.appendChild(btn);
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
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "conn-item";
          btn.innerHTML = '<span class="badge badge-high">' + escHtml(c.severity) + '</span> ' + escHtml(c.ruleA.file) + ':' + c.ruleA.line + ' vs ' + escHtml(c.ruleB.file) + ':' + c.ruleB.line;
          btn.onclick = () => openFile(c.ruleA.file);
          conflictsEl.appendChild(btn);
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
        e.preventDefault();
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
      window.megamanResolveNodePath = (nodeId) => {
        const norm = String(nodeId || "").trim().toLowerCase().replace(/\\.md$/, "");
        const match = files.find((f) => {
          const p = (f.path || "").toLowerCase().replace(/\\.md$/, "");
          const base = p.split("/").pop();
          const id = (f.id || "").toLowerCase();
          return id === norm || p === norm || base === norm;
        });
        return match ? match.path : "";
      };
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
