// A gift as a Word file, so it can be opened, finished and sent from wherever it lands. A .docx is a zip of three small XML files,
// which is little enough to write here without a library.
import { crc32 } from 'node:zlib';
const xml = s =>
  String(s)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
  W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  PACKAGE = 'http://schemas.openxmlformats.org/package/2006',
  OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument',
  MAIN = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml';
export const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const run = (text, props = '') => `<w:r><w:rPr>${props}</w:rPr><w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
const BLANK = /(\[[^\]\n]+\])/; // what only the owner knows is marked in yellow
const paragraph = line =>
  `<w:p>${line
    .split(BLANK)
    .filter(Boolean)
    .map(part => run(part, BLANK.test(part) ? '<w:highlight w:val="yellow"/>' : ''))
    .join('')}</w:p>`;
const page = body =>
  `${HEAD}<w:document xmlns:w="${W}"><w:body>${body.replace(/\r/g, '').split('\n').map(paragraph).join('')}` +
  '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>';
const TYPES = `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${MAIN}"/></Types>`;
const RELS = `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}" Target="word/document.xml"/></Relationships>`;

const NEW_YEAR_1980 = 0x21; // zip counts its days from here
/** The parts of a zip entry's header that the file itself and the list at the end have in common. */
function facts(name, data) {
  const h = Buffer.alloc(26);
  h.writeUInt16LE(20, 0); // zip version
  h.writeUInt16LE(0x0800, 2); // names are UTF-8
  h.writeUInt16LE(NEW_YEAR_1980, 8);
  h.writeUInt32LE(crc32(data), 10);
  h.writeUInt32LE(data.length, 14);
  h.writeUInt32LE(data.length, 18);
  h.writeUInt16LE(name.length, 22);
  return h;
}
const u32 = n => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
function zip(entries) {
  const files = [],
    list = [];
  let at = 0;
  for (const [title, text] of entries) {
    const name = Buffer.from(title),
      data = Buffer.from(text),
      h = facts(name, data),
      file = Buffer.concat([u32(0x04034b50), h, name, data]);
    list.push(Buffer.concat([u32(0x02014b50), Buffer.from([20, 0]), h, Buffer.alloc(10), u32(at), name]));
    files.push(file);
    at += file.length;
  }
  const index = Buffer.concat(list),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(index.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...files, index, end]);
}
/** @param {string} body the gift, as text @returns {Buffer} a .docx */
export const wordFile = body =>
  zip([
    ['[Content_Types].xml', TYPES],
    ['_rels/.rels', RELS],
    ['word/document.xml', page(body)],
  ]);
