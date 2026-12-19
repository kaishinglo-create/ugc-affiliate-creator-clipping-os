import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { stopGateActive, StopGateError } from '../stop-gate.js';

function assertStopCleared(action: string): void {
  if (stopGateActive()) throw new StopGateError(`kdp.export.${action}`);
}

export type BookFixture = {
  title: string;
  author: string;
  language: string;
  chapters: Array<{ title: string; body: string }>;
};

export type ExportArtifact = { format: 'PDF'|'EPUB'; filePath: string; sha256: string; bytes: number };

function sha256(buf: Buffer): string { return createHash('sha256').update(buf).digest('hex'); }
function escPdfText(s: string): string { return s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)').replace(/[^\x20-\x7EäöüÄÖÜß]/g,'?'); }

export function renderMinimalPdf(book: BookFixture): Buffer {
  assertStopCleared('render_pdf');
  const lines: string[] = [];
  lines.push(`%PDF-1.4`);
  const objects: string[] = [];
  const addObj = (body: string) => { objects.push(body); return objects.length; };
  const fontObj = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pages: number[] = [];
  const contentObjs: number[] = [];
  const pageTexts = [
    `${book.title}`,
    `Autor: ${book.author}`,
    `Sprache: ${book.language}`,
    '',
    'Inhaltsverzeichnis',
    ...book.chapters.map((c, i) => `${i+1}. ${c.title}`),
    '',
    ...book.chapters.flatMap((c, i) => [`Kapitel ${i+1}: ${c.title}`, ...c.body.split(/\n/).slice(0,40), ''])
  ];
  // paginate by ~40 lines
  const chunkSize = 40;
  for (let i=0;i<pageTexts.length;i+=chunkSize){
    const chunk = pageTexts.slice(i,i+chunkSize);
    let stream = 'BT /F1 12 Tf 50 800 Td 14 TL ';
    for (const line of chunk) {
      stream += `(${escPdfText(line).slice(0,200)}) Tj T* `;
    }
    stream += 'ET';
    const contentObj = addObj(`<< /Length ${Buffer.byteLength(stream,'utf8')} >>\nstream\n${stream}\nendstream`);
    contentObjs.push(contentObj);
  }
  // reserve pages tree object index: page objects come next, then pages tree, then catalog
  const pagesTreeObjIndex = objects.length + contentObjs.length + 1;
  // create page objects
  for (const contentObj of contentObjs) {
    const pageObj = addObj(`<< /Type /Page /Parent ${pagesTreeObjIndex} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontObj} 0 R >> >> /Contents ${contentObj} 0 R >>`);
    pages.push(pageObj);
  }
  // pages tree
  const actualPagesTreeObj = addObj(`<< /Type /Pages /Kids [${pages.map(n=>`${n} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  if (actualPagesTreeObj !== pagesTreeObjIndex) throw new Error('PDF_PAGES_TREE_INDEX_MISMATCH');
  // catalog
  const catalogObj = addObj(`<< /Type /Catalog /Pages ${actualPagesTreeObj} 0 R >>`);
  // assemble
  let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const xref: number[] = [0];
  for (let i=0;i<objects.length;i++){
    xref.push(Buffer.byteLength(pdf,'utf8'));
    pdf += `${i+1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(pdf,'utf8');
  pdf += `xref\n0 ${objects.length+1}\n`;
  pdf += `0000000000 65535 f \n`;
  for (let i=1;i<xref.length;i++) pdf += `${String(xref[i]).padStart(10,'0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length+1} /Root ${catalogObj} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

function crc32(buf: Buffer): number {
  let crc = ~0 >>> 0;
  for (let i=0;i<buf.length;i++){
    crc ^= buf[i];
    for (let j=0;j<8;j++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
  }
  return (~crc) >>> 0;
}
function le16(n:number){ const b=Buffer.alloc(2); b.writeUInt16LE(n&0xffff,0); return b; }
function le32(n:number){ const b=Buffer.alloc(4); b.writeUInt32LE(n>>>0,0); return b; }

export function renderMinimalEpub(book: BookFixture): Buffer {
  assertStopCleared('render_epub');
  const files: Array<{name:string; data:Buffer}> = [];
  files.push({name:'mimetype', data: Buffer.from('application/epub+zip','utf8')});
  const container = `<?xml version="1.0"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`;
  files.push({name:'META-INF/container.xml', data: Buffer.from(container,'utf8')});
  const chaptersXhtml = book.chapters.map((c,i)=>`<section><h2>${escapeXml(c.title)}</h2><p>${escapeXml(c.body)}</p></section>`).join('\n');
  const content = `<?xml version="1.0" encoding="utf-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${escapeXml(book.title)}</title></head><body><h1>${escapeXml(book.title)}</h1><p>Autor: ${escapeXml(book.author)}</p><h2>Inhaltsverzeichnis</h2><ol>${book.chapters.map(c=>`<li>${escapeXml(c.title)}</li>`).join('')}</ol>${chaptersXhtml}</body></html>`;
  files.push({name:'OEBPS/content.xhtml', data: Buffer.from(content,'utf8')});
  const opf = `<?xml version="1.0" encoding="utf-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">urn:uuid:fixture</dc:identifier><dc:title>${escapeXml(book.title)}</dc:title><dc:language>${escapeXml(book.language)}</dc:language><dc:creator>${escapeXml(book.author)}</dc:creator></metadata><manifest><item id="content" href="content.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="content"/></spine></package>`;
  files.push({name:'OEBPS/content.opf', data: Buffer.from(opf,'utf8')});
  // ZIP stored
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const nameBuf = Buffer.from(f.name,'utf8');
    const crc = crc32(f.data);
    const local = Buffer.concat([Buffer.from('PK\x03\x04'), le16(20), le16(0), le16(0), le16(0), le16(0), le32(crc), le32(f.data.length), le32(f.data.length), le16(nameBuf.length), le16(0), nameBuf, f.data]);
    localParts.push(local);
    const central = Buffer.concat([Buffer.from('PK\x01\x02'), le16(20), le16(20), le16(0), le16(0), le16(0), le16(0), le32(crc), le32(f.data.length), le32(f.data.length), le16(nameBuf.length), le16(0), le16(0), le16(0), le16(0), le32(0), le32(offset), nameBuf]);
    centralParts.push(central);
    offset += local.length;
  }
  const centralStart = offset;
  const centralBuf = Buffer.concat(centralParts);
  const end = Buffer.concat([Buffer.from('PK\x05\x06'), le16(0), le16(0), le16(files.length), le16(files.length), le32(centralBuf.length), le32(centralStart), le16(0)]);
  return Buffer.concat([...localParts, centralBuf, end]);
}

function escapeXml(s:string){ return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;'); }

export function exportFixtureBook(outDir: string, book: BookFixture): { artifacts: ExportArtifact[]; manifestPath: string; manifestSha256: string } {
  assertStopCleared('fixture_export');
  const pdf = renderMinimalPdf(book);
  assertStopCleared('before_write_pdf');
  const epub = renderMinimalEpub(book);
  assertStopCleared('before_write_epub');
  fs.mkdirSync(outDir, { recursive: true });
  const pdfPath = path.join(outDir, 'book.pdf');
  const epubPath = path.join(outDir, 'book.epub');
  const manifestPath = path.join(outDir, 'manifest.json');
  const tmpPdf = pdfPath + '.tmp';
  const tmpEpub = epubPath + '.tmp';
  const tmpManifest = manifestPath + '.tmp';
  try {
    assertStopCleared('write_pdf');
    fs.writeFileSync(tmpPdf, pdf);
    assertStopCleared('write_epub');
    fs.writeFileSync(tmpEpub, epub);
    const artifacts: ExportArtifact[] = [
      { format:'PDF', filePath: pdfPath, sha256: sha256(pdf), bytes: pdf.length },
      { format:'EPUB', filePath: epubPath, sha256: sha256(epub), bytes: epub.length },
    ];
    const manifest = { generatedAt: new Date().toISOString(), book: { title: book.title, author: book.author, language: book.language, chapterCount: book.chapters.length }, artifacts, note: 'LOCAL_ONLY deterministic fixture export. Not a KDP upload. Not print-certification proof.' };
    const manifestBuf = Buffer.from(JSON.stringify(manifest, null, 2));
    assertStopCleared('write_manifest');
    fs.writeFileSync(tmpManifest, manifestBuf);
    // Re-check STOP after the last temporary write, before any final artifact is exposed.
    assertStopCleared('finalize');
    // These renames are sequential; this is not a transactional multi-file commit.
    fs.renameSync(tmpPdf, pdfPath);
    fs.renameSync(tmpEpub, epubPath);
    fs.renameSync(tmpManifest, manifestPath);
    return { artifacts, manifestPath, manifestSha256: sha256(manifestBuf) };
  } catch (e) {
    for (const f of [tmpPdf, tmpEpub, tmpManifest]) { try { fs.unlinkSync(f); } catch {} }
    throw e;
  }
}
