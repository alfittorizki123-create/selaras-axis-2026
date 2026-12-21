import { formatDateID, isDueSoon, isOverdue, offsetDate } from './format.js';
import { buildTeamSummary, getMemberTaskStats } from './summary.js';
import { getTaskStatusLabel } from './taskStatus.js';

const encoder = new TextEncoder();

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Mengemas array { name, content } menjadi arsip ZIP standar (metode STORE / 0)
 * agar valid dibuka sebagai file .xlsx di Excel, Google Sheets, dan LibreOffice.
 */
function createZipUint8Array(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  entries.forEach(({ name, content }) => {
    const nameBytes = encoder.encode(name);
    const dataBytes = typeof content === 'string' ? encoder.encode(content) : content;
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // Version needed: 2.0
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Compression: STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, dataBytes);
    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  });

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLength = offset + centralSize + endRecord.length;
  const output = new Uint8Array(totalLength);
  let cursor = 0;

  [...localParts, ...centralParts, endRecord].forEach((part) => {
    output.set(part, cursor);
    cursor += part.length;
  });

  return output;
}

function xmlEscape(value) {
  // eslint-disable-next-line no-control-regex
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isoDateToExcelSerial(isoDate) {
  if (typeof isoDate !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const utcMs = Date.UTC(y, m - 1, d);
  if (!Number.isFinite(utcMs)) return null;
  const excelEpochMs = Date.UTC(1899, 11, 30);
  return Math.round((utcMs - excelEpochMs) / 86400000);
}

function colIndexToLetter(indexZeroBased) {
  let n = indexZeroBased + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function renderCellXml(rowNum, colIdx, value, styleId = 0) {
  const ref = `${colIndexToLetter(colIdx)}${rowNum}`;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<c r="${ref}" s="${styleId}"><v>${value}</v></c>`;
  }
  return `<c r="${ref}" t="inlineStr" s="${styleId}"><is><t xml:space="preserve">${xmlEscape(
    value
  )}</t></is></c>`;
}

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="dd mmm yyyy"/>
  </numFmts>
  <fonts count="7">
    <font><sz val="10"/><color rgb="FF1F1F1F"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FF1F1F1F"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF525252"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF1F1F1F"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFBE123C"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF15803D"/><name val="Calibri"/></font>
  </fonts>
  <fills count="7">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1F1F1F"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF6F7ED"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFF1F2"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF0FDF4"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD4D4D4"/></left>
      <right style="thin"><color rgb="FFD4D4D4"/></right>
      <top style="thin"><color rgb="FFD4D4D4"/></top>
      <bottom style="thin"><color rgb="FFD4D4D4"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="13">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="5" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="6" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`;

function buildSheetXml({ projects, members, tasks, selectedProjectId = 'all' }) {
  const summary = buildTeamSummary({ projects, members, tasks, selectedProjectId });
  const scopedTasks =
    selectedProjectId === 'all'
      ? tasks
      : tasks.filter((t) => t.projectId === selectedProjectId);

  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const memberMap = new Map(members.map((m) => [m.id, m]));

  const rowsXml = [];
  let rowNum = 1;

  const pushRow = (cells, height = 22) => {
    const cellXml = cells
      .map((cell, idx) =>
        cell ? renderCellXml(rowNum, idx, cell.value, cell.style ?? 0) : ''
      )
      .filter(Boolean)
      .join('');
    rowsXml.push(`<row r="${rowNum}" ht="${height}" customHeight="1">${cellXml}</row>`);
    rowNum += 1;
  };

  // Judul Laporan
  pushRow([{ value: 'LAPORAN PROGRES TIM & RINCIAN TUGAS — SELARAS', style: 1 }], 28);
  pushRow(
    [{ value: `Cakupan: ${summary.scopeLabel}   |   Tanggal Rekap: ${formatDateID(offsetDate(0))}`, style: 2 }],
    20
  );
  rowNum += 1;

  // Tabel 1: Ringkasan Progres
  pushRow([{ value: '1. RINGKASAN PROGRES', style: 3 }], 22);
  pushRow(
    [
      { value: 'Indikator', style: 4 },
      { value: 'Nilai', style: 4 },
      { value: 'Keterangan', style: 4 },
    ],
    24
  );
  const summaryRows = [
    [
      'Cakupan Proyek',
      summary.stats.projectCount,
      summary.stats.completedProjectCount > 0
        ? `${summary.stats.activeProjectCount} aktif, ${summary.stats.completedProjectCount} selesai`
        : 'Jumlah proyek dalam laporan',
    ],
    ['Total Tugas', summary.stats.total, 'Seluruh tugas tercatat pada cakupan ini'],
    ['Tugas Selesai', `${summary.stats.done} (${summary.stats.percent}%)`, 'Persentase penyelesaian saat ini'],
    ['Tugas Aktif', summary.stats.active, 'Belum dimulai & sedang dikerjakan'],
    ['Tugas Terhambat', summary.stats.blockedCount, summary.stats.blockedCount > 0 ? 'Membutuhkan tindak lanjut Lead' : 'Tidak ada hambatan aktif'],
    ['Lewat Tenggat', summary.stats.overdueCount, summary.stats.overdueCount > 0 ? 'Perlu segera ditindaklanjuti' : 'Semua tenggat aman'],
  ];
  summaryRows.forEach(([label, val, note], idx) => {
    const striped = idx % 2 === 1;
    const isAlertRow =
      (label === 'Lewat Tenggat' && summary.stats.overdueCount > 0) ||
      (label === 'Tugas Terhambat' && summary.stats.blockedCount > 0);
    pushRow(
      [
        { value: label, style: striped ? 7 : 5 },
        { value: val, style: isAlertRow ? 9 : striped ? 8 : 6 },
        { value: note, style: striped ? 7 : 5 },
      ],
      22
    );
  });

  rowNum += 1;

  // Tabel 2: Rincian Daftar Tugas
  pushRow([{ value: '2. TABEL RINCIAN TUGAS', style: 3 }], 22);
  const taskHeaderRowNum = rowNum;
  pushRow(
    [
      { value: 'No', style: 4 },
      { value: 'Judul Tugas', style: 4 },
      { value: 'Deskripsi', style: 4 },
      { value: 'Proyek', style: 4 },
      { value: 'Penanggung Jawab', style: 4 },
      { value: 'Status', style: 4 },
      { value: 'Hambatan', style: 4 },
      { value: 'Sub-tugas', style: 4 },
      { value: 'Tenggat', style: 4 },
      { value: 'Keterangan Tenggat', style: 4 },
      { value: 'Lampiran', style: 4 },
      { value: 'Komentar', style: 4 },
    ],
    26
  );

  if (scopedTasks.length === 0) {
    pushRow(
      [
        { value: '-', style: 6 },
        { value: 'Belum ada tugas pada cakupan proyek ini.', style: 5 },
      ],
      24
    );
  } else {
    scopedTasks.forEach((task, idx) => {
      const proj = projectMap.get(task.projectId);
      const owner = memberMap.get(task.assigneeId);
      const subs = Array.isArray(task.subtasks) ? task.subtasks : [];
      const subDone = subs.filter((s) => s.done).length;
      const subSummary = subs.length > 0 ? `${subDone} dari ${subs.length} selesai` : '-';

      const overdue = isOverdue(task.dueDate, task.status);
      const soon = isDueSoon(task.dueDate, task.status, 3);
      const dueNote = overdue
        ? 'Lewat Tenggat'
        : soon
          ? 'Tenggat Dekat'
          : task.status === 'done'
            ? 'Selesai'
            : 'Sesuai Jadwal';

      const striped = idx % 2 === 1;
      const leftStyle = striped ? 7 : 5;
      const centerStyle = striped ? 8 : 6;
      const dateStyle = striped ? 12 : 11;
      const statusStyle = task.status === 'done' ? 10 : centerStyle;
      const dueStyle = overdue ? 9 : task.status === 'done' ? 10 : centerStyle;

      const attachmentCount = Array.isArray(task.attachments) ? task.attachments.length : 0;
      const commentCount = Array.isArray(task.comments) ? task.comments.length : 0;
      const isBlockedActive = task.status !== 'done' && task.blocked === true;
      const blockerText = isBlockedActive
        ? `Terhambat: ${(task.blockerReason || '').trim() || 'Perlu koordinasi'}`
        : '-';
      const blockerStyle = isBlockedActive ? 9 : centerStyle;
      const descText = (task.description || '').trim() || '-';
      const estLines = Math.max(
        1,
        Math.ceil(Math.max(String(task.title ?? '').length / 32, descText.length / 38, blockerText.length / 26))
      );
      const rowHeight = Math.min(68, Math.max(24, estLines * 15 + 6));
      const excelDueDate = isoDateToExcelSerial(task.dueDate);

      pushRow(
        [
          { value: idx + 1, style: centerStyle },
          { value: task.title, style: leftStyle },
          { value: descText, style: leftStyle },
          { value: proj?.name || '-', style: leftStyle },
          { value: owner ? `${owner.name} (${owner.title})` : '-', style: leftStyle },
          { value: getTaskStatusLabel(task.status), style: statusStyle },
          { value: blockerText, style: blockerStyle },
          { value: subSummary, style: centerStyle },
          excelDueDate !== null
            ? { value: excelDueDate, style: dateStyle }
            : { value: formatDateID(task.dueDate), style: centerStyle },
          { value: dueNote, style: dueStyle },
          { value: attachmentCount, style: centerStyle },
          { value: commentCount, style: centerStyle },
        ],
        rowHeight
      );
    });
  }

  const lastTaskRowNum = Math.max(taskHeaderRowNum, rowNum - 1);
  rowNum += 1;

  // Tabel 3: Rekap Beban Kerja Anggota Tim
  pushRow([{ value: '3. REKAP BEBAN KERJA ANGGOTA TIM', style: 3 }], 22);
  pushRow(
    [
      { value: 'No', style: 4 },
      { value: 'Nama Anggota', style: 4 },
      { value: 'Jabatan / Divisi', style: 4 },
      { value: 'Email', style: 4 },
      { value: 'Tugas Aktif', style: 4 },
      { value: 'Tugas Selesai', style: 4 },
      { value: 'Lewat Tenggat', style: 4 },
    ],
    24
  );

  members.forEach((member, idx) => {
    const stat = getMemberTaskStats(member.id, scopedTasks);
    const striped = idx % 2 === 1;
    const leftStyle = striped ? 7 : 5;
    const centerStyle = striped ? 8 : 6;
    pushRow(
      [
        { value: idx + 1, style: centerStyle },
        { value: member.name, style: leftStyle },
        { value: member.title || '-', style: leftStyle },
        { value: member.email || '-', style: leftStyle },
        { value: stat.activeCount, style: centerStyle },
        { value: stat.doneCount, style: centerStyle },
        { value: stat.overdueCount, style: stat.overdueCount > 0 ? 9 : centerStyle },
      ],
      22
    );
  });

  // Lebar kolom proporsional agar seluruh teks langsung rapi tanpa terpotong di Excel
  const colWidths = [8, 34, 38, 28, 28, 16, 28, 18, 15, 19, 11, 11];
  const colsXml = colWidths
    .map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  const lastRowNum = Math.max(1, rowNum - 1);
  const autoFilterXml =
    scopedTasks.length > 0
      ? `\n  <autoFilter ref="A${taskHeaderRowNum}:L${lastTaskRowNum}"/>`
      : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:L${lastRowNum}"/>
  <sheetViews>
    <sheetView workbookViewId="0"/>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml.join('')}</sheetData>${autoFilterXml}
</worksheet>`;
}

/**
 * Menghasilkan buffer Uint8Array file .xlsx asli (OOXML) bertabel rapi siap buka di Excel.
 */
export function buildLaporanXlsxBytes({ projects, members, tasks, selectedProjectId = 'all' }) {
  const sheetXml = buildSheetXml({ projects, members, tasks, selectedProjectId });

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Laporan Tim" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return createZipUint8Array([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: STYLES_XML },
    { name: 'xl/worksheets/sheet1.xml', content: sheetXml },
  ]);
}
