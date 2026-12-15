import { getLanguage } from '@/i18n';

/**
 * Export CSV lisible par Excel, selon la langue de l'interface : en français, séparateur « ; »
 * et décimales avec une virgule ; en anglais, séparateur « , » et point décimal. BOM UTF-8.
 */
export function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const french = getLanguage() === 'fr';
  const separator = french ? ';' : ',';
  const cell = (v: string | number | null | undefined) => {
    if (v === null || v === undefined) return '';
    const text = typeof v === 'number' ? (french ? String(v).replace('.', ',') : String(v)) : v;
    return /[";,\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [headers, ...rows].map((r) => r.map(cell).join(separator)).join('\r\n');
}

export function downloadCsv(fileName: string, content: string) {
  const blob = new Blob(['﻿', content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
