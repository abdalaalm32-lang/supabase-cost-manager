import type ExcelJS from "exceljs";

export interface ReportDetailSection {
  title: string;
  columns: { key: string; label: string }[];
  data: Record<string, unknown>[];
}

export const escapeReportText = (value: unknown): string => String(value ?? "—")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export const formatReportDetailValue = (value: unknown): unknown => typeof value === "number"
  ? value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : value;

export function detailSectionsHTML(sections: ReportDetailSection[] = []): string {
  return sections.map(section => `<section style="margin-top:16px;">
    <h2 style="font-size:12px;margin-bottom:6px;">${escapeReportText(section.title)}</h2>
    <table><thead><tr>${section.columns.map(c => `<th>${escapeReportText(c.label)}</th>`).join("")}</tr></thead>
    <tbody>${section.data.map(row => `<tr>${section.columns.map(c => `<td>${escapeReportText(formatReportDetailValue(row[c.key]))}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${section.columns.length}">لا توجد تفاصيل</td></tr>`}</tbody></table>
  </section>`).join("");
}

export function appendDetailWorksheet(wb: ExcelJS.Workbook, sections: ReportDetailSection[] = []): void {
  if (!sections.length) return;
  const ws = wb.addWorksheet("تفاصيل العمليات");
  ws.views = [{ rightToLeft: true }];
  ws.properties.defaultColWidth = 22;
  ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  for (const section of sections) {
    const title = ws.addRow([section.title]);
    ws.mergeCells(title.number, 1, title.number, section.columns.length);
    title.font = { name: "Cairo", bold: true, size: 12 };
    const header = ws.addRow(section.columns.map(c => c.label));
    header.font = { name: "Cairo", bold: true };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EEEE" } };
    for (const data of section.data) {
      const row = ws.addRow(section.columns.map(c => data[c.key] ?? "—"));
      row.font = { name: "Cairo", size: 10 };
      row.eachCell(cell => {
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        if (typeof cell.value === "number") cell.numFmt = "#,##0.00";
      });
    }
    ws.addRow([]);
  }
}