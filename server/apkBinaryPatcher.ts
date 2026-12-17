/**
 * Surgical Android Binary XML (AXML) and Resource Table (resources.arsc) patcher.
 * Preserves all chunk structures, string indices, and resource IDs while safely
 * replacing placeholder package ID, app name, versionName, versionCode, and deep-link host.
 */

function readLength8(buf: Buffer, pos: number): { len: number; bytesRead: number } {
  const first = buf.readUInt8(pos);
  if ((first & 0x80) !== 0) {
    const second = buf.readUInt8(pos + 1);
    return { len: ((first & 0x7f) << 8) | second, bytesRead: 2 };
  }
  return { len: first, bytesRead: 1 };
}

function encodeLength8(len: number): Buffer {
  if (len >= 0x80) {
    return Buffer.from([((len >> 8) & 0x7f) | 0x80, len & 0xff]);
  }
  return Buffer.from([len]);
}

function readLength16(buf: Buffer, pos: number): { len: number; bytesRead: number } {
  const first = buf.readUInt16LE(pos);
  if ((first & 0x8000) !== 0) {
    const second = buf.readUInt16LE(pos + 2);
    return { len: ((first & 0x7fff) << 16) | second, bytesRead: 4 };
  }
  return { len: first, bytesRead: 2 };
}

function encodeLength16(len: number): Buffer {
  if (len >= 0x8000) {
    const b = Buffer.alloc(4);
    b.writeUInt16LE(((len >> 16) & 0x7fff) | 0x8000, 0);
    b.writeUInt16LE(len & 0xffff, 2);
    return b;
  }
  const b = Buffer.alloc(2);
  b.writeUInt16LE(len, 0);
  return b;
}

export function patchResStringPool(
  buf: Buffer,
  poolOffset: number,
  replacements: Map<string, string>
): { newChunk: Buffer; oldChunkSize: number; newChunkSize: number } {
  const type = buf.readUInt16LE(poolOffset);
  if (type !== 0x0001) {
    throw new Error(`Expected RES_STRING_POOL_TYPE (0x0001) at ${poolOffset}, got 0x${type.toString(16)}`);
  }

  const headerSize = buf.readUInt16LE(poolOffset + 2);
  const oldChunkSize = buf.readUInt32LE(poolOffset + 4);
  const stringCount = buf.readUInt32LE(poolOffset + 8);
  const styleCount = buf.readUInt32LE(poolOffset + 12);
  const flags = buf.readUInt32LE(poolOffset + 16);
  const stringsStart = buf.readUInt32LE(poolOffset + 20);
  const stylesStart = buf.readUInt32LE(poolOffset + 24);

  const isUtf8 = (flags & 0x100) !== 0;

  // Read original strings
  const strings: string[] = [];
  for (let i = 0; i < stringCount; i++) {
    const strOffsetRel = buf.readUInt32LE(poolOffset + headerSize + i * 4);
    const absPos = poolOffset + stringsStart + strOffsetRel;

    if (isUtf8) {
      const charLenInfo = readLength8(buf, absPos);
      const byteLenInfo = readLength8(buf, absPos + charLenInfo.bytesRead);
      const dataStart = absPos + charLenInfo.bytesRead + byteLenInfo.bytesRead;
      strings.push(buf.toString('utf8', dataStart, dataStart + byteLenInfo.len));
    } else {
      const charLenInfo = readLength16(buf, absPos);
      const dataStart = absPos + charLenInfo.bytesRead;
      strings.push(buf.toString('utf16le', dataStart, dataStart + charLenInfo.len * 2));
    }
  }

  // Apply replacements
  const patchedStrings = strings.map((s) => (replacements.has(s) ? replacements.get(s)! : s));

  // Encode patched strings
  const newOffsets = Buffer.alloc(stringCount * 4);
  const encodedParts: Buffer[] = [];
  let cursor = 0;

  for (let i = 0; i < stringCount; i++) {
    newOffsets.writeUInt32LE(cursor, i * 4);
    const str = patchedStrings[i];

    let entry: Buffer;
    if (isUtf8) {
      const utf8Bytes = Buffer.from(str, 'utf8');
      const utf16Len = str.length;
      entry = Buffer.concat([
        encodeLength8(utf16Len),
        encodeLength8(utf8Bytes.length),
        utf8Bytes,
        Buffer.from([0x00]),
      ]);
    } else {
      const utf16Bytes = Buffer.from(str, 'utf16le');
      const utf16Len = str.length;
      entry = Buffer.concat([
        encodeLength16(utf16Len),
        utf16Bytes,
        Buffer.from([0x00, 0x00]),
      ]);
    }

    encodedParts.push(entry);
    cursor += entry.length;
  }

  const rawStringData = Buffer.concat(encodedParts);
  const padLen = (4 - (rawStringData.length % 4)) % 4;
  const paddedStringData = Buffer.concat([rawStringData, Buffer.alloc(padLen)]);

  // Preserve style offsets and style data if present
  const styleOffsetsLen = styleCount * 4;
  const styleOffsetsBuf =
    styleCount > 0
      ? buf.subarray(
          poolOffset + headerSize + stringCount * 4,
          poolOffset + headerSize + stringCount * 4 + styleOffsetsLen
        )
      : Buffer.alloc(0);

  const styleDataBuf =
    styleCount > 0 && stylesStart > 0
      ? buf.subarray(poolOffset + stylesStart, poolOffset + oldChunkSize)
      : Buffer.alloc(0);

  const newStringsStart = headerSize + stringCount * 4 + styleOffsetsLen;
  const newStylesStart = styleCount > 0 && stylesStart > 0 ? newStringsStart + paddedStringData.length : 0;
  const newChunkSize = newStringsStart + paddedStringData.length + styleDataBuf.length;

  const newHeader = Buffer.alloc(headerSize);
  buf.copy(newHeader, 0, poolOffset, poolOffset + headerSize);
  newHeader.writeUInt32LE(newChunkSize, 4);
  newHeader.writeUInt32LE(newStringsStart, 20);
  newHeader.writeUInt32LE(newStylesStart, 24);

  const newChunk = Buffer.concat([
    newHeader,
    newOffsets,
    styleOffsetsBuf,
    paddedStringData,
    styleDataBuf,
  ]);

  return { newChunk, oldChunkSize, newChunkSize };
}

