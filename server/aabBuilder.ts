import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ApkBuildConfig,
  ZipEntry,
  readZipEntries,
  buildAlignedZipParts,
  getOrCreateSigningIdentity,
  addV1JarSignature,
} from './apkBuilder';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------------- Exact Protobuf Wire Codec ----------------
function readVarint(buf: Buffer, pos: number): { val: bigint; next: number } {
  let val = 0n;
  let shift = 0n;
  let p = pos;
  while (p < buf.length) {
    const b = buf[p++];
    val |= BigInt(b & 0x7f) << shift;
    if ((b & 0x80) === 0) break;
    shift += 7n;
  }
  return { val, next: p };
}

function encodeVarint(val: bigint | number): Buffer {
  let v = typeof val === 'number' ? BigInt(val) : val;
  if (v < 0n) {
    // 64-bit two's complement for negative int32/int64
    v = (1n << 64n) + v;
  }
  const bytes: number[] = [];
  do {
    let b = Number(v & 0x7fn);
    v >>= 7n;
    if (v > 0n) b |= 0x80;
    bytes.push(b);
  } while (v > 0n);
  return Buffer.from(bytes);
}

interface ProtoField {
  tag: bigint;
  fieldNum: number;
  wireType: number;
  rawBytes?: Buffer; // for wireType 1, 5, 2
  varintVal?: bigint; // for wireType 0
}

function decodeMessage(buf: Buffer): ProtoField[] {
  const fields: ProtoField[] = [];
  let p = 0;
  while (p < buf.length) {
    const { val: tag, next } = readVarint(buf, p);
    p = next;
    const fieldNum = Number(tag >> 3n);
    const wireType = Number(tag & 7n);

    if (wireType === 0) {
      const v = readVarint(buf, p);
      p = v.next;
      fields.push({ tag, fieldNum, wireType, varintVal: v.val });
    } else if (wireType === 1) {
      fields.push({ tag, fieldNum, wireType, rawBytes: Buffer.from(buf.subarray(p, p + 8)) });
      p += 8;
    } else if (wireType === 2) {
      const l = readVarint(buf, p);
      p = l.next;
      const len = Number(l.val);
      fields.push({ tag, fieldNum, wireType, rawBytes: Buffer.from(buf.subarray(p, p + len)) });
      p += len;
    } else if (wireType === 5) {
      fields.push({ tag, fieldNum, wireType, rawBytes: Buffer.from(buf.subarray(p, p + 4)) });
      p += 4;
    } else {
      throw new Error(`Unsupported protobuf wireType ${wireType}`);
    }
  }
  return fields;
}

function encodeMessage(fields: ProtoField[]): Buffer {
  const parts: Buffer[] = [];
  for (const f of fields) {
    parts.push(encodeVarint(f.tag));
    if (f.wireType === 0) {
      parts.push(encodeVarint(f.varintVal!));
    } else if (f.wireType === 2) {
      const payload = f.rawBytes!;
      parts.push(encodeVarint(payload.length), payload);
    } else {
      parts.push(f.rawBytes!);
    }
  }
  return Buffer.concat(parts);
}

function transformSubmessage(
  buf: Buffer,
  visitor: (field: ProtoField) => ProtoField
): Buffer {
  const fields = decodeMessage(buf).map(visitor);
  return encodeMessage(fields);
}

// ---------------- AAB Protobuf Manifest Patcher ----------------
function patchProtoPrimitive(buf: Buffer, versionCode: number): Buffer {
  return transformSubmessage(buf, (f) => {
    // Primitive.int_decimal_value is field 6 (varint)
    if (f.fieldNum === 6 && f.wireType === 0 && f.varintVal === 99999n) {
      return { ...f, varintVal: BigInt(versionCode) };
    }
    return f;
  });
}

function patchProtoItem(buf: Buffer, versionCode: number): Buffer {
  return transformSubmessage(buf, (f) => {
    // Item.prim is field 7
    if (f.fieldNum === 7 && f.wireType === 2 && f.rawBytes) {
      return { ...f, rawBytes: patchProtoPrimitive(f.rawBytes, versionCode) };
    }
    return f;
  });
}

function patchProtoXmlAttribute(
  buf: Buffer,
  replacements: Map<string, string>,
  versionCode: number
): Buffer {
  return transformSubmessage(buf, (f) => {
    // XmlAttribute.value is field 3
    if (f.fieldNum === 3 && f.wireType === 2 && f.rawBytes) {
      const val = f.rawBytes.toString('utf8');
      if (replacements.has(val)) {
        return { ...f, rawBytes: Buffer.from(replacements.get(val)!, 'utf8') };
      }
    } else if (f.fieldNum === 6 && f.wireType === 2 && f.rawBytes) {
      // XmlAttribute.compiled_item is field 6
      return { ...f, rawBytes: patchProtoItem(f.rawBytes, versionCode) };
    }
    return f;
  });
}

function patchProtoXmlElement(
  buf: Buffer,
  replacements: Map<string, string>,
  versionCode: number
): Buffer {
  return transformSubmessage(buf, (f) => {
    // XmlElement.attribute is field 4
    if (f.fieldNum === 4 && f.wireType === 2 && f.rawBytes) {
      return { ...f, rawBytes: patchProtoXmlAttribute(f.rawBytes, replacements, versionCode) };
    }
    // XmlElement.child is field 5
    if (f.fieldNum === 5 && f.wireType === 2 && f.rawBytes) {
      return { ...f, rawBytes: patchProtoXmlNode(f.rawBytes, replacements, versionCode) };
    }
    return f;
  });
}

