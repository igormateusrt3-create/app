import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { patchAndroidManifestBinary, patchResourcesArsc } from './apkBinaryPatcher';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface ApkBuildConfig {
  url: string;
  name: string;
  shortName?: string;
  packageId: string;
  version: string;
  buildNumber: number;
  themeColor: string;
  backgroundColor: string;
  statusBarStyle: string;
  splashEnabled: boolean;
  splashDuration: number;
  splashBgColor: string;
  splashShowSpinner: boolean;
  splashText: string;
  pullToRefresh: boolean;
  showProgressBar: boolean;
  enableZoom: boolean;
  keepScreenOn: boolean;
  customUserAgent: boolean;
  userAgentSuffix: string;
  bottomNavEnabled: boolean;
  bottomNavTabs: Array<{ id: string; label: string; icon: string; url: string }>;
  offlineTitle: string;
  offlineMessage: string;
  offlineButtonText: string;
  iconPngBase64?: string;
  pwaFiles?: Array<{ path: string; base64: string }>;
}

// ---------------- CRC32 ----------------
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// ---------------- Minimal ZIP Reader / Aligned Writer ----------------
export interface ZipEntry {
  name: string;
  data: Buffer;
  compress: boolean;
}

export function readZipEntries(zipBuf: Buffer): ZipEntry[] {
  // Locate EOCD
  let eocdOffset = -1;
  for (let i = zipBuf.length - 22; i >= Math.max(0, zipBuf.length - 65557); i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error('Invalid ZIP: EOCD not found');

  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);

  const entries: ZipEntry[] = [];
  let pos = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (zipBuf.readUInt32LE(pos) !== 0x02014b50) {
      throw new Error('Invalid Central Directory signature');
    }
    const method = zipBuf.readUInt16LE(pos + 10);
    const compSize = zipBuf.readUInt32LE(pos + 20);
    const nameLen = zipBuf.readUInt16LE(pos + 28);
    const extraLen = zipBuf.readUInt16LE(pos + 30);
    const commentLen = zipBuf.readUInt16LE(pos + 32);
    const localHeaderOffset = zipBuf.readUInt32LE(pos + 42);

    const name = zipBuf.toString('utf8', pos + 46, pos + 46 + nameLen);
    pos += 46 + nameLen + extraLen + commentLen;

    // Read local file header
    if (zipBuf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new Error(`Invalid Local Header for ${name}`);
    }
    const lNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
    const lExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const rawData = zipBuf.subarray(dataStart, dataStart + compSize);

    let data: Buffer;
    if (method === 0) {
      data = Buffer.from(rawData);
    } else if (method === 8) {
      data = zlib.inflateRawSync(rawData);
    } else {
      throw new Error(`Unsupported compression method ${method} for ${name}`);
    }

    entries.push({
      name,
      data,
      compress: method === 8,
    });
  }

  return entries;
}

