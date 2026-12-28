export function getWebUiStyles(): string {
  return `
    :root {
      --bg: #13151a;
      --panel: #191c24;
      --panel-2: #222633;
      --border: #2a2f3d;
      --text: #e5e7eb;
      --muted: #9ca3af;
      --accent: #a78bfa;
      --accent-soft: rgba(167, 139, 250, 0.14);
      --heading-1: #c4b5fd;
      --heading-2: #93c5fd;
      --blue: #60a5fa;
      --orange: #f59e0b;
      --green: #34d399;
      --red: #f87171;
    }
    * { box-sizing: border-box; }
    * { scrollbar-width: thin; scrollbar-color: #363c4e #13151a; }
    *::-webkit-scrollbar { width: 6px; height: 6px; }
    *::-webkit-scrollbar-track { background: #13151a; }
    *::-webkit-scrollbar-thumb { background: #363c4e; border-radius: 999px; }
    *::-webkit-scrollbar-thumb:hover { background: #4b536b; }
    html, body {
      margin: 0; padding: 0; height: 100%; width: 100%;
      background: var(--bg); color: var(--text);
      font-family: "Vazirmatn", "Segoe UI", Tahoma, system-ui, -apple-system, sans-serif;
      overflow: hidden;
    }
    .app-shell { display: grid; grid-template-rows: 48px 1fr; height: 100vh; }
    .topbar {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 0 14px; background: var(--panel); border-bottom: 1px solid var(--border);
    }
    .topbar-left, .topbar-actions { display: flex; align-items: center; gap: 8px; }
    .brand { display: flex; align-items: center; gap: 9px; font-weight: 700; font-size: 13px; letter-spacing: 0.5px; }
    .brand-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 10px var(--accent); }
    .stat-pill {
      font-size: 11px; padding: 3px 8px; border-radius: 999px;
      background: var(--panel-2); border: 1px solid var(--border); color: var(--muted);
    }
    .stat-pill.clickable { cursor: pointer; font-family: inherit; line-height: inherit; }
    .stat-pill.clickable:hover { border-color: var(--accent); color: var(--text); }
    .stat-pill.has-conflicts { color: var(--red); border-color: rgba(248, 113, 113, 0.45); background: rgba(248, 113, 113, 0.08); }
    .breadcrumb {
      font-size: 12px; color: var(--muted); max-width: 280px;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      padding: 3px 9px; border-radius: 6px; background: var(--bg); border: 1px solid var(--border);
    }
    .btn {
      background: var(--panel-2); color: var(--text); border: 1px solid var(--border);
      padding: 5px 10px; border-radius: 6px; cursor: pointer; font-size: 12px; font-weight: 500;
    }
    .btn:hover { border-color: var(--accent); color: var(--heading-1); }
    .btn-primary { background: var(--accent-soft); border-color: var(--accent); color: var(--heading-1); }
    .workspace { display: grid; grid-template-columns: 275px 1fr 410px; height: calc(100vh - 48px); overflow: hidden; }
    .pane { display: flex; flex-direction: column; border-right: 1px solid var(--border); overflow: hidden; background: var(--panel); }
    .pane:last-child { border-right: none; }
    .pane-header {
      padding: 9px 12px; border-bottom: 1px solid var(--border);
      font-size: 12px; font-weight: 600; color: var(--muted);
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
    }
    .search-box { padding: 8px 10px; border-bottom: 1px solid var(--border); }
    .search-input {
      width: 100%; background: var(--bg); color: var(--text);
      border: 1px solid var(--border); border-radius: 6px;
      padding: 7px 10px; font-size: 13px; outline: none;
    }
    .search-input:focus { border-color: var(--accent); }
    .search-results { display: none; max-height: 36%; border-bottom: 1px solid var(--border); }
    .search-results.open { display: block; }
    .scroll-area { flex: 1; overflow-y: auto; padding: 8px; }
    .cat-group { margin-bottom: 8px; }
    .cat-header {
      display: flex; align-items: center; justify-content: space-between;
      width: 100%; background: transparent; border: none; font-family: inherit; text-align: start;
      padding: 5px 8px; border-radius: 6px; cursor: pointer;
      font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; color: var(--muted);
    }
    .cat-header:hover { background: var(--panel-2); color: var(--text); }
    .cat-left { display: flex; align-items: center; gap: 7px; }
    .cat-dot { width: 7px; height: 7px; border-radius: 50%; }
    .cat-items { padding-left: 4px; margin-top: 2px; }
    .cat-group.collapsed .cat-items { display: none; }
    .tree-item, .search-item, .conn-item, .event-item {
      padding: 6px 9px; border-radius: 6px; cursor: pointer;
      font-size: 13px; margin-bottom: 3px; border: 1px solid transparent;
    }
    .tree-item, .search-item, .conn-item {
      display: block; width: 100%; background: transparent; color: inherit;
      font-family: inherit; text-align: start;
    }
    .tree-item:hover, .search-item:hover, .conn-item:hover { background: var(--panel-2); border-color: var(--border); }
    .tree-item.active { background: var(--accent-soft); border-color: rgba(167, 139, 250, 0.45); color: var(--heading-1); }
    .tree-title { display: block; font-size: 13px; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tree-path { display: block; font-size: 11px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .conn-label, .search-item-row { display: block; }
    .search-item-heading { display: block; font-size: 11px; color: var(--muted); }
    .badge {
      display: inline-block; font-size: 10px; padding: 2px 6px; border-radius: 999px;
      background: var(--panel-2); border: 1px solid var(--border); color: var(--muted);
    }
    .badge-score { color: var(--heading-2); border-color: rgba(147, 197, 253, 0.35); }
    .badge-high { color: var(--red); border-color: rgba(248, 113, 113, 0.45); }
    .center-pane { background: var(--bg); }
    .seg-group { display: inline-flex; background: var(--bg); border: 1px solid var(--border); border-radius: 7px; padding: 2px; gap: 2px; }
    .seg-btn {
      background: transparent; color: var(--muted); border: none; border-radius: 5px;
      padding: 4px 9px; font-size: 11px; font-weight: 600; cursor: pointer;
    }
    .seg-btn.active { background: var(--panel-2); color: var(--heading-1); }
    .editor-split { display: grid; grid-template-columns: 1fr 1fr; flex: 1; overflow: hidden; }
    .editor-split.mode-preview { grid-template-columns: 1fr; }
    .editor-split.mode-preview .editor-textarea { display: none; }
    .editor-split.mode-edit { grid-template-columns: 1fr; }
    .editor-split.mode-edit .preview-pane { display: none; }
    .editor-textarea {
      width: 100%; height: 100%; resize: none; border: none; outline: none;
      background: #101217; color: var(--text); padding: 18px 20px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 13px; line-height: 1.7; border-right: 1px solid var(--border);
      unicode-bidi: plaintext;
    }
    .preview-pane {
      padding: 20px 28px; overflow-y: auto; line-height: 1.8; font-size: 14.5px;
      unicode-bidi: plaintext; max-width: 100%;
    }
    .props-card {
      background: var(--panel); border: 1px solid var(--border); border-radius: 8px;
      padding: 10px 12px; margin-bottom: 18px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
    }
    .props-title { font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--muted); margin-right: 4px; }
    .prop-chip {
      display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px;
      padding: 3px 8px; border-radius: 6px; background: var(--panel-2); border: 1px solid var(--border); color: var(--text);
    }
    .prop-key { color: var(--muted); font-weight: 600; }
    .prop-critical { border-color: rgba(248, 113, 113, 0.55); background: rgba(248, 113, 113, 0.12); color: var(--red); }
    .preview-pane h1 { color: var(--heading-1); font-size: 1.55rem; margin: 0.4em 0 0.5em; border-bottom: 1px solid var(--border); padding-bottom: 6px; }
    .preview-pane h2 { color: var(--heading-2); font-size: 1.25rem; margin: 1.15em 0 0.45em; }
    .preview-pane h3 { color: var(--text); font-size: 1.05rem; margin: 1em 0 0.35em; }
    .preview-pane pre, .preview-pane code {
      direction: ltr; unicode-bidi: embed; text-align: left;
      background: var(--panel-2); border-radius: 5px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    .preview-pane pre { padding: 12px 14px; overflow-x: auto; border: 1px solid var(--border); margin: 10px 0; }
    .preview-pane code { padding: 2px 6px; font-size: 12.5px; color: #cbd5e1; }
    .wikilink {
      display: inline-flex; align-items: center; gap: 4px;
      padding: 1px 7px; border-radius: 5px; cursor: pointer; font-size: 0.92em;
      font-family: inherit; line-height: inherit; text-decoration: none;
      background: rgba(167, 139, 250, 0.14); border: 1px solid rgba(167, 139, 250, 0.38); color: var(--heading-1);
    }
    .wikilink:hover { background: rgba(167, 139, 250, 0.25); }
    .wikilink-ghost {
      background: rgba(156, 163, 175, 0.08); border: 1px dashed rgba(156, 163, 175, 0.45); color: var(--muted);
    }
    .wikilink-ghost:hover { border-color: var(--accent); color: var(--heading-1); }
    .tabs { display: flex; border-bottom: 1px solid var(--border); background: var(--panel-2); }
    .tab-btn {
      flex: 1; padding: 9px 6px; background: transparent; border: none;
      color: var(--muted); cursor: pointer; font-size: 12px; font-weight: 600;
      border-bottom: 2px solid transparent;
    }
    .tab-btn.active { color: var(--heading-1); border-bottom-color: var(--accent); background: var(--panel); }
    .tab-content { display: none; flex: 1; flex-direction: column; overflow: hidden; position: relative; }
    .tab-content.active { display: flex; }
    #graph-canvas { width: 100%; height: 100%; display: block; background: #0f1116; cursor: grab; }
    #graph-canvas:active { cursor: grabbing; }
    .graph-toolbar {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding: 6px 10px; border-bottom: 1px solid var(--border); font-size: 12px; color: var(--muted);
    }
    .graph-toolbar-actions { display: inline-flex; align-items: center; gap: 6px; }
    .btn-sm { padding: 3px 8px; font-size: 11px; }
    .graph-node-list {
      position: absolute; top: 40px; left: 10px; right: 10px; max-height: calc(100% - 110px);
      overflow-y: auto; z-index: 10; padding: 8px;
      background: rgba(25, 28, 36, 0.96); border: 1px solid var(--border); border-radius: 8px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
    }
    .graph-node-list[hidden] { display: none; }
    .graph-node-item {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
    }
    .graph-node-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .graph-node-meta { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; }
    .graph-overlay {
      position: absolute; left: 10px; right: 10px; bottom: 10px; pointer-events: none;
      display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; flex-wrap: wrap;
    }
    .graph-legend, .graph-controls {
      pointer-events: auto; display: flex; align-items: center; gap: 5px; flex-wrap: wrap;
      background: rgba(25, 28, 36, 0.88); border: 1px solid var(--border); border-radius: 8px; padding: 5px 8px;
      font-size: 10.5px; color: var(--muted); backdrop-filter: blur(4px);
    }
    .graph-controls .btn { padding: 3px 7px; font-size: 11px; }
    .legend-item { display: inline-flex; align-items: center; gap: 4px; }
    .legend-dot { width: 7px; height: 7px; border-radius: 50%; }
    button:focus-visible,
    .btn:focus-visible,
    .seg-btn:focus-visible,
    .tab-btn:focus-visible,
    .stat-pill.clickable:focus-visible,
    .cat-header:focus-visible,
    .tree-item:focus-visible,
    .search-item:focus-visible,
    .conn-item:focus-visible,
    .wikilink:focus-visible,
    .ext-link:focus-visible,
    .md-badge:focus-visible,
    .graph-node-item:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    .search-input:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }
    .section-title { font-size: 11px; text-transform: uppercase; color: var(--muted); margin: 10px 4px 6px; }
    .preview-pane .table-wrap { overflow-x: auto; margin: 12px 0; border: 1px solid var(--border); border-radius: 8px; }
    .preview-pane table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .preview-pane th, .preview-pane td { padding: 8px 12px; border-bottom: 1px solid var(--border); text-align: start; }
    .preview-pane th { background: rgba(255, 255, 255, 0.04); font-weight: 600; color: var(--heading-1); }
    .preview-pane blockquote {
      margin: 10px 0; padding: 8px 14px; border-inline-start: 3px solid var(--accent);
      background: rgba(167, 139, 250, 0.08); border-radius: 4px; color: var(--text);
    }
    .preview-pane .file-badge {
      display: inline-block; padding: 1px 6px; border-radius: 4px; font-size: 12px;
      background: rgba(96, 165, 250, 0.14); border: 1px solid rgba(96, 165, 250, 0.3); color: #93c5fd;
    }
    .preview-pane .blocked-link { color: #f87171; text-decoration: line-through; cursor: not-allowed; }
    .preview-pane .ext-link { color: #60a5fa; text-decoration: underline; }
  `;
}
