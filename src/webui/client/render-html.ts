import { getAppScript } from "./app-script.js";
import { getGraphScript } from "./graph-script.js";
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
      <div class="brand">
        <span class="brand-dot"></span>
        <span>MEGAMAN VAULT</span>
      </div>
      <div class="topbar-actions">
        <span id="active-file-label">No file selected</span>
        <button id="save-btn" class="btn btn-primary" title="Ctrl+S">Save</button>
        <button id="reindex-btn" class="btn">Reindex</button>
      </div>
    </header>
    <main class="workspace">
      <aside class="pane">
        <div class="pane-header"><span>Explorer &amp; Search</span><span class="badge">Ctrl+K</span></div>
        <div class="search-box">
          <input id="search-input" class="search-input" type="search" placeholder="Search notes &amp; rules..." dir="auto" />
        </div>
        <div id="search-results" class="scroll-area" style="max-height:38%;border-bottom:1px solid var(--border)"></div>
        <div id="file-tree" class="scroll-area"></div>
      </aside>
      <section class="pane center-pane">
        <div class="pane-header"><span>Markdown Editor &amp; Live Preview</span><span class="badge">dir="auto"</span></div>
        <div class="editor-split">
          <textarea id="editor" class="editor-textarea" dir="auto" spellcheck="false" placeholder="Select or create a markdown note..."></textarea>
          <div id="preview" class="preview-pane" dir="auto"></div>
        </div>
      </section>
      <aside class="pane">
        <div class="tabs">
          <button class="tab-btn active" data-tab="graph">Graph</button>
          <button class="tab-btn" data-tab="connections">Connections</button>
          <button class="tab-btn" data-tab="inspector">Inspector</button>
        </div>
        <div id="tab-graph" class="tab-content active">
          <div class="graph-toolbar">
            <span>2D Force Graph</span>
            <button id="graph-mode-btn" class="btn">Global Graph</button>
          </div>
          <canvas id="graph-canvas"></canvas>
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
  <script>${getGraphScript()}</script>
  <script>${getAppScript()}</script>
</body>
</html>`;
}