export function buildAlignedZipParts(entries: ZipEntry[]): {
  entriesBuf: Buffer;
  centralDirBuf: Buffer;
  eocdBuf: Buffer;
} {
  const localParts: Buffer[] = [];
  const cdParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const uncompressedCrc = crc32(entry.data);
    const uncompressedSize = entry.data.length;

    const shouldStore =
      !entry.compress ||
      entry.name === 'resources.arsc' ||
      entry.name.endsWith('.png');

    const method = shouldStore ? 0 : 8;
    const payload = shouldStore ? entry.data : zlib.deflateRawSync(entry.data, { level: 6 });
    const compressedSize = payload.length;

    // 4-byte zipalign for STORED entries (mandatory for resources.arsc on Android 11+)
    let extraLen = 0;
    if (shouldStore) {
      const dataStartWithoutExtra = offset + 30 + nameBuf.length;
      const alignPad = (4 - (dataStartWithoutExtra % 4)) % 4;
      extraLen = alignPad;
    }

    const localHeader = Buffer.alloc(30 + nameBuf.length + extraLen);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0x4021, 12); // mod date
    localHeader.writeUInt32LE(uncompressedCrc, 14);
    localHeader.writeUInt32LE(compressedSize, 18);
    localHeader.writeUInt32LE(uncompressedSize, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(extraLen, 28);
    nameBuf.copy(localHeader, 30);

    localParts.push(localHeader, payload);

    // Central Directory Header
    const cdHeader = Buffer.alloc(46 + nameBuf.length);
    cdHeader.writeUInt32LE(0x02014b50, 0);
    cdHeader.writeUInt16LE(20, 4); // version made by
    cdHeader.writeUInt16LE(20, 6); // version needed
    cdHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    cdHeader.writeUInt16LE(method, 10);
    cdHeader.writeUInt16LE(0, 12);
    cdHeader.writeUInt16LE(0x4021, 14);
    cdHeader.writeUInt32LE(uncompressedCrc, 16);
    cdHeader.writeUInt32LE(compressedSize, 20);
    cdHeader.writeUInt32LE(uncompressedSize, 24);
    cdHeader.writeUInt16LE(nameBuf.length, 28);
    cdHeader.writeUInt16LE(0, 30); // extra len
    cdHeader.writeUInt16LE(0, 32); // comment len
    cdHeader.writeUInt16LE(0, 34); // disk start
    cdHeader.writeUInt16LE(0, 36); // internal attrs
    cdHeader.writeUInt32LE(0, 38); // external attrs
    cdHeader.writeUInt32LE(offset, 42); // local header offset
    nameBuf.copy(cdHeader, 46);

    cdParts.push(cdHeader);
    offset += localHeader.length + payload.length;
  }

  const entriesBuf = Buffer.concat(localParts);
  const centralDirBuf = Buffer.concat(cdParts);

  const eocdBuf = Buffer.alloc(22);
  eocdBuf.writeUInt32LE(0x06054b50, 0);
  eocdBuf.writeUInt16LE(0, 4);
  eocdBuf.writeUInt16LE(0, 6);
  eocdBuf.writeUInt16LE(entries.length, 8);
  eocdBuf.writeUInt16LE(entries.length, 10);
  eocdBuf.writeUInt32LE(centralDirBuf.length, 12);
  eocdBuf.writeUInt32LE(entriesBuf.length, 16);
  eocdBuf.writeUInt16LE(0, 20);

  return { entriesBuf, centralDirBuf, eocdBuf };
}

// ---------------- ASN.1 DER Helpers & Self-Signed X.509 + PKCS#7 ----------------
function derLen(len: number): Buffer {
  if (len < 0x80) return Buffer.from([len]);
  const bytes: number[] = [];
  let n = len;
  while (n > 0) {
    bytes.unshift(n & 0xff);
    n >>= 8;
  }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

function derTag(tag: number, content: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag]), derLen(content.length), content]);
}

function derSeq(...items: Buffer[]): Buffer {
  return derTag(0x30, Buffer.concat(items));
}

function derSet(...items: Buffer[]): Buffer {
  return derTag(0x31, Buffer.concat(items));
}

function derInt(val: number | Buffer): Buffer {
  let buf = typeof val === 'number' ? Buffer.from([val]) : val;
  if (buf[0] & 0x80) {
    buf = Buffer.concat([Buffer.from([0x00]), buf]);
  }
  return derTag(0x02, buf);
}

function derOid(oidStr: string): Buffer {
  const parts = oidStr.split('.').map(Number);
  const out: number[] = [parts[0] * 40 + parts[1]];
  for (let i = 2; i < parts.length; i++) {
    let v = parts[i];
    const encoded: number[] = [v & 0x7f];
    v >>= 7;
    while (v > 0) {
      encoded.unshift((v & 0x7f) | 0x80);
      v >>= 7;
    }
    out.push(...encoded);
  }
  return derTag(0x06, Buffer.from(out));
}

function derBitString(buf: Buffer): Buffer {
  return derTag(0x03, Buffer.concat([Buffer.from([0x00]), buf]));
}

function derUtf8(str: string): Buffer {
  return derTag(0x0c, Buffer.from(str, 'utf8'));
}

function derUtcTime(date: Date): Buffer {
  const yy = String(date.getUTCFullYear() % 100).padStart(2, '0');
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const min = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return derTag(0x17, Buffer.from(`${yy}${mm}${dd}${hh}${min}${ss}Z`, 'ascii'));
}

interface SigningIdentity {
  privateKeyPem: string;
  publicKeySpkiDer: Buffer;
  certificateDer: Buffer;
  issuerDer: Buffer;
  serialBytes: Buffer;
}

let cachedIdentity: SigningIdentity | null = null;

