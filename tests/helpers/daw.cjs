const zlib = require('zlib');
const crypto = require('crypto');

function unsafeEntries(names) {
  return names.filter((name) =>
    name.startsWith('/') ||
    /^[a-zA-Z]:[\\/]/.test(name) ||
    name.split(/[\\/]/).includes('..') ||
    /\.(exe|dll|dylib|so|sh|bat|cmd|com|msi|pkg)$/i.test(name)
  );
}

function parseRpp(text) {
  const mediaRefs = [...text.matchAll(/FILE\s+"([^"]+)"/g)].map((m) => m[1]);
  const tempo = text.match(/^\s*TEMPO\s+([0-9.]+)/m);
  return {
    tracks: (text.match(/<TRACK\b/g) || []).length,
    items: (text.match(/<ITEM\b/g) || []).length,
    markers: (text.match(/^\s*MARKER\s+/gm) || []).length,
    tempo: tempo ? Number(tempo[1]) : null,
    mediaRefs,
    absoluteMediaRefs: mediaRefs.filter((p) => p.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(p)),
  };
}

function validateDawProjectEntries(entries) {
  const names = Object.keys(entries);
  const projectXml = entries['project.xml'] ? String(entries['project.xml']) : '';
  return {
    hasProjectXml: Boolean(entries['project.xml']),
    hasMetadataXml: Boolean(entries['metadata.xml']),
    audioEntries: names.filter((n) => /\.(wav|aif|aiff|flac|mp3)$/i.test(n)),
    projectXmlWellFormedStart: /^\s*<\?xml|<Project\b/.test(projectXml),
    unsafe: unsafeEntries(names),
  };
}

function parseAls(buffer) {
  const xml = zlib.gunzipSync(buffer).toString('utf8');
  const tempo = xml.match(/<Tempo>\s*<Manual Value="([0-9.]+)"/) ||
    xml.match(/Tempo[^>]*Value="([0-9.]+)"/);
  return {
    xml,
    audioTracks: (xml.match(/<AudioTrack\b/g) || []).length,
    midiTracks: (xml.match(/<MidiTrack\b/g) || []).length,
    tempo: tempo ? Number(tempo[1]) : null,
    absolutePaths: [...xml.matchAll(/(?:Path|FileRef)[^>]*Value="(\/[^"]+|[a-zA-Z]:\\[^"]+)"/g)].map((m) => m[1]),
  };
}

function validateAafHeader(buffer) {
  const oleSignature = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  return {
    isOleStructuredStorage: oleSignature.every((byte, i) => buffer[i] === byte),
    bytes: buffer.length,
  };
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

module.exports = {
  unsafeEntries,
  parseRpp,
  validateDawProjectEntries,
  parseAls,
  validateAafHeader,
  sha256,
};
