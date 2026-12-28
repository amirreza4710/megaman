import { getAppScript } from "./app-script.js";
import { getGraphScript } from "./graph-script.js";
import { getMarkdownScript } from "./markdown-script.js";
import { getWebUiStyles } from "./styles.js";

export function renderWebUiHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>MEGAMAN VAULT — Local Knowledge OS</title>
  <style>${getWebUiStyles()}</style>
</head>
<body>
  <div class="app-shell">
    <header class="topbar">
      <div class="topbar-left">
        <div class="brand">
          <span class="brand-dot"></span>
          <span>MEGAMAN VAULT</span>
        </div>
        <span id="stat-notes" class="stat-pill">0 Notes</span>
        <span id="stat-links" class="stat-pill">0 Links</span>
        <button id="stat-conflicts" type="button" class="stat-pill clickable" title="Jump to Inspector">0 Conflicts</button>
      </div>
      <div class="topbar-actions">
        <span id="active-file-label" class="breadcrumb">No file selected</span>
        <button id="new-note-btn" type="button" class="btn">+ New Note</button>
        <button id="reindex-btn" type="button" class="btn">Reindex</button>
        <button id="save-btn" type="button" class="btn btn-primary" title="Ctrl+S">Save</button>
      </div>
    </header>
    <main class="workspace">
      <aside class="pane">
        <div class="pane-header"><span>Explorer &amp; Search</span><span class="badge">Ctrl+K</span></div>
        <div class="search-box">
          <input id="search-input" class="search-input" type="search" placeholder="Search notes &amp; rules..." dir="auto" />
        </div>
        <div id="search-results" class="scroll-area search-results"></div>
        <div id="file-tree" class="scroll-area"></div>
      </aside>
      <section class="pane center-pane">
        <div class="pane-header">
          <span>Note View</span>
          <div class="seg-group" id="view-mode-group">
            <button type="button" class="seg-btn active" data-mode="preview">Preview</button>
            <button type="button" class="seg-btn" data-mode="split">Split</button>
            <button type="button" class="seg-btn" data-mode="edit">Edit</button>
          </div>
        </div>
        <div id="editor-split" class="editor-split mode-preview">
          <textarea id="editor" class="editor-textarea" dir="auto" spellcheck="false" placeholder="Select or create a markdown note..."></textarea>
          <div id="preview" class="preview-pane" dir="auto"></div>
        </div>
      </section>
      <aside class="pane">
        <div class="tabs">
          <button type="button" class="tab-btn active" data-tab="graph">Graph</button>
          <button type="button" class="tab-btn" data-tab="connections">Connections</button>
          <button type="button" class="tab-btn" data-tab="inspector">Inspector</button>
        </div>
        <div id="tab-graph" class="tab-content active">
          <div class="graph-toolbar">
            <span>2D Knowledge Graph</span>
            <div class="graph-toolbar-actions">
              <button id="graph-node-list-toggle" type="button" class="btn btn-sm" aria-expanded="false" aria-controls="graph-node-list">Node List</button>
              <div class="seg-group" id="graph-mode-group">
                <button type="button" class="seg-btn active" data-graph-mode="global">Global</button>
                <button type="button" class="seg-btn" data-graph-mode="local">Local</button>
              </div>
            </div>
          </div>
          <div id="graph-node-list" class="graph-node-list" hidden role="region" aria-label="Graph Node List"></div>
          <canvas id="graph-canvas" role="img" aria-label="2D Knowledge Graph (Global mode, 0 nodes, 0 edges)"></canvas>
          <div class="graph-overlay">
            <div class="graph-legend">
              <span class="legend-item"><span class="legend-dot" style="background:#f87171"></span>Critical Rule</span>
              <span class="legend-item"><span class="legend-dot" style="background:#a78bfa"></span>Rule</span>
              <span class="legend-item"><span class="legend-dot" style="background:#f59e0b"></span>Module</span>
              <span class="legend-item"><span class="legend-dot" style="background:#60a5fa"></span>Doc</span>
              <span class="legend-item"><span class="legend-dot" style="background:#6b7280"></span>Ghost</span>
            </div>
            <div class="graph-controls">
              <button id="graph-pan-left" type="button" class="btn" title="Pan Left" aria-label="Pan Left">&larr;</button>
              <button id="graph-pan-right" type="button" class="btn" title="Pan Right" aria-label="Pan Right">&rarr;</button>
              <button id="graph-pan-up" type="button" class="btn" title="Pan Up" aria-label="Pan Up">&uarr;</button>
              <button id="graph-pan-down" type="button" class="btn" title="Pan Down" aria-label="Pan Down">&darr;</button>
              <button id="graph-zoom-in" type="button" class="btn" title="Zoom In" aria-label="Zoom In">+</button>
              <button id="graph-zoom-out" type="button" class="btn" title="Zoom Out" aria-label="Zoom Out">-</button>
              <button id="graph-fit-btn" type="button" class="btn" title="Fit View" aria-label="Fit View">Fit View</button>
            </div>
          </div>
        </div>
        <div id="tab-connections" class="tab-content">
          <div id="connections-list" class="scroll-area"></div>
        </div>
        <div id="tab-inspector" class="tab-content">
          <div class="scroll-area">
            <div class="section-title">Rule Conflict Alerts</div>
            <div id="conflicts-list"></div>
            <div class="section-title">Live SSE Telemetry</div>
            <div id="events-list"></div>
          </div>
        </div>
      </aside>
    </main>
  </div>
  <script>${getMarkdownScript()}</script>
  <script>${getGraphScript()}</script>
  <script>${getAppScript()}</script>
</body>
</html>`;
}