export function getOrCreateSigningIdentity(): SigningIdentity {
  if (cachedIdentity) return cachedIdentity;

  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const spkiDer = Buffer.from(publicKey);
  const serialBytes = crypto.randomBytes(8);
  serialBytes[0] &= 0x7f;
  if (serialBytes[0] === 0) serialBytes[0] = 1;

  // Issuer / Subject: CN=Web2App Native Studio, O=Web2App
  const cnAttr = derSet(derSeq(derOid('2.5.4.3'), derUtf8('Web2App Native Studio')));
  const oAttr = derSet(derSeq(derOid('2.5.4.10'), derUtf8('Web2App')));
  const nameDer = derSeq(cnAttr, oAttr);

  const sigAlgSeq = derSeq(derOid('1.2.840.113549.1.1.11'), derTag(0x05, Buffer.alloc(0))); // sha256WithRSAEncryption

  const notBefore = new Date(Date.now() - 24 * 3600 * 1000);
  const notAfter = new Date(Date.now() + 20 * 365 * 24 * 3600 * 1000);
  const validity = derSeq(derUtcTime(notBefore), derUtcTime(notAfter));

  const versionExplicit = derTag(0xa0, derInt(2)); // X.509 v3
  const tbsCertificate = derSeq(
    versionExplicit,
    derInt(serialBytes),
    sigAlgSeq,
    nameDer,
    validity,
    nameDer,
    spkiDer
  );

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(tbsCertificate);
  const sig = signer.sign(privateKey);

  const certificateDer = derSeq(tbsCertificate, sigAlgSeq, derBitString(sig));

  cachedIdentity = {
    privateKeyPem: privateKey,
    publicKeySpkiDer: spkiDer,
    certificateDer,
    issuerDer: nameDer,
    serialBytes,
  };
  return cachedIdentity;
}

function createPkcs7SignedData(sfBytes: Buffer, id: SigningIdentity): Buffer {
  // Sign sfBytes with RSA-SHA256 (direct content, no authenticatedAttributes -> fully valid JAR PKCS#7!)
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(sfBytes);
  const sigBytes = signer.sign(id.privateKeyPem);

  const digestAlg = derSeq(derOid('2.16.840.1.101.3.4.2.1'), derTag(0x05, Buffer.alloc(0))); // sha-256
  const rsaAlg = derSeq(derOid('1.2.840.113549.1.1.1'), derTag(0x05, Buffer.alloc(0))); // rsaEncryption

  const encapContentInfo = derSeq(derOid('1.2.840.113549.1.7.1')); // id-data (detached)
  const certsTag = derTag(0xa0, id.certificateDer);
  const issuerAndSerial = derSeq(id.issuerDer, derInt(id.serialBytes));

  const signerInfo = derSeq(
    derInt(1),
    issuerAndSerial,
    digestAlg,
    rsaAlg,
    derTag(0x04, sigBytes)
  );

  const signedData = derSeq(
    derInt(1),
    derSet(digestAlg),
    encapContentInfo,
    certsTag,
    derSet(signerInfo)
  );

  return derSeq(derOid('1.2.840.113549.1.7.2'), derTag(0xa0, signedData));
}

export function addV1JarSignature(
  entries: ZipEntry[],
  id: SigningIdentity,
  includeApkV2Header = true
): ZipEntry[] {
  const manifestLines: string[] = ['Manifest-Version: 1.0', 'Created-By: Web2App Native Studio', ''];
  const sfEntries: string[] = [];

  for (const e of entries) {
    const sha256 = crypto.createHash('sha256').update(e.data).digest('base64');
    const block = `Name: ${e.name}\r\nSHA-256-Digest: ${sha256}\r\n\r\n`;
    manifestLines.push(`Name: ${e.name}`, `SHA-256-Digest: ${sha256}`, '');
    const blockDigest = crypto.createHash('sha256').update(block, 'utf8').digest('base64');
    sfEntries.push(`Name: ${e.name}\r\nSHA-256-Digest: ${blockDigest}\r\n\r\n`);
  }

  const manifestStr = manifestLines.join('\r\n');
  const manifestBuf = Buffer.from(manifestStr, 'utf8');
  const manifestDigest = crypto.createHash('sha256').update(manifestBuf).digest('base64');

  const sfHeaderLines = [
    'Signature-Version: 1.0',
    'Created-By: Web2App Native Studio',
    `SHA-256-Digest-Manifest: ${manifestDigest}`,
  ];
  if (includeApkV2Header) {
    sfHeaderLines.push('X-Android-APK-Signed: 2');
  }
  sfHeaderLines.push('');

  const sfHeader = sfHeaderLines.join('\r\n');

  const sfBuf = Buffer.from(sfHeader + '\r\n' + sfEntries.join(''), 'utf8');
  const certRsaBuf = createPkcs7SignedData(sfBuf, id);

  return [
    { name: 'META-INF/MANIFEST.MF', data: manifestBuf, compress: true },
    { name: 'META-INF/CERT.SF', data: sfBuf, compress: true },
    { name: 'META-INF/CERT.RSA', data: certRsaBuf, compress: false },
    ...entries,
  ];
}

