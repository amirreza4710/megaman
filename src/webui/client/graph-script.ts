export function getGraphScript(): string {
  return `
    (function () {
      const canvas = document.getElementById("graph-canvas");
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      let nodes = [];
      let edges = [];
      let localMode = false;
      let cam = { x: 0, y: 0, zoom: 1 };
      let dpr = window.devicePixelRatio || 1;
      let viewW = 300;
      let viewH = 300;
      let draggingNode = null;
      let panning = false;
      let lastMouse = { x: 0, y: 0 };
      let hoveredNode = null;
      let settleTicks = 0;

      const TYPE_COLORS = {
        critical: "#f87171",
        rule: "#a78bfa",
        module: "#f59e0b",
        handoff: "#f59e0b",
        doc: "#60a5fa",
        ghost: "#6b7280",
      };

      function isGhostNode(n) {
        return Boolean(n && (n.isGhost || n.ghost));
      }

      function nodeColor(n) {
        if (isGhostNode(n)) return TYPE_COLORS.ghost;
        if (n.priority === "critical") return TYPE_COLORS.critical;
        return TYPE_COLORS[n.type] || TYPE_COLORS.doc;
      }

      function resize() {
        const rect = canvas.parentElement.getBoundingClientRect();
        dpr = window.devicePixelRatio || 1;
        viewW = Math.max(220, rect.width);
        viewH = Math.max(220, rect.height - 34);
        canvas.width = Math.floor(viewW * dpr);
        canvas.height = Math.floor(viewH * dpr);
        canvas.style.width = viewW + "px";
        canvas.style.height = viewH + "px";
      }
      window.addEventListener("resize", resize);
      resize();

      function toWorld(sx, sy) {
        return {
          x: (sx - viewW / 2) / cam.zoom - cam.x,
          y: (sy - viewH / 2) / cam.zoom - cam.y,
        };
      }

      function fitToCanvas() {
        if (!nodes.length) return;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const n of nodes) {
          if (n.x < minX) minX = n.x;
          if (n.x > maxX) maxX = n.x;
          if (n.y < minY) minY = n.y;
          if (n.y > maxY) maxY = n.y;
        }
        const pad = 48;
        const bw = Math.max(60, maxX - minX);
        const bh = Math.max(60, maxY - minY);
        const zx = (viewW - pad * 2) / bw;
        const zy = (viewH - pad * 2) / bh;
        cam.zoom = Math.max(0.28, Math.min(1.6, Math.min(zx, zy)));
        cam.x = -(minX + maxX) / 2;
        cam.y = -(minY + maxY) / 2;
      }

      function tickPhysics() {
        const minPad = 52;
        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i];
          for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.max(1, Math.hypot(dx, dy));
            const repulse = 4400 / (dist * dist + 100);
            let fx = (dx / dist) * repulse;
            let fy = (dy / dist) * repulse;
            if (dist < minPad) {
              const push = (minPad - dist) * 0.25;
              fx += (dx / dist) * push;
              fy += (dy / dist) * push;
            }
            a.vx -= fx; a.vy -= fy;
            b.vx += fx; b.vy += fy;
          }
          a.vx += -a.x * 0.0018;
          a.vy += -a.y * 0.0018;
        }
        for (const e of edges) {
          const s = nodes.find((n) => n.id === e.source);
          const t = nodes.find((n) => n.id === e.target);
          if (!s || !t) continue;
          const dx = t.x - s.x;
          const dy = t.y - s.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const force = (dist - 125) * 0.014;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          s.vx += fx; s.vy += fy;
          t.vx -= fx; t.vy -= fy;
        }
        for (const n of nodes) {
          if (n === draggingNode) continue;
          n.vx *= 0.82; n.vy *= 0.82;
          n.x += n.vx; n.y += n.vy;
        }
        if (settleTicks > 0) {
          settleTicks--;
          if (settleTicks === 0) fitToCanvas();
        }
      }

      function drawArrow(sx, sy, tx, ty, rTarget, color) {
        const dx = tx - sx;
        const dy = ty - sy;
        const dist = Math.hypot(dx, dy);
        if (dist < rTarget + 6) return;
        const ux = dx / dist;
        const uy = dy / dist;
        const ex = tx - ux * (rTarget + 3);
        const ey = ty - uy * (rTarget + 3);
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        const aLen = 6 / cam.zoom;
        const angle = Math.atan2(uy, ux);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - aLen * Math.cos(angle - 0.42), ey - aLen * Math.sin(angle - 0.42));
        ctx.lineTo(ex - aLen * Math.cos(angle + 0.42), ey - aLen * Math.sin(angle + 0.42));
        ctx.closePath();
        ctx.fill();
      }

      function draw() {
        tickPhysics();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, viewW, viewH);
        ctx.save();
        ctx.translate(viewW / 2, viewH / 2);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(cam.x, cam.y);

        const connected = new Set();
        const focusId = hoveredNode ? hoveredNode.id : null;
        if (focusId) {
          connected.add(focusId);
          for (const e of edges) {
            if (e.source === focusId) connected.add(e.target);
            if (e.target === focusId) connected.add(e.source);
          }
        }

        for (const e of edges) {
          const s = nodes.find((n) => n.id === e.source);
          const t = nodes.find((n) => n.id === e.target);
          if (!s || !t) continue;
          const isLit = focusId && (s.id === focusId || t.id === focusId);
          const dim = focusId && !isLit;
          ctx.lineWidth = (isLit ? 1.8 : 1.3) / cam.zoom;
          const col = isLit ? "#a78bfa" : (dim ? "rgba(148,163,184,0.1)" : "rgba(148,163,184,0.38)");
          drawArrow(s.x, s.y, t.x, t.y, t.radius || 7, col);
        }

        const fontSize = Math.max(9, 11 / cam.zoom);
        ctx.font = fontSize + "px system-ui, sans-serif";
        ctx.textAlign = "center";

        for (const n of nodes) {
          const dim = focusId && !connected.has(n.id);
          const isActive = window.megamanActiveId && (n.id === window.megamanActiveId || n.filePath === window.megamanActiveId);
          const r = n.radius || 7;
          const col = nodeColor(n);
          ctx.globalAlpha = dim ? 0.22 : 1;

          if (isActive) {
            ctx.beginPath();
            ctx.arc(n.x, n.y, r + 4, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(167, 139, 250, 0.7)";
            ctx.lineWidth = 2 / cam.zoom;
            ctx.stroke();
          }

          ctx.beginPath();
          ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
          if (n.isGhost) {
            ctx.setLineDash([3 / cam.zoom, 3 / cam.zoom]);
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.5 / cam.zoom;
            ctx.stroke();
            ctx.setLineDash([]);
          } else {
            ctx.fillStyle = col;
            ctx.fill();
          }

          const label = (n.label || n.id).slice(0, 26);
          const tw = ctx.measureText(label).width;
          const padX = 4 / cam.zoom;
          const boxH = fontSize + 4 / cam.zoom;
          let ly = n.y + r + 14 / cam.zoom;
          if (!draw._placedLabels) draw._placedLabels = [];
          for (let attempt = 0; attempt < 4; attempt++) {
            const bx1 = n.x - tw / 2 - padX;
            const bx2 = n.x + tw / 2 + padX;
            const by1 = ly - fontSize + 1 / cam.zoom;
            const by2 = by1 + boxH;
            const hit = draw._placedLabels.some((b) => bx1 < b.x2 && bx2 > b.x1 && by1 < b.y2 && by2 > b.y1);
            if (!hit) {
              draw._placedLabels.push({ x1: bx1, y1: by1, x2: bx2, y2: by2 });
              break;
            }
            ly += boxH + 2 / cam.zoom;
          }
          ctx.fillStyle = "rgba(15, 17, 22, 0.78)";
          ctx.fillRect(n.x - tw / 2 - padX, ly - fontSize + 1 / cam.zoom, tw + padX * 2, boxH);
          ctx.fillStyle = "#e5e7eb";
          ctx.fillText(label, n.x, ly);
        }
        draw._placedLabels = [];
        ctx.restore();
        requestAnimationFrame(draw);
      }
      requestAnimationFrame(draw);

      canvas.addEventListener("mousedown", (e) => {
        const w = toWorld(e.offsetX, e.offsetY);
        const hit = nodes.find((n) => Math.hypot(n.x - w.x, n.y - w.y) < (n.radius || 8) + 6 / cam.zoom);
        if (hit) draggingNode = hit;
        else panning = true;
        lastMouse = { x: e.offsetX, y: e.offsetY };
      });

      canvas.addEventListener("mousemove", (e) => {
        const w = toWorld(e.offsetX, e.offsetY);
        hoveredNode = nodes.find((n) => Math.hypot(n.x - w.x, n.y - w.y) < (n.radius || 8) + 6 / cam.zoom) || null;
        if (draggingNode) {
          draggingNode.x = w.x;
          draggingNode.y = w.y;
        } else if (panning) {
          cam.x += (e.offsetX - lastMouse.x) / cam.zoom;
          cam.y += (e.offsetY - lastMouse.y) / cam.zoom;
        }
        lastMouse = { x: e.offsetX, y: e.offsetY };
      });

      window.addEventListener("mouseup", () => {
        draggingNode = null;
        panning = false;
      });

      canvas.addEventListener("dblclick", async (e) => {
        const w = toWorld(e.offsetX, e.offsetY);
        const hit = nodes.find((n) => Math.hypot(n.x - w.x, n.y - w.y) < (n.radius || 8) + 6 / cam.zoom);
        if (!hit) return;
        if (hit.isGhost && window.megamanOpenOrCreate) {
          await window.megamanOpenOrCreate(hit.id + ".md", hit.label || hit.id);
        } else if (hit.filePath && window.megamanOpenFile) {
          await window.megamanOpenFile(hit.filePath);
        }
      });

      canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        cam.zoom = Math.max(0.25, Math.min(3, cam.zoom * factor));
      }, { passive: false });

      async function openGraphNode(n) {
        if (!n) return;
        const label = n.label || n.title || n.id;
        if (isGhostNode(n)) {
          if (window.megamanOpenOrCreate) {
            const target = String(n.id || "").endsWith(".md") ? n.id : n.id + ".md";
            await window.megamanOpenOrCreate(target, label);
          }
          return;
        }
        const resolvedPath = n.filePath || (window.megamanResolveNodePath ? window.megamanResolveNodePath(n.id) : "");
        if (resolvedPath && window.megamanOpenFile) {
          await window.megamanOpenFile(resolvedPath);
        } else if (window.megamanOpenOrCreate) {
          const target = String(n.id || "").endsWith(".md") ? n.id : n.id + ".md";
          await window.megamanOpenOrCreate(target, label);
        }
      }

      function updateCanvasLabel() {
        const modeLabel = localMode ? "Local" : "Global";
        canvas.setAttribute(
          "aria-label",
          "2D Knowledge Graph (" + modeLabel + " mode, " + nodes.length + " nodes, " + edges.length + " edges)"
        );
      }

      function renderNodeList(deg) {
        const listEl = document.getElementById("graph-node-list");
        if (!listEl) return;
        listEl.innerHTML = "";
        if (!nodes.length) {
          const empty = document.createElement("div");
          empty.className = "badge";
          empty.textContent = "No graph nodes";
          listEl.appendChild(empty);
          return;
        }
        for (const n of nodes) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "conn-item graph-node-item";
          const label = n.label || n.title || n.id;
          const ghost = isGhostNode(n);
          const typeLabel = ghost ? "ghost" : (n.priority === "critical" ? "critical rule" : (n.type || "doc"));
          const count = typeof n.degree === "number" ? n.degree : (deg.get(n.id) || 0);

          const titleSpan = document.createElement("span");
          titleSpan.className = "graph-node-label";
          titleSpan.textContent = label;

          const metaSpan = document.createElement("span");
          metaSpan.className = "graph-node-meta";

          const typeBadge = document.createElement("span");
          typeBadge.className = "badge" + (ghost ? " badge-ghost" : "");
          typeBadge.textContent = typeLabel;

          const countBadge = document.createElement("span");
          countBadge.className = "badge badge-score";
          countBadge.textContent = count + (count === 1 ? " link" : " links");

          metaSpan.appendChild(typeBadge);
          metaSpan.appendChild(countBadge);
          btn.appendChild(titleSpan);
          btn.appendChild(metaSpan);
          btn.onclick = () => { void openGraphNode(n); };
          listEl.appendChild(btn);
        }
      }

      async function loadGraph() {
        const focus = localMode && window.megamanActiveId ? "?focus=" + encodeURIComponent(window.megamanActiveId) : "";
        const res = await fetch("/api/graph" + focus);
        const data = await res.json();
        edges = data.edges || [];
        const deg = new Map();
        for (const e of edges) {
          deg.set(e.source, (deg.get(e.source) || 0) + 1);
          deg.set(e.target, (deg.get(e.target) || 0) + 1);
        }
        const rawNodes = data.nodes || [];
        const spread = Math.max(120, Math.sqrt(rawNodes.length) * 65);
        nodes = rawNodes.map((n, idx) => {
          const angle = (idx / Math.max(1, rawNodes.length)) * Math.PI * 2;
          const d = deg.get(n.id) || 0;
          return {
            ...n,
            radius: Math.min(11, 6 + d * 0.75),
            x: Math.cos(angle) * spread,
            y: Math.sin(angle) * spread,
            vx: 0,
            vy: 0,
          };
        });
        settleTicks = 45;
        updateCanvasLabel();
        renderNodeList(deg);
        if (window.megamanUpdateLinkStat) window.megamanUpdateLinkStat(edges.length);
      }

      document.querySelectorAll("#graph-mode-group .seg-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll("#graph-mode-group .seg-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          localMode = btn.dataset.graphMode === "local";
          loadGraph();
        });
      });

      const nodeListToggleBtn = document.getElementById("graph-node-list-toggle");
      const nodeListEl = document.getElementById("graph-node-list");
      if (nodeListToggleBtn && nodeListEl) {
        nodeListToggleBtn.onclick = () => {
          const willOpen = nodeListEl.hidden;
          nodeListEl.hidden = !willOpen;
          nodeListToggleBtn.setAttribute("aria-expanded", String(willOpen));
        };
      }

      const PAN_STEP = 60;
      const panLeftBtn = document.getElementById("graph-pan-left");
      const panRightBtn = document.getElementById("graph-pan-right");
      const panUpBtn = document.getElementById("graph-pan-up");
      const panDownBtn = document.getElementById("graph-pan-down");
      if (panLeftBtn) panLeftBtn.onclick = () => { cam.x += PAN_STEP / cam.zoom; };
      if (panRightBtn) panRightBtn.onclick = () => { cam.x -= PAN_STEP / cam.zoom; };
      if (panUpBtn) panUpBtn.onclick = () => { cam.y += PAN_STEP / cam.zoom; };
      if (panDownBtn) panDownBtn.onclick = () => { cam.y -= PAN_STEP / cam.zoom; };

      const zoomInBtn = document.getElementById("graph-zoom-in");
      const zoomOutBtn = document.getElementById("graph-zoom-out");
      const fitBtn = document.getElementById("graph-fit-btn");
      if (zoomInBtn) zoomInBtn.onclick = () => { cam.zoom = Math.min(3, cam.zoom * 1.2); };
      if (zoomOutBtn) zoomOutBtn.onclick = () => { cam.zoom = Math.max(0.25, cam.zoom * 0.8); };
      if (fitBtn) fitBtn.onclick = fitToCanvas;

      window.megamanReloadGraph = loadGraph;
      loadGraph();
    })();
  `;
}
