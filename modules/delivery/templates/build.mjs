import { writeFileSync } from "node:fs";
import PizZip from "pizzip";

// 158: the release note template, one for PROD and UAT, written here as plain WordprocessingML so every part of it can
// be read and reviewed. No vendor branding, images or document properties: every amax workspace gets the same note.
// Run `node modules/delivery/templates/build.mjs` after editing; it writes release-note.docx (open it in Word to look)
// and release-note-templates.ts (the bytes the module bundles, so the note renders on every host without file reads).
// Tags are docxtemplater's: {field}, and {#list}…{/list} across a table row to repeat it.

const dir = new URL("./", import.meta.url);
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const INK = "1F2937", MUTED = "6B7280", LINE = "D1D5DB", HEAD_FILL = "F3F4F6";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const run = (text, rpr = "") => `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
const para = (text, { style, rpr, align, after } = {}) => {
  const ppr = [style && `<w:pStyle w:val="${style}"/>`, after !== undefined && `<w:spacing w:after="${after}"/>`, align && `<w:jc w:val="${align}"/>`].filter(Boolean).join("");
  return `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${text ? run(text, rpr) : ""}</w:p>`;
};

/** A full-width table: a shaded header row, then rows of cells. Widths are in fiftieths of a percent. */
function table(widths, header, rows) {
  const cell = (text, w, head) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="pct"/>${head ? `<w:shd w:val="clear" w:color="auto" w:fill="${HEAD_FILL}"/>` : ""}</w:tcPr>${para(text, { style: "TableText", rpr: head ? "<w:b/>" : "", after: 0 })}</w:tc>`;
  const row = (cells, head) => `<w:tr>${head ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}${cells.map((c, i) => cell(c, widths[i], head)).join("")}</w:tr>`;
  const border = (side) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="${LINE}"/>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(border).join("")}</w:tblBorders>`
    + `<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr>`
    + `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${Math.round((w / 5000) * 9638)}"/>`).join("")}</w:tblGrid>`
    + row(header, true) + rows.map((r) => row(r, false)).join("") + `</w:tbl>${para("", { after: 120 })}`;
}

const ISSUES = [[900, 900, 1900, 650, 650], ["Issue type", "Issue key", "Summary", "Priority", "Status"], [["", "", "", "", ""]]];

const body = [
  para("{noteTitle}", { style: "Title" }),
  para("{project}", { style: "Subtitle" }),
  para("Version {version} · {date}", { style: "Subtitle", after: 360 }),

  para("Document control", { style: "Heading1" }),
  table([1100, 2400, 1500], ["", "Name", "Date"], [["Prepared", "{preparedBy}", "{preparedOn}"], ["Reviewed", "", ""]]),
  table([1300, 1300, 1300, 1100], ["Project", "Version", "Date released", "Environment"], [["{project}", "{version}", "{date}", "{env}"]]),

  para("1. Versions", { style: "Heading1" }),
  table([1300, 3700], ["Version", "Summary"], [["{#deployments}{version}", "Deployed to {environment} on {date} by {by}{/deployments}"]]),

  para("2. {env} URLs", { style: "Heading1" }),
  para("{env} URL: "),

  para("3. Features", { style: "Heading1" }),
  table([500, 3300, 1200], ["#", "Feature", "Phase"], [["{#features}{n}", "{key}: {title}", "{phase}{/features}"]]),

  para("4. Resolved issues", { style: "Heading1" }),
  table(...ISSUES),

  para("5. Known issues", { style: "Heading1" }),
  table(...ISSUES),

  para("6. Patch notes", { style: "Heading1" }),
  para(""),
].join("");

// A4, 2 cm margins; the footer names the note and counts pages.
const sect = `<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter"/><w:pgSz w:w="11906" w:h="16838"/>`
  + `<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>`;
const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}${sect}</w:body></w:document>`;

const field = (instr) => `<w:fldSimple w:instr=" ${instr} "><w:r><w:t>1</w:t></w:r></w:fldSimple>`;
const footer = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${W}><w:p><w:pPr><w:pStyle w:val="Footer"/>`
  + `<w:tabs><w:tab w:val="right" w:pos="9638"/></w:tabs></w:pPr>${run("{project} · {noteTitle} · {version}")}<w:r><w:tab/></w:r>`
  + `${run("Page ")}${field("PAGE")}${run(" of ")}${field("NUMPAGES")}</w:p></w:ftr>`;

const style = (id, name, ppr, rpr, extra = "") => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/>`
  + `<w:next w:val="Normal"/>${extra}<w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}>`
  + `<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:color w:val="${INK}"/>`
  + `<w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="en-GB"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>`
  + `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>`
  + style("Title", "Title", `<w:spacing w:before="1200" w:after="120"/>`, `<w:b/><w:sz w:val="48"/><w:szCs w:val="48"/>`)
  + style("Subtitle", "Subtitle", `<w:spacing w:after="60"/>`, `<w:color w:val="${MUTED}"/><w:sz w:val="26"/><w:szCs w:val="26"/>`)
  + style("Heading1", "heading 1", `<w:keepNext/><w:spacing w:before="320" w:after="120"/><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="4" w:color="${LINE}"/></w:pBdr><w:outlineLvl w:val="0"/>`, `<w:b/><w:sz w:val="28"/><w:szCs w:val="28"/>`)
  + style("TableText", "Table Text", `<w:spacing w:after="0"/>`, `<w:sz w:val="19"/><w:szCs w:val="19"/>`)
  + style("Footer", "footer", `<w:spacing w:after="0"/>`, `<w:color w:val="${MUTED}"/><w:sz w:val="16"/><w:szCs w:val="16"/>`)
  + `</w:styles>`;

const parts = {
  "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`
    + `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
    + `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>`
    + `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>`
    + `<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>`
    + `<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>`
    + `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>`
    + `<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`,
  "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`
    + `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>`
    + `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>`
    + `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`,
  "word/_rels/document.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`
    + `<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
    + `<Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>`
    + `<Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`,
  "word/document.xml": document,
  "word/styles.xml": styles,
  "word/settings.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings ${W}><w:defaultTabStop w:val="720"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`,
  "word/footer1.xml": footer,
  "docProps/core.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">`
    + `<dc:title>Release Note</dc:title><dc:creator>amax</dc:creator></cp:coreProperties>`,
  "docProps/app.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>amax</Application></Properties>`,
};

// A fixed timestamp on every entry, so the same source always builds the same bytes.
const zip = new PizZip();
for (const [name, xml] of Object.entries(parts)) zip.file(name, xml, { date: new Date("2026-01-01T00:00:00Z"), createFolders: false });
const docx = zip.generate({ type: "nodebuffer", compression: "DEFLATE" });
writeFileSync(new URL("release-note.docx", dir), docx);
writeFileSync(new URL("release-note-templates.ts", dir),
  `// Generated by build.mjs (release-note.docx). Don't edit.\nexport const RELEASE_NOTE_TEMPLATE = "${docx.toString("base64")}";\n`);