// ---------------- APK Signature Scheme v2 ----------------
function lenPrefixed(buf: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32LE(buf.length, 0);
  return Buffer.concat([len, buf]);
}

function computeApkV2Digest(entriesBuf: Buffer, centralDirBuf: Buffer, eocdBuf: Buffer): Buffer {
  const CHUNK_SIZE = 1048576; // 1MB
  const chunkDigests: Buffer[] = [];

  const processSection = (sec: Buffer) => {
    if (sec.length === 0) {
      const h = crypto.createHash('sha256');
      const prefix = Buffer.alloc(5);
      prefix[0] = 0xa5;
      prefix.writeUInt32LE(0, 1);
      h.update(prefix);
      chunkDigests.push(h.digest());
      return;
    }
    for (let off = 0; off < sec.length; off += CHUNK_SIZE) {
      const slice = sec.subarray(off, Math.min(off + CHUNK_SIZE, sec.length));
      const prefix = Buffer.alloc(5);
      prefix[0] = 0xa5;
      prefix.writeUInt32LE(slice.length, 1);
      const h = crypto.createHash('sha256');
      h.update(prefix);
      h.update(slice);
      chunkDigests.push(h.digest());
    }
  };

  processSection(entriesBuf);
  processSection(centralDirBuf);
  processSection(eocdBuf);

  const topPrefix = Buffer.alloc(5);
  topPrefix[0] = 0x5a;
  topPrefix.writeUInt32LE(chunkDigests.length, 1);

  const topHash = crypto.createHash('sha256');
  topHash.update(topPrefix);
  for (const d of chunkDigests) {
    topHash.update(d);
  }
  return topHash.digest();
}

function createApkSigningBlock(digest: Buffer, id: SigningIdentity): Buffer {
  const SIG_ALG_RSA_PKCS1_SHA256 = 0x0103;
  const algBuf = Buffer.alloc(4);
  algBuf.writeUInt32LE(SIG_ALG_RSA_PKCS1_SHA256, 0);

  const digestPair = Buffer.concat([algBuf, lenPrefixed(digest)]);
  const digests = lenPrefixed(lenPrefixed(digestPair));
  const certificates = lenPrefixed(lenPrefixed(id.certificateDer));
  const additionalAttrs = lenPrefixed(Buffer.alloc(0));

  const signedData = Buffer.concat([digests, certificates, additionalAttrs]);

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signedData);
  const sigBytes = signer.sign(id.privateKeyPem);

  const sigPair = Buffer.concat([algBuf, lenPrefixed(sigBytes)]);
  const signatures = lenPrefixed(lenPrefixed(sigPair));

  const signerBlock = Buffer.concat([
    lenPrefixed(signedData),
    signatures,
    lenPrefixed(id.publicKeySpkiDer),
  ]);

  const v2SchemeValue = lenPrefixed(lenPrefixed(signerBlock));

  // ID-value pair: uint64(4 + value.length) + uint32(0x7109871a) + value
  const pairHeader = Buffer.alloc(12);
  pairHeader.writeBigUInt64LE(BigInt(4 + v2SchemeValue.length), 0);
  pairHeader.writeUInt32LE(0x7109871a, 8);
  const pair = Buffer.concat([pairHeader, v2SchemeValue]);

  const blockSizeAfterFirstField = BigInt(pair.length + 8 + 16);
  const topSize = Buffer.alloc(8);
  topSize.writeBigUInt64LE(blockSizeAfterFirstField, 0);
  const bottomSize = Buffer.alloc(8);
  bottomSize.writeBigUInt64LE(blockSizeAfterFirstField, 0);
  const magic = Buffer.from('APK Sig Block 42', 'ascii');

  return Buffer.concat([topSize, pair, bottomSize, magic]);
}

