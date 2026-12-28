export function getMarkdownScript(): string {
  return `
    (function () {
      function escHtml(s) {
        return String(s)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
      }

      function isDangerousHref(href) {
        return /^\\s*(javascript|data|vbscript):/i.test(href);
      }

      function isExternalHref(href) {
        return /^https?:\\/\\//i.test(href);
      }

      function stripHtmlLayoutWrappers(md) {
        return String(md || "")
          .replace(/<\\/?(?:div|p)(?:\\s[^>]*)?>/gi, "")
          .replace(/<br\\s*\\/?>/gi, "\\n");
      }

      function extractHtmlBadges(md, badges, prefix) {
        const stashBadge = (html, original) => {
          const id = prefix + badges.length + "@@";
          badges.push({ html, original: escHtml(original) });
          return id;
        };

        const extractAttr = (attrs, name) => {
          const re = new RegExp(name + "\\\\s*=\\\\s*(?:\\"([^\\"]*)\\"|'([^']*)')", "i");
          const m = attrs.match(re);
          return m ? (m[1] !== undefined ? m[1] : m[2] || "") : "";
        };

        let out = String(md || "").replace(
          /<a\\b([^>]*)>\\s*<img\\b([^>]*)\\/?>\\s*<\\/a>/gi,
          (full, aAttrs, imgAttrs) => {
            const alt = extractAttr(imgAttrs, "alt").trim();
            if (!alt) return full;
            const href = extractAttr(aAttrs, "href").trim();
            const safeLabel = escHtml(alt);
            if (href && !isDangerousHref(href) && isExternalHref(href)) {
              return stashBadge(
                '<a class="md-badge" href="' +
                  escHtml(href) +
                  '" target="_blank" rel="noopener noreferrer">' +
                  safeLabel +
                  "</a>", full
              );
            }
            return stashBadge('<span class="md-badge">' + safeLabel + "</span>", full);
          }
        );

        out = out.replace(/<img\\b([^>]*)\\/?>/gi, (full, imgAttrs) => {
          const alt = extractAttr(imgAttrs, "alt").trim();
          if (!alt) return full;
          return stashBadge('<span class="md-badge">' + escHtml(alt) + "</span>", full);
        });

        return out;
      }

      function formatInlineCodeAndEmphasis(text) {
        const tokens = [];
        const stash = (html) => {
          const id = "\\u0000TOK" + tokens.length + "\\u0000";
          tokens.push(html);
          return id;
        };

        let out = text.replace(/\`([^\`]+)\`/g, (_, code) => {
          return stash("<code>" + code + "</code>");
        });
        out = out.replace(/\\*\\*([^*]+)\\*\\*/g, "<strong>$1</strong>");
        out = out.replace(/\\*([^*]+)\\*/g, "<em>$1</em>");

        return out.replace(/\\u0000TOK(\\d+)\\u0000/g, (_, idx) => tokens[Number(idx)]);
      }

      function renderInline(escapedText) {
        const tokens = [];
        const stash = (html) => {
          const id = "\\u0000LNK" + tokens.length + "\\u0000";
          tokens.push(html);
          return id;
        };

        let out = escapedText.replace(/\\[([^\\]]+)\\]\\(([^)\\s]+)\\)/g, (_, label, rawHref) => {
          const href = rawHref.trim();
          const renderedLabel = formatInlineCodeAndEmphasis(label);

          if (isDangerousHref(href)) {
            return stash('<span class="blocked-link">' + renderedLabel + "</span>");
          }
          if (isExternalHref(href)) {
            return stash(
              '<a class="ext-link" href="' +
                href +
                '" target="_blank" rel="noopener noreferrer">' +
                renderedLabel +
                "</a>"
            );
          }

          const cleanPath = href.replace(/^\\.\\//, "").split("#")[0];
          if (/\\.md$/i.test(cleanPath)) {
            return stash(
              '<a href="#" class="wikilink md-link" data-wikilink="' +
                cleanPath +
                '">' +
                renderedLabel +
                "</a>"
            );
          }

          return stash('<span class="file-badge" title="' + href + '">' + renderedLabel + "</span>");
        });

        out = out.replace(/\\[\\[([^\\]]+)\\]\\]/g, (_, rawTarget) => {
          const parts = rawTarget.split("|");
          const target = parts[0].trim();
          const label = (parts[1] || parts[0]).trim();
          const exists = typeof window.megamanNoteExists === "function" ? window.megamanNoteExists(target) : true;
          const cls = exists ? "wikilink" : "wikilink wikilink-ghost";
          const prefix = exists ? "" : "+ ";
          const ariaAttr = exists ? "" : ' aria-label="Create note ' + label + '"';
          return stash(
            '<button type="button" class="' + cls + '" data-wikilink="' + target + '"' + ariaAttr + ">" +
              prefix + label +
            "</button>"
          );
        });

        out = formatInlineCodeAndEmphasis(out);
        return out.replace(/\\u0000LNK(\\d+)\\u0000/g, (_, idx) => tokens[Number(idx)]);
      }

      function splitTableRow(line) {
        let trimmed = line.trim();
        if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
        if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
        return trimmed.split("|").map((c) => c.trim());
      }

      function isTableSeparator(line) {
        const trimmed = line.trim();
        if (!trimmed.includes("|") && !trimmed.includes("-")) return false;
        const cells = splitTableRow(trimmed);
        return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
      }

      function renderMarkdown(md) {
        const cleaned = stripHtmlLayoutWrappers(md);
        const badges = [];
        // Allocate a marker namespace absent from the input; literal placeholders
        // cannot reference a generated badge. No marker is restored as HTML in
        // an attribute, code span, or existing link.
        const occupied = new Set(Array.from(cleaned.matchAll(/@@MM_BADGE_([0-9]+)_/g), (m) => m[1]));
        let n = 0;
        while (occupied.has(String(n))) n++;
        const badgePrefix = "@@MM_BADGE_" + n + "_";
        const withBadges = extractHtmlBadges(cleaned, badges, badgePrefix);
        const escaped = escHtml(withBadges);
        const codeBlocks = [];
        const withPlaceholders = escaped.replace(/\`\`\`([\\s\\S]*?)\`\`\`/g, (_, code) => {
          const id = "@@CODEBLOCK_" + codeBlocks.length + "@@";
          codeBlocks.push("<pre><code>" + code.replace(/^\\n/, "") + "</code></pre>");
          return id;
        });

        const lines = withPlaceholders.split(/\\r?\\n/);
        const out = [];
        let i = 0;

        while (i < lines.length) {
          const line = lines[i];

          if (/^@@CODEBLOCK_(\\d+)@@$/.test(line.trim())) {
            const idx = Number(line.trim().match(/^@@CODEBLOCK_(\\d+)@@$/)[1]);
            out.push(codeBlocks[idx]);
            i++;
            continue;
          }

          if (
            line.includes("|") &&
            i + 1 < lines.length &&
            isTableSeparator(lines[i + 1])
          ) {
            const headers = splitTableRow(line);
            i += 2;
            const rows = [];
            while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") {
              rows.push(splitTableRow(lines[i]));
              i++;
            }
            const thead =
              "<thead><tr>" +
              headers.map((h) => "<th>" + renderInline(h) + "</th>").join("") +
              "</tr></thead>";
            const tbody =
              "<tbody>" +
              rows
                .map(
                  (r) =>
                    "<tr>" +
                    r.map((c) => "<td>" + renderInline(c) + "</td>").join("") +
                    "</tr>"
                )
                .join("") +
              "</tbody>";
            out.push('<div class="table-wrap"><table>' + thead + tbody + "</table></div>");
            continue;
          }

          if (/^&gt;\\s?/.test(line)) {
            const quoteLines = [];
            while (i < lines.length && /^&gt;\\s?/.test(lines[i])) {
              quoteLines.push(renderInline(lines[i].replace(/^&gt;\\s?/, "")));
              i++;
            }
            out.push('<blockquote dir="auto">' + quoteLines.join("<br>") + "</blockquote>");
            continue;
          }

          const h3 = line.match(/^### (.+)$/);
          if (h3) {
            out.push("<h3>" + renderInline(h3[1]) + "</h3>");
            i++;
            continue;
          }
          const h2 = line.match(/^## (.+)$/);
          if (h2) {
            out.push("<h2>" + renderInline(h2[1]) + "</h2>");
            i++;
            continue;
          }
          const h1 = line.match(/^# (.+)$/);
          if (h1) {
            out.push("<h1>" + renderInline(h1[1]) + "</h1>");
            i++;
            continue;
          }

          if (line.trim() === "") {
            out.push("<br>");
            i++;
            continue;
          }

          out.push("<p>" + renderInline(line) + "</p>");
          i++;
        }

        let literalDepth = 0;
        const marker = new RegExp(badgePrefix + "([0-9]+)@@", "g");
        // All input markup/attributes have been escaped above; these tags are
        // renderer-generated. Restore badge HTML only in text-node context.
        return out.join("").replace(/<[^>]*>|[^<]+/g, (part) => {
          const isTag = part.startsWith("<");
          if (isTag && /^<\\/(?:code|a)>/i.test(part)) literalDepth = Math.max(0, literalDepth - 1);
          const rendered = part.replace(marker, (match, idx) => {
            const badge = badges[Number(idx)];
            if (!badge) return match;
            return isTag || literalDepth > 0 ? badge.original : badge.html;
          });
          if (isTag && /^<(?:code|a)(?:[ >])/i.test(part)) literalDepth++;
          return rendered;
        });
      }

      window.megamanEscHtml = escHtml;
      window.megamanRenderMarkdown = renderMarkdown;
    })();
  `;
}
