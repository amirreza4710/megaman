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
      let draggingNode = null;
      let panning = false;
      let lastMouse = { x: 0, y: 0 };
      let hoveredNode = null;

      const TYPE_COLORS = {
        rule: "#00F0FF",
        handoff: "#FF7A00",
        doc: "#0A84FF",
        ghost: "#64748B",
      };

      function resize() {
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = Math.max(200, rect.width);
        canvas.height = Math.max(200, rect.height - 34);
      }
      window.addEventListener("resize", resize);
      resize();

      function toWorld(sx, sy) {
        return {
          x: (sx - canvas.width / 2) / cam.zoom - cam.x,
          y: (sy - canvas.height / 2) / cam.zoom - cam.y,
        };
      }

      function tickPhysics() {
        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i];
          for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d2 = Math.max(25, dx * dx + dy * dy);
            const f = 900 / d2;
            const dist = Math.sqrt(d2);
            const fx = (dx / dist) * f;
            const fy = (dy / dist) * f;
            a.vx -= fx; a.vy -= fy;
            b.vx += fx; b.vy += fy;
          }
          a.vx += -a.x * 0.002;
          a.vy += -a.y * 0.002;
        }
        for (const e of edges) {
          const s = nodes.find((n) => n.id === e.source);
          const t = nodes.find((n) => n.id === e.target);
          if (!s || !t) continue;
          const dx = t.x - s.x;
          const dy = t.y - s.y;
          const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
          const force = (dist - 90) * 0.015;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          s.vx += fx; s.vy += fy;
          t.vx -= fx; t.vy -= fy;
        }
        for (const n of nodes) {
          if (n === draggingNode) continue;
          n.vx *= 0.85; n.vy *= 0.85;
          n.x += n.vx; n.y += n.vy;
        }
      }

      function draw() {
        tickPhysics();
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(cam.x, cam.y);

        const connected = new Set();
        if (hoveredNode) {
          connected.add(hoveredNode.id);
          for (const e of edges) {
            if (e.source === hoveredNode.id) connected.add(e.target);
            if (e.target === hoveredNode.id) connected.add(e.source);
          }
        }

        for (const e of edges) {
          const s = nodes.find((n) => n.id === e.source);
          const t = nodes.find((n) => n.id === e.target);
          if (!s || !t) continue;
          const dim = hoveredNode && (!connected.has(s.id) || !connected.has(t.id));
          ctx.strokeStyle = dim ? "rgba(148,163,184,0.08)" : "rgba(148,163,184,0.35)";
          ctx.lineWidth = 1 / cam.zoom;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(t.x, t.y);
          ctx.stroke();
        }

        for (const n of nodes) {
          const dim = hoveredNode && !connected.has(n.id);
          ctx.globalAlpha = dim ? 0.2 : 1;
          ctx.fillStyle = n.isGhost ? TYPE_COLORS.ghost : (TYPE_COLORS[n.type] || TYPE_COLORS.doc);
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.isGhost ? 5 : 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#E2E8F0";
          ctx.font = (11 / cam.zoom) + "px sans-serif";
          ctx.fillText(n.label || n.id, n.x + 10, n.y + 3);
        }
        ctx.restore();
        requestAnimationFrame(draw);
      }
      requestAnimationFrame(draw);

      canvas.addEventListener("mousedown", (e) => {
        const w = toWorld(e.offsetX, e.offsetY);
        const hit = nodes.find((n) => Math.hypot(n.x - w.x, n.y - w.y) < 12 / cam.zoom);
        if (hit) draggingNode = hit;
        else panning = true;
        lastMouse = { x: e.offsetX, y: e.offsetY };
      });

      canvas.addEventListener("mousemove", (e) => {
        const w = toWorld(e.offsetX, e.offsetY);
        hoveredNode = nodes.find((n) => Math.hypot(n.x - w.x, n.y - w.y) < 12 / cam.zoom) || null;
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
        const hit = nodes.find((n) => Math.hypot(n.x - w.x, n.y - w.y) < 12 / cam.zoom);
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

      async function loadGraph() {
        const focus = localMode && window.megamanActiveId ? "?focus=" + encodeURIComponent(window.megamanActiveId) : "";
        const res = await fetch("/api/graph" + focus);
        const data = await res.json();
        nodes = (data.nodes || []).map((n, idx) => ({
          ...n,
          x: Math.cos(idx) * 80,
          y: Math.sin(idx) * 80,
          vx: 0,
          vy: 0,
        }));
        edges = data.edges || [];
      }

      const toggleBtn = document.getElementById("graph-mode-btn");
      if (toggleBtn) {
        toggleBtn.addEventListener("click", () => {
          localMode = !localMode;
          toggleBtn.textContent = localMode ? "Local Graph" : "Global Graph";
          loadGraph();
        });
      }
      window.megamanReloadGraph = loadGraph;
      loadGraph();
    })();
  `;
}