// ---------------- Main Public APK Builder ----------------
export function buildSignedApk(config: ApkBuildConfig): Buffer {
  const templatePath = path.join(__dirname, 'templates', 'base-webview.apk');
  if (!fs.existsSync(templatePath)) {
    throw new Error('Template base-webview.apk não encontrado no servidor.');
  }

  const baseApkBuf = fs.readFileSync(templatePath);
  const entries = readZipEntries(baseApkBuf);

  let host = 'example.com';
  try {
    host = new URL(config.url).hostname;
  } catch {
    host = 'example.com';
  }

  const cleanPackageId = (config.packageId || 'com.web2app.app')
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .replace(/\.+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  const validPackageId = cleanPackageId.includes('.') ? cleanPackageId : `com.web2app.${cleanPackageId || 'app'}`;

  const iconBytes = config.iconPngBase64
    ? Buffer.from(config.iconPngBase64.replace(/^data:image\/\w+;base64,/, ''), 'base64')
    : null;

  const effectiveUrl =
    config.pwaFiles && config.pwaFiles.length > 0
      ? 'https://pwa.web2app.local/index.html'
      : config.url;

  const runtimeJson = JSON.stringify(
    {
      url: effectiveUrl,
      name: config.name || 'Meu App',
      themeColor: config.themeColor || '#4f46e5',
      backgroundColor: config.backgroundColor || '#0f172a',
      statusBarStyle: config.statusBarStyle || 'light-content',
      splashEnabled: config.splashEnabled ?? true,
      splashDuration: config.splashDuration || 2,
      splashBgColor: config.splashBgColor || config.backgroundColor || '#0f172a',
      splashShowSpinner: config.splashShowSpinner ?? true,
      splashText: config.splashText || 'Carregando...',
      pullToRefresh: config.pullToRefresh ?? true,
      showProgressBar: config.showProgressBar ?? true,
      enableZoom: config.enableZoom ?? false,
      keepScreenOn: config.keepScreenOn ?? false,
      customUserAgent: config.customUserAgent ?? true,
      userAgentSuffix: config.userAgentSuffix || 'Web2AppNative/1.0',
      bottomNavEnabled: config.bottomNavEnabled ?? false,
      bottomNavTabs: config.bottomNavTabs || [],
      offlineTitle: config.offlineTitle || 'Sem conexão com a internet',
      offlineMessage: config.offlineMessage || 'Verifique sua internet para continuar.',
      offlineButtonText: config.offlineButtonText || 'Tentar Novamente',
    },
    null,
    2
  );

  const patchedEntries: ZipEntry[] = entries.map((entry) => {
    if (entry.name === 'AndroidManifest.xml') {
      return {
        ...entry,
        data: patchAndroidManifestBinary(entry.data, {
          packageId: validPackageId,
          versionName: config.version || '1.0.0',
          versionCode: Math.max(1, Number(config.buildNumber) || 1),
          host,
          appName: config.shortName || config.name || 'Meu App',
        }),
      };
    }

    if (entry.name === 'resources.arsc') {
      return {
        ...entry,
        compress: false,
        data: patchResourcesArsc(entry.data, config.shortName || config.name || 'Meu App'),
      };
    }

    if (entry.name === 'assets/web2app.json') {
      return {
        ...entry,
        data: Buffer.from(runtimeJson, 'utf8'),
      };
    }

    if (iconBytes && entry.name.startsWith('res/mipmap-') && entry.name.endsWith('.png')) {
      return {
        ...entry,
        compress: false,
        data: iconBytes,
      };
    }

    return entry;
  });

  if (config.pwaFiles && config.pwaFiles.length > 0) {
    for (const pf of config.pwaFiles) {
      const cleanRel = pf.path.replace(/^\/+/, '').replace(/\.\./g, '');
      if (!cleanRel) continue;
      patchedEntries.push({
        name: `assets/pwa/${cleanRel}`,
        data: Buffer.from(pf.base64, 'base64'),
        compress: true,
      });
    }
  }

  const identity = getOrCreateSigningIdentity();

  // 1. Add v1 JAR signature files (META-INF/*)
  const v1SignedEntries = addV1JarSignature(patchedEntries, identity);

  // 2. Build 4-byte zipaligned ZIP sections
  const { entriesBuf, centralDirBuf, eocdBuf } = buildAlignedZipParts(v1SignedEntries);

  // 3. Compute APK Signature Scheme v2 digest & Signing Block
  const v2Digest = computeApkV2Digest(entriesBuf, centralDirBuf, eocdBuf);
  const signingBlock = createApkSigningBlock(v2Digest, identity);

  // 4. Patch EOCD Central Directory offset to account for APK Signing Block
  const patchedEocd = Buffer.from(eocdBuf);
  patchedEocd.writeUInt32LE(entriesBuf.length + signingBlock.length, 16);

  return Buffer.concat([entriesBuf, signingBlock, centralDirBuf, patchedEocd]);
}
