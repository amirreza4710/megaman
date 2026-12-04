export function getWebUiStyles(): string {
  return `
    :root {
      --bg: #0B0F19;
      --panel: #111827;
      --panel-2: #161E2E;
      --border: #1F2937;
      --text: #E2E8F0;
      --muted: #94A3B8;
      --cyan: #00F0FF;
      --blue: #0A84FF;
      --orange: #FF7A00;
      --green: #10B981;
      --red: #EF4444;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; height: 100%; width: 100%;
      background: var(--bg); color: var(--text);
      font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif;
      overflow: hidden;
    }
    .app-shell {
      display: grid;
      grid-template-rows: 44px 1fr;
      height: 100vh;
    }
    .topbar {
      display: flex; align-items: center; justify-content: space-between;
      padding: 0 14px; background: var(--panel); border-bottom: 1px solid var(--border);
    }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; letter-spacing: 0.4px; }
    .brand-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--cyan); box-shadow: 0 0 8px var(--cyan); }
    .topbar-actions { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--muted); }
    .btn {
      background: var(--panel-2); color: var(--text); border: 1px solid var(--border);
      padding: 5px 10px; border-radius: 6px; cursor: pointer; font-size: 12px;
    }
    .btn:hover { border-color: var(--cyan); color: var(--cyan); }
    .btn-primary { background: rgba(0, 240, 255, 0.12); border-color: var(--cyan); color: var(--cyan); }
    .workspace {
      display: grid;
      grid-template-columns: 270px 1fr 390px;
      height: calc(100vh - 44px);
      overflow: hidden;
    }
    .pane {
      display: flex; flex-direction: column;
      border-right: 1px solid var(--border);
      overflow: hidden; background: var(--panel);
    }
    .pane:last-child { border-right: none; }
    .pane-header {
      padding: 10px 12px; border-bottom: 1px solid var(--border);
      font-size: 12px; font-weight: 600; color: var(--muted);
      display: flex; align-items: center; justify-content: space-between;
    }
    .search-box { padding: 8px 10px; border-bottom: 1px solid var(--border); }
    .search-input {
      width: 100%; background: var(--bg); color: var(--text);
      border: 1px solid var(--border); border-radius: 6px;
      padding: 7px 10px; font-size: 13px; outline: none;
    }
    .search-input:focus { border-color: var(--cyan); }
    .scroll-area { flex: 1; overflow-y: auto; padding: 8px; }
    .tree-item, .search-item, .conn-item, .event-item {
      padding: 7px 9px; border-radius: 6px; cursor: pointer;
      font-size: 13px; margin-bottom: 4px; border: 1px solid transparent;
    }
    .tree-item:hover, .search-item:hover, .conn-item:hover { background: var(--panel-2); border-color: var(--border); }
    .tree-item.active { background: rgba(0, 240, 255, 0.1); border-color: rgba(0, 240, 255, 0.4); color: var(--cyan); }
    .badge {
      display: inline-block; font-size: 10px; padding: 2px 6px; border-radius: 999px;
      background: var(--panel-2); border: 1px solid var(--border); color: var(--muted);
    }
    .badge-score { color: var(--cyan); border-color: rgba(0, 240, 255, 0.35); }
    .badge-high { color: var(--red); border-color: rgba(239, 68, 68, 0.4); }
    .center-pane { background: var(--bg); }
    .editor-split {
      display: grid; grid-template-columns: 1fr 1fr; flex: 1; overflow: hidden;
    }
    .editor-textarea {
      width: 100%; height: 100%; resize: none; border: none; outline: none;
      background: #090D16; color: var(--text); padding: 14px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 13px; line-height: 1.6; border-right: 1px solid var(--border);
      unicode-bidi: plaintext;
    }
    .preview-pane {
      padding: 16px; overflow-y: auto; line-height: 1.7; font-size: 14px;
      unicode-bidi: plaintext;
    }
    .preview-pane h1, .preview-pane h2, .preview-pane h3 { color: var(--cyan); margin-top: 1.1em; }
    .preview-pane pre, .preview-pane code {
      direction: ltr; unicode-bidi: embed; text-align: left;
      background: var(--panel-2); border-radius: 5px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    .preview-pane pre { padding: 10px 12px; overflow-x: auto; border: 1px solid var(--border); }
    .preview-pane code { padding: 2px 5px; font-size: 12px; }
    .wikilink {
      color: var(--cyan); text-decoration: underline; cursor: pointer;
      text-underline-offset: 3px;
    }
    .tabs { display: flex; border-bottom: 1px solid var(--border); background: var(--panel-2); }
    .tab-btn {
      flex: 1; padding: 9px 6px; background: transparent; border: none;
      color: var(--muted); cursor: pointer; font-size: 12px; font-weight: 600;
      border-bottom: 2px solid transparent;
    }
    .tab-btn.active { color: var(--cyan); border-bottom-color: var(--cyan); background: var(--panel); }
    .tab-content { display: none; flex: 1; flex-direction: column; overflow: hidden; }
    .tab-content.active { display: flex; }
    #graph-canvas { width: 100%; height: 100%; display: block; background: #070A12; cursor: grab; }
    #graph-canvas:active { cursor: grabbing; }
    .graph-toolbar {
      display: flex; align-items: center; justify-content: space-between;
      padding: 6px 10px; border-bottom: 1px solid var(--border); font-size: 12px;
    }
    .section-title { font-size: 11px; text-transform: uppercase; color: var(--muted); margin: 10px 4px 6px; }
  `;
}
