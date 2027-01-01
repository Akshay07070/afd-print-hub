// Formula-injection-safe CSV builder and download helper

export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? "" : String(value);
  // Neutralize spreadsheet formula prefixes
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(headers, rows) {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const dataLines = (rows || []).map((row) =>
    row.map(escapeCsvCell).join(",")
  );
  return [headerLine, ...dataLines].join("\r\n");
}

export function downloadCsv(filename, headers, rows) {
  const csv = buildCsv(headers, rows);
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