function patchProtoXmlNode(
  buf: Buffer,
  replacements: Map<string, string>,
  versionCode: number
): Buffer {
  return transformSubmessage(buf, (f) => {
    if (f.fieldNum === 1 && f.wireType === 2 && f.rawBytes) {
      return { ...f, rawBytes: patchProtoXmlElement(f.rawBytes, replacements, versionCode) };
    }
    return f;
  });
}

function patchProtoManifest(
  buf: Buffer,
  opts: {
    packageId: string;
    versionName: string;
    versionCode: number;
    host: string;
  }
): Buffer {
  const replacements = new Map<string, string>([
    ['com.web2app.placeholder.appid', opts.packageId],
    ['9.9.9-placeholder', opts.versionName],
    ['99999', String(opts.versionCode)],
    ['web2app-placeholder-host.example', opts.host],
  ]);

  return patchProtoXmlNode(buf, replacements, opts.versionCode);
}

// ---------------- AAB Protobuf ResourceTable Patcher ----------------
function patchProtoResourceTable(
  buf: Buffer,
  packageId: string,
  appName: string
): Buffer {
  return transformSubmessage(buf, (f) => {
    // ResourceTable.package is field 2
    if (f.fieldNum === 2 && f.wireType === 2 && f.rawBytes) {
      const patchedPkg = transformSubmessage(f.rawBytes, (pf) => {
        // Package.package_name is field 2
        if (pf.fieldNum === 2 && pf.wireType === 2 && pf.rawBytes) {
          if (pf.rawBytes.toString('utf8') === 'com.web2app.placeholder.appid') {
            return { ...pf, rawBytes: Buffer.from(packageId, 'utf8') };
          }
        }
        // Package.type is field 3
        if (pf.fieldNum === 3 && pf.wireType === 2 && pf.rawBytes) {
          const patchedType = transformSubmessage(pf.rawBytes, (tf) => {
            // Type.entry is field 3
            if (tf.fieldNum === 3 && tf.wireType === 2 && tf.rawBytes) {
              const patchedEntry = transformSubmessage(tf.rawBytes, (ef) => {
                // Entry.config_value is field 6
                if (ef.fieldNum === 6 && ef.wireType === 2 && ef.rawBytes) {
                  const patchedCfg = transformSubmessage(ef.rawBytes, (cf) => {
                    // ConfigValue.value is field 2
                    if (cf.fieldNum === 2 && cf.wireType === 2 && cf.rawBytes) {
                      const patchedVal = transformSubmessage(cf.rawBytes, (vf) => {
                        // Value.item is field 4
                        if (vf.fieldNum === 4 && vf.wireType === 2 && vf.rawBytes) {
                          const patchedItem = transformSubmessage(vf.rawBytes, (itf) => {
                            // Item.str is field 2
                            if (itf.fieldNum === 2 && itf.wireType === 2 && itf.rawBytes) {
                              const patchedStr = transformSubmessage(itf.rawBytes, (sf) => {
                                // String.value is field 1
                                if (
                                  sf.fieldNum === 1 &&
                                  sf.wireType === 2 &&
                                  sf.rawBytes?.toString('utf8') === 'WEB2APP_PLACEHOLDER_NAME'
                                ) {
                                  return { ...sf, rawBytes: Buffer.from(appName, 'utf8') };
                                }
                                return sf;
                              });
                              return { ...itf, rawBytes: patchedStr };
                            }
                            return itf;
                          });
                          return { ...vf, rawBytes: patchedItem };
                        }
                        return vf;
                      });
                      return { ...cf, rawBytes: patchedVal };
                    }
                    return cf;
                  });
                  return { ...ef, rawBytes: patchedCfg };
                }
                return ef;
              });
              return { ...tf, rawBytes: patchedEntry };
            }
            return tf;
          });
          return { ...pf, rawBytes: patchedType };
        }
        return pf;
      });
      return { ...f, rawBytes: patchedPkg };
    }
    return f;
  });
}

// ---------------- Main Public AAB Builder ----------------
export function buildSignedAab(config: ApkBuildConfig): Buffer {
  const templatePath = path.join(__dirname, 'templates', 'base-webview.aab');
  if (!fs.existsSync(templatePath)) {
    throw new Error('Template base-webview.aab não encontrado no servidor.');
  }

  const baseAabBuf = fs.readFileSync(templatePath);
  const entries = readZipEntries(baseAabBuf);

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
  const appName = config.shortName || config.name || 'Meu App';
  const versionCode = Math.max(1, Number(config.buildNumber) || 1);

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
    if (entry.name === 'base/manifest/AndroidManifest.xml') {
      return {
        ...entry,
        data: patchProtoManifest(entry.data, {
          packageId: validPackageId,
          versionName: config.version || '1.0.0',
          versionCode,
          host,
        }),
      };
    }

    if (entry.name === 'base/resources.pb') {
      return {
        ...entry,
        data: patchProtoResourceTable(entry.data, validPackageId, appName),
      };
    }

    if (entry.name === 'base/assets/web2app.json') {
      return {
        ...entry,
        data: Buffer.from(runtimeJson, 'utf8'),
      };
    }

    if (iconBytes && entry.name.startsWith('base/res/mipmap-') && entry.name.endsWith('.png')) {
      return {
        ...entry,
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
        name: `base/assets/pwa/${cleanRel}`,
        data: Buffer.from(pf.base64, 'base64'),
        compress: true,
      });
    }
  }

  const identity = getOrCreateSigningIdentity();
  const signedEntries = addV1JarSignature(patchedEntries, identity, false);
  const { entriesBuf, centralDirBuf, eocdBuf } = buildAlignedZipParts(signedEntries);

  return Buffer.concat([entriesBuf, centralDirBuf, eocdBuf]);
}
