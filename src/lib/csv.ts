/** Semicolons, because Excel with Indonesian settings splits on those. */
export function toCsv(rows: string[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          // Excel would run a cell that starts like this as a formula.
          const safe = /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell;
          return `"${safe.replaceAll('"', '""')}"`;
        })
        .join(";"),
    )
    .join("\r\n");
}

export function downloadCsv(name: string, rows: string[][]) {
  // The BOM tells Excel that the file is UTF-8.
  const url = URL.createObjectURL(
    new Blob(["﻿", toCsv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
