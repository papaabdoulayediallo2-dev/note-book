export interface PdfJpegPageInput {
  jpegBytes: Uint8Array;
  widthPt: number;
  heightPt: number;
  pixelWidth: number;
  pixelHeight: number;
}

/**
 * Pure offline PDF 1.4 multi-page generator embedding JPEG streams directly
 * with zero external runtime dependencies.
 */
export function buildMultiPagePdfFromJpegs(pages: PdfJpegPageInput[]): Uint8Array {
  if (pages.length === 0) {
    throw new Error('Aucune page à exporter en PDF.');
  }

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // 1-indexed PDF objects; index 0 is free object
  let byteLen = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    byteLen += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    byteLen += b.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Object 1: Catalog
  // Object 2: Pages root
  // For page i (0-based):
  //   pageObj = 3 + i * 3
  //   contentObj = 4 + i * 3
  //   imageObj = 5 + i * 3
  const pageObjIds = pages.map((_, i) => 3 + i * 3);

  offsets[1] = byteLen;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets[2] = byteLen;
  pushStr(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`,
  );

  pages.forEach((pg, i) => {
    const pId = 3 + i * 3;
    const cId = 4 + i * 3;
    const imgId = 5 + i * 3;
    const wPt = Math.round(pg.widthPt * 100) / 100;
    const hPt = Math.round(pg.heightPt * 100) / 100;

    offsets[pId] = byteLen;
    pushStr(
      `${pId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${cId} 0 R >>\nendobj\n`,
    );

    const drawCmd = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`;
    offsets[cId] = byteLen;
    pushStr(`${cId} 0 obj\n<< /Length ${drawCmd.length} >>\nstream\n${drawCmd}endstream\nendobj\n`);

    offsets[imgId] = byteLen;
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.pixelWidth} /Height ${pg.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpegBytes.length} >>\nstream\n`,
    );
    pushBytes(pg.jpegBytes);
    pushStr('\nendstream\nendobj\n');
  });

  const xrefOffset = byteLen;
  const totalObjs = 2 + pages.length * 3;
  pushStr(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`);
  for (let objId = 1; objId <= totalObjs; objId += 1) {
    const offStr = String(offsets[objId] ?? 0).padStart(10, '0');
    pushStr(`${offStr} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const merged = new Uint8Array(byteLen);
  let pos = 0;
  for (const ch of chunks) {
    merged.set(ch, pos);
    pos += ch.length;
  }
  return merged;
}