export function patchAndroidManifestBinary(
  manifestBuf: Buffer,
  opts: {
    packageId: string;
    versionName: string;
    versionCode: number;
    host: string;
    appName: string;
  }
): Buffer {
  const fileType = manifestBuf.readUInt16LE(0);
  const headerSize = manifestBuf.readUInt16LE(2);
  if (fileType !== 0x0003) {
    throw new Error(`Invalid AXML header: 0x${fileType.toString(16)}`);
  }

  const replacements = new Map<string, string>([
    ['com.web2app.placeholder.appid', opts.packageId],
    ['9.9.9-placeholder', opts.versionName],
    ['web2app-placeholder-host.example', opts.host],
    ['WEB2APP_PLACEHOLDER_NAME', opts.appName],
  ]);

  const { newChunk, oldChunkSize } = patchResStringPool(manifestBuf, headerSize, replacements);

  // Copy remaining chunks after string pool
  const rest = Buffer.from(manifestBuf.subarray(headerSize + oldChunkSize));

  // Locate resourceMap chunk (0x0180) to find index of android:versionCode (0x0101021b)
  let versionCodeResNameIdx = -1;
  let pos = 0;
  while (pos + 8 <= rest.length) {
    const chunkType = rest.readUInt16LE(pos);
    const chunkHeaderSize = rest.readUInt16LE(pos + 2);
    const chunkSize = rest.readUInt32LE(pos + 4);

    if (chunkType === 0x0180) {
      const count = (chunkSize - chunkHeaderSize) / 4;
      for (let i = 0; i < count; i++) {
        const resId = rest.readUInt32LE(pos + chunkHeaderSize + i * 4);
        if (resId === 0x0101021b) {
          versionCodeResNameIdx = i;
        }
      }
    } else if (chunkType === 0x0102 && versionCodeResNameIdx !== -1) {
      // RES_XML_START_ELEMENT_TYPE
      // After 16-byte ResXMLTree_node header:
      // ns(4), name(4), attrStart(2), attrSize(2), attrCount(2), idIdx(2), classIdx(2), styleIdx(2)
      const attrStart = rest.readUInt16LE(pos + 16 + 8);
      const attrSize = rest.readUInt16LE(pos + 16 + 10);
      const attrCount = rest.readUInt16LE(pos + 16 + 12);
      const attrsBase = pos + 16 + attrStart;

      for (let a = 0; a < attrCount; a++) {
        const attrPos = attrsBase + a * attrSize;
        const nameIdx = rest.readInt32LE(attrPos + 4);
        if (nameIdx === versionCodeResNameIdx) {
          // Res_value at attrPos + 12: size(2), res0(1), dataType(1), data(4)
          const dataType = rest.readUInt8(attrPos + 15);
          if (dataType === 0x10 || dataType === 0x11) {
            rest.writeInt32LE(opts.versionCode, attrPos + 16);
          }
        }
      }
    }

    if (chunkSize <= 0) break;
    pos += chunkSize;
  }

  const newHeader = Buffer.from(manifestBuf.subarray(0, headerSize));
  const totalSize = headerSize + newChunk.length + rest.length;
  newHeader.writeUInt32LE(totalSize, 4);

  return Buffer.concat([newHeader, newChunk, rest]);
}

export function patchResourcesArsc(arscBuf: Buffer, appName: string): Buffer {
  const tableType = arscBuf.readUInt16LE(0);
  const headerSize = arscBuf.readUInt16LE(2);
  if (tableType !== 0x0002) {
    throw new Error(`Invalid resources.arsc header: 0x${tableType.toString(16)}`);
  }

  const replacements = new Map<string, string>([
    ['WEB2APP_PLACEHOLDER_NAME', appName],
  ]);

  const { newChunk, oldChunkSize } = patchResStringPool(arscBuf, headerSize, replacements);
  const rest = arscBuf.subarray(headerSize + oldChunkSize);

  const newHeader = Buffer.from(arscBuf.subarray(0, headerSize));
  const newTotalSize = headerSize + newChunk.length + rest.length;
  newHeader.writeUInt32LE(newTotalSize, 4);

  return Buffer.concat([newHeader, newChunk, rest]);
}
