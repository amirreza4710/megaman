/* MegaMan Central Core — Explorer Hub & Live Release Timeline Renderer (Zero innerHTML) */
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

  function appendFormattedText(parent, text) {
    const parts = String(text || "").split(/(`[^`]+`)/g);
    for (const part of parts) {
      if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
        const code = el("code", "ltr-inline", part.slice(1, -1));
        code.setAttribute("dir", "ltr");
        parent.appendChild(code);
      } else if (part.length > 0) {
        parent.appendChild(document.createTextNode(part));
      }
    }
  }

  function copyText(text, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onDone).catch(() => fallbackCopy(text, onDone));
    } else {
      fallbackCopy(text, onDone);
    }
  }

  function fallbackCopy(text, onDone) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch {
      /* ignore */
    }
    document.body.removeChild(ta);
    if (onDone) onDone();
  }

  function renderLevels() {
    const root = document.getElementById("levels-showcase");
    const data = window.MEGAMAN_LEVELS;
    if (!root || !data) return;

    const lang = getLang();
    const pack = data[lang] || data.en;
    const levelData = pack.levels[currentLevel] || pack.levels.beginner;

    const header = el("div", "levels-header");
    header.appendChild(el("h2", "section-title", pack.sectionTitle));
    header.appendChild(el("p", "section-sub", pack.sectionSub));

    const tabs = el("div", "level-tabs");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", pack.sectionTitle);

    const keys = ["beginner", "intermediate", "advanced"];
    const tabButtons = [];
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const isSelected = currentLevel === key;
      const btn = el("button", "level-tab" + (isSelected ? " active" : ""), pack.tabs[key]);
      btn.type = "button";
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(isSelected));
      btn.setAttribute("tabindex", isSelected ? "0" : "-1");
      btn.addEventListener("click", () => {
        currentLevel = key;
        renderLevels();
      });
      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          const isRtl = document.documentElement.dir === "rtl";
          const step = (e.key === "ArrowRight") === !isRtl ? 1 : -1;
          const nextIdx = (i + step + keys.length) % keys.length;
          currentLevel = keys[nextIdx];
          renderLevels();
          const nextBtn = root.querySelectorAll(".level-tab")[nextIdx];
          if (nextBtn) nextBtn.focus();
        }
      });
      tabButtons.push(btn);
      tabs.appendChild(btn);
    }
    header.appendChild(tabs);

    const stage = el("div", "level-stage");
    stage.setAttribute("role", "tabpanel");

    const leadPanel = el("div", "level-lead-panel");
    if (levelData.headline) {
      leadPanel.appendChild(el("h3", "level-headline", levelData.headline));
    }
    const leadP = el("p", "level-lead");
    appendFormattedText(leadP, levelData.lead);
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
      appendFormattedText(bodyP, card.body);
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
            codeChip.setAttribute(
              "title",
              lang === "fa" ? "کلیک برای کپی" : lang === "ar" ? "انقر للنسخ" : "Click to copy"
            );
            const copyHandler = () => {
              copyText(chip, () => {
                const prev = codeChip.textContent;
                codeChip.textContent = lang === "fa" ? "✓ کپی شد" : lang === "ar" ? "✓ تم النسخ" : "✓ Copied";
                setTimeout(() => {
                  codeChip.textContent = prev;
                }, 1200);
              });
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
        c.appendChild(el("div", "level-card-footer", card.footer));
      }
      grid.appendChild(c);
    }
    stage.appendChild(grid);

    const children = [header, stage];

    if (Array.isArray(levelData.commands) && levelData.commands.length > 0) {
      const cmdBox = el("div", "level-commands");
      for (const cmd of levelData.commands) {
        const row = el("div", "level-cmd-row");
        const code = el("code", "level-cmd-code", cmd);
        const copyLabel = lang === "fa" ? "کپی" : lang === "ar" ? "نسخ" : "Copy";
        const copiedLabel = lang === "fa" ? "کپی شد" : lang === "ar" ? "تم النسخ" : "Copied";
        const copyBtn = el("button", "level-cmd-copy", copyLabel);
        copyBtn.type = "button";
        copyBtn.addEventListener("click", () => {
          copyText(cmd, () => {
            copyBtn.textContent = copiedLabel;
            setTimeout(() => {
              copyBtn.textContent = copyLabel;
            }, 1400);
          });
        });
        row.appendChild(code);
        row.appendChild(copyBtn);
        cmdBox.appendChild(row);
      }
      children.push(cmdBox);
    }

    root.replaceChildren(...children);
  }

  function renderTimeline(manifest) {
    const root = document.getElementById("live-changelog");
    if (!root || !manifest) return;

    const lang = getLang();
    const labels = {
      fa: { Added: "افزوده‌ها", Changed: "تغییرات", Fixed: "رفع اشکال", Security: "امنیت" },
      ar: { Added: "الإضافات", Changed: "التغييرات", Fixed: "الإصلاحات", Security: "الأمان" }
    }[lang];
    const titles = {
      en: {
        title: "Live Release Timeline",
        sourcePrefix: "Source",
        tools: "main stdio Tools",
        cli: "CLI Commands",
        local: "Local-First / Zero CDN"
      },
      fa: {
        title: "تاریخچهٔ نسخه‌ها",
        sourcePrefix: "منبع",
        tools: "ابزار stdio (main)",
        cli: "فرمان CLI",
        local: "محلی‌محور / بدون CDN"
      },
      ar: {
        title: "سجلّ الإصدارات",
        sourcePrefix: "المصدر",
        tools: "أداة stdio (main)",
        cli: "أمر CLI",
        local: "محلي أولاً / بدون CDN"
      }
    }[lang];

    const top = el("div", "timeline-header");
    top.appendChild(el("h2", "section-title", titles.title));
    const stats = el("div", "timeline-stats");
    stats.appendChild(el("span", "stat-pill stat-version", titles.sourcePrefix + " v" + manifest.version));
    stats.appendChild(el("span", "stat-pill", manifest.toolCount + " " + titles.tools));
    stats.appendChild(
      el("span", "stat-pill", (manifest.cliCommands ? manifest.cliCommands.length : 6) + " " + titles.cli)
    );
    stats.appendChild(el("span", "stat-pill", titles.local));
    top.appendChild(stats);

    const list = el("div", "timeline-list");
    const releases = Array.isArray(manifest.releases) ? manifest.releases.slice(0, 6) : [];
    const previous = new Map(Array.from(root.querySelectorAll("details[data-version]"),
      card => [card.dataset.version, card.open]));
    releases.forEach((rel, idx) => {
      const details = document.createElement("details");
      details.className = "release-card";
      details.dataset.version = rel.version;
      details.open = previous.get(rel.version) ?? (idx === 0);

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
        group.appendChild(el("span", "cat-pill cat-" + cat.toLowerCase(), labels?.[cat] ?? cat));
        const ul = el("ul", "release-bullets");
        for (const item of items) {
          const li = el("li", "");
          const translation = window.MEGAMAN_RELEASE_TEXT?.[item]?.[lang];
          if (lang !== "en" && !translation) {
            li.lang = "en";
            li.dir = "ltr";
            li.appendChild(el("span", "cat-pill", "English"));
          }
          appendFormattedText(li, translation || item);
          ul.appendChild(li);
        }
        group.appendChild(ul);
        body.appendChild(group);
      }
      details.appendChild(body);
      list.appendChild(details);
    });

    root.replaceChildren(top, list);
  }

  function init() {
    renderLevels();
    fetch(document.documentElement.dataset.manifest)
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
