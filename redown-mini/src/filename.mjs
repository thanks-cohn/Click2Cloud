import { issue } from './contract.mjs';

const suffixes = new Map([
  ['image/jpeg', ['jpg', 'jpeg', 'jpe']], ['image/png', ['png']], ['image/gif', ['gif']],
  ['image/webp', ['webp']], ['image/avif', ['avif']], ['application/pdf', ['pdf']],
  ['text/plain', ['txt', 'text']], ['application/zip', ['zip']],
  ['video/mp4', ['mp4', 'm4v']], ['audio/mpeg', ['mp3']]
]);
const mimeAliases = new Map([['image/jpg', 'image/jpeg'], ['image/pjpeg', 'image/jpeg'],
  ['application/x-zip-compressed', 'application/zip']]);
const activeSuffix = /^(?:apk|app|bat|cmd|com|cpl|dll|exe|hta|html?|inf|iso|jar|js|jse|lnk|msi|msp|ps1|reg|scr|svgz?|url|vb[es]?|ws[cfh]|xhtml)$/iu;
const activeMime = /(?:javascript|ecmascript|\/(?:xhtml\+xml|html|svg\+xml|x-msdownload|x-msdos-program|x-sh|x-executable|java-archive))$/u;

function signature(bytes) {
  const starts = (...magic) => magic.every((byte, index) => byte === bytes[index]);
  const ascii = (value, offset = 0) => [...value].every((character, index) =>
    character.charCodeAt(0) === bytes[offset + index]);
  if (starts(137, 80, 78, 71, 13, 10, 26, 10)) return 'image/png';
  if (starts(255, 216, 255)) return 'image/jpeg';
  if (ascii('GIF87a') || ascii('GIF89a')) return 'image/gif';
  if (ascii('RIFF') && ascii('WEBP', 8)) return 'image/webp';
  if (ascii('%PDF-')) return 'application/pdf';
  if (starts(80, 75, 3, 4) || starts(80, 75, 5, 6) || starts(80, 75, 7, 8)) return 'application/zip';
  return null;
}

export function dispositionFilename(header) {
  // Original uses UTF-8 filename* first. Each alternative is bounded and
  // scoped to the parameter delimiter, so filename inside another value cannot win.
  if (typeof header !== 'string' || header.length > 8192) return null;
  let plain = null;
  const fields = /(?:^|;)\s*([^\s=;"\\]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^;]*))/giu;
  for (const [, rawKey, quoted, unquoted] of header.matchAll(fields)) {
    const key = rawKey.toLowerCase();
    const value = (quoted === undefined ? unquoted : quoted.replace(/\\(["\\])/gu, '$1')).trim();
    if (key === 'filename*' && quoted === undefined) {
      const encoded = /^utf-8'[a-z0-9-]*'(.+)$/iu.exec(value);
      if (encoded) {
        try {
          const decoded = decodeURIComponent(encoded[1]);
          if (decoded.trim() && !/[\x00-\x1f\x7f]/u.test(decoded)) return decoded;
        } catch {
          // Broken percent encoding leaves the ordinary filename eligible.
        }
      }
    }
    if (key === 'filename' && value && plain === null && !/[\x00-\x1f\x7f]/u.test(value)) plain = value;
  }
  return plain;
}

export function outputFilename(name, id, contentType, bytes) {
  const declared = contentType.toLowerCase().split(';', 1)[0].trim();
  const mime = mimeAliases.get(declared) ?? declared;
  const detected = signature(bytes);
  const generic = mime === 'application/octet-stream';
  if (activeMime.test(mime)) throw issue('SOURCE_TYPE_UNSAFE');
  if (detected && !generic && mime !== detected) throw issue('SOURCE_TYPE_CONFLICT');
  const safe = String(name ?? '').normalize('NFC').replace(/[^a-z0-9._-]+/giu, '-')
    .replace(/^[.-]+|[.-]+$/gu, '') || 'Download';
  const candidate = /\.([a-z0-9]{1,12})$/iu.exec(safe);
  const extension = candidate?.[1].toLowerCase();
  const stem = (candidate ? safe.slice(0, -candidate[0].length) : safe).replace(/[-.]+$/u, '');
  if (extension && activeSuffix.test(extension)) throw issue('SOURCE_TYPE_UNSAFE');
  const known = suffixes.get(detected ?? mime);
  const chosen = known && !known.includes(extension) ? known[0] : candidate?.[1];
  const limited = (stem || 'Download').slice(0, 96);
  const title = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu.test(limited) ? '_' + limited.slice(0, 95) : limited;
  return `ReDown-Mini/${title}-${id}${chosen ? '.' + chosen : ''}`;
}
