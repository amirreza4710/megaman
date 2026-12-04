(function () {
  let currentLevel = "beginner";
  let cachedManifest = null;

  function getLang() {
    const lang = document.documentElement.lang || "en";
    return lang === "fa" || lang === "ar" ? lang : "en";
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderLevels() {
    const root = document.getElementById("levels-showcase");
    const data = window.MEGAMAN_LEVELS;
    if (!root || !data) return;

    const lang = getLang();
    const pack = data[lang] || data.en;
    const levelData = pack.levels[currentLevel] || pack.levels.beginner;

    root.innerHTML = "";

    const header = el("div", "levels-header");
    header.appendChild(el("h2", "section-title", pack.sectionTitle));
    header.appendChild(el("p", "section-sub", pack.sectionSub));

    const tabs = el("div", "level-tabs");
    tabs.setAttribute("role", "tablist");
    for (const key of ["beginner", "intermediate", "advanced"]) {
      const btn = el("button", "level-tab" + (currentLevel === key ? " active" : ""), pack.tabs[key]);
      btn.type = "button";
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(currentLevel === key));
      btn.addEventListener("click", () => {
        currentLevel = key;
        renderLevels();
      });
      tabs.appendChild(btn);
    }
    header.appendChild(tabs);
    root.appendChild(header);

    const stage = el("div", "level-stage");

    const leadPanel = el("div", "level-lead-panel");
    if (levelData.headline) {
      leadPanel.appendChild(el("h3", "level-headline", levelData.headline));
    }
    const leadP = el("p", "level-lead");
    leadP.innerHTML = levelData.lead;
    leadPanel.appendChild(leadP);

    if (Array.isArray(levelData.takeaways) && levelData.takeaways.length > 0) {
      const takeawaysRow = el("div", "level-takeaways");
      for (const item of levelData.takeaways) {
        takeawaysRow.appendChild(el("span", "level-takeaway-pill", item));
      }
      leadPanel.appendChild(takeawaysRow);
    }
    stage.appendChild(leadPanel);

    const grid = el("div", "levels-grid");
    for (const card of levelData.cards) {
      const c = el("article", "level-card");
      const topWrap = el("div", "level-card-top");
      topWrap.appendChild(el("span", "level-tag", card.tag));
      topWrap.appendChild(el("h3", "level-card-title", card.title));
      const bodyP = el("p", "level-card-body");
      bodyP.innerHTML = card.body;
      topWrap.appendChild(bodyP);

      if (Array.isArray(card.chips) && card.chips.length > 0) {
        const chipGrid = el("div", "tech-chip-grid");
        for (const chip of card.chips) {
          const isCliCmd = chip.startsWith("megaman ");
          const codeChip = el("code", "tech-chip" + (isCliCmd ? " tech-chip-copy" : ""), chip);
          codeChip.setAttribute("dir", "ltr");
          if (isCliCmd) {
            codeChip.setAttribute("role", "button");
            codeChip.setAttribute("tabindex", "0");
            codeChip.setAttribute("title", lang === "fa" ? "کلیک برای کپی" : lang === "ar" ? "انقر للنسخ" : "Click to copy");
            codeChip.style.cursor = "pointer";
            const copyHandler = () => {
              if (navigator.clipboard) {
                navigator.clipboard.writeText(chip).then(() => {
                  const prev = codeChip.textContent;
                  codeChip.textContent = lang === "fa" ? "✓ کپی شد" : lang === "ar" ? "✓ تم النسخ" : "✓ Copied";
                  setTimeout(() => { codeChip.textContent = prev; }, 1200);
                });
              }
            };
            codeChip.addEventListener("click", copyHandler);
            codeChip.addEventListener("keydown", (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                copyHandler();
              }
            });
          }
          chipGrid.appendChild(codeChip);
        }
        topWrap.appendChild(chipGrid);
      }

      c.appendChild(topWrap);
      if (card.footer) {
        const footer = el("div", "level-card-footer", card.footer);
        c.appendChild(footer);
      }
      grid.appendChild(c);
    }
    stage.appendChild(grid);
    root.appendChild(stage);

    if (Array.isArray(levelData.commands) && levelData.commands.length > 0) {
      const cmdBox = el("div", "level-commands");
      for (const cmd of levelData.commands) {
        const row = el("div", "level-cmd-row");
        const code = el("code", "level-cmd-code", cmd);
        const copyBtn = el("button", "level-cmd-copy", lang === "fa" ? "کپی" : lang === "ar" ? "نسخ" : "Copy");
        copyBtn.type = "button";
        copyBtn.addEventListener("click", () => {
          if (navigator.clipboard) {
            navigator.clipboard.writeText(cmd).then(() => {
              copyBtn.textContent = lang === "fa" ? "کپی شد" : lang === "ar" ? "تم النسخ" : "Copied";
              setTimeout(() => {
                copyBtn.textContent = lang === "fa" ? "کپی" : lang === "ar" ? "نسخ" : "Copy";
              }, 1400);
            });
          }
        });
        row.appendChild(code);
        row.appendChild(copyBtn);
        cmdBox.appendChild(row);
      }
      root.appendChild(cmdBox);
    }
  }

  function renderTimeline(manifest) {
    const root = document.getElementById("live-changelog");
    if (!root || !manifest) return;

    const lang = getLang();
    const titles = {
      en: { title: "Live Release Timeline", tools: "MCP Tools", cli: "CLI Commands", local: "100% Local / Zero CDN" },
      fa: { title: "تایم‌لاین زنده نسخه‌ها", tools: "ابزار MCP", cli: "فرمان CLI", local: "۱۰۰٪ محلی / بدون CDN" },
      ar: { title: "الجدول الزمني المباشر للإصدارات", tools: "أداة MCP", cli: "أمر CLI", local: "محلي ١٠٠٪ / بدون CDN" }
    }[lang];

    root.innerHTML = "";

    const top = el("div", "timeline-header");
    top.appendChild(el("h2", "section-title", titles.title));
    const stats = el("div", "timeline-stats");
    stats.appendChild(el("span", "stat-pill stat-version", "v" + manifest.version));
    stats.appendChild(el("span", "stat-pill", manifest.toolCount + " " + titles.tools));
    stats.appendChild(el("span", "stat-pill", (manifest.cliCommands ? manifest.cliCommands.length : 6) + " " + titles.cli));
    stats.appendChild(el("span", "stat-pill", titles.local));
    top.appendChild(stats);
    root.appendChild(top);

    const list = el("div", "timeline-list");
    const releases = Array.isArray(manifest.releases) ? manifest.releases.slice(0, 6) : [];
    releases.forEach((rel, idx) => {
      const details = document.createElement("details");
      details.className = "release-card";
      if (idx === 0) details.open = true;

      const summary = document.createElement("summary");
      summary.className = "release-summary";
      summary.appendChild(el("span", "release-ver", "v" + rel.version));
      summary.appendChild(el("span", "release-date", rel.date));
      details.appendChild(summary);

      const body = el("div", "release-body");
      const sections = rel.sections || {};
      for (const cat of ["Added", "Changed", "Fixed", "Security"]) {
        const items = sections[cat];
        if (!Array.isArray(items) || items.length === 0) continue;
        const group = el("div", "release-cat-group");
        group.appendChild(el("span", "cat-pill cat-" + cat.toLowerCase(), cat));
        const ul = el("ul", "release-bullets");
        for (const item of items) {
          ul.appendChild(el("li", "", item));
        }
        group.appendChild(ul);
        body.appendChild(group);
      }
      details.appendChild(body);
      list.appendChild(details);
    });
    root.appendChild(list);
  }

  function init() {
    renderLevels();
    fetch("./release-manifest.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          cachedManifest = data;
          renderTimeline(data);
        }
      })
      .catch(() => {});

    const observer = new MutationObserver(() => {
      renderLevels();
      if (cachedManifest) renderTimeline(cachedManifest);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["lang", "dir"] });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
