import React, { useState, useRef, useEffect } from 'react';
import JSZip from 'jszip';
import {
  Globe,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Upload,
  FileArchive,
  Layers,
  Cpu,
} from 'lucide-react';

export interface LocalPwaImportPayload {
  sessionId?: string;
  previewUrl?: string;
  fileCount?: number;
  fileName: string;
  name: string;
  shortName: string;
  description?: string;
  themeColor?: string;
  backgroundColor?: string;
  iconDataUrl?: string;
  hasManifest: boolean;
  hasServiceWorker: boolean;
  display?: string;
  startUrl?: string;
  shortcuts?: Array<{ label: string; icon: string; url: string }>;
  isManifestOnly?: boolean;
}

interface UrlInputBarProps {
  currentUrl: string;
  onAnalyze: (url: string) => Promise<void>;
  onImportLocalPwa: (payload: LocalPwaImportPayload) => void;
  isAnalyzing: boolean;
  analysisMeta?: {
    title?: string;
    themeColor?: string;
    favicon?: string;
    isHttps?: boolean;
    hasViewport?: boolean;
    isPwa?: boolean;
    hasManifest?: boolean;
    hasServiceWorker?: boolean;
    pwaDisplay?: string;
    sourceType?: 'website' | 'pwa-url' | 'pwa-bundle';
    pwaFileCount?: number;
  };
}

const PRESET_SITES = [
  {
    label: '🎨 PWA Excalidraw',
    url: 'https://excalidraw.com',
    name: 'Excalidraw PWA',
  },
  {
    label: '🖼️ PWA Squoosh',
    url: 'https://squoosh.app',
    name: 'Squoosh PWA',
  },
  {
    label: '🛍️ E-commerce',
    url: 'https://demo.e-commerce.app',
    name: 'Loja Fashion Store',
  },
  {
    label: '📰 Portal Notícias',
    url: 'https://news.ycombinator.com',
    name: 'Hacker News Mobile',
  },
  {
    label: '💼 GitHub',
    url: 'https://github.com',
    name: 'GitHub Hub App',
  },
];

function guessImageMime(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.ico')) return 'image/x-icon';
  return 'image/png';
}

export const UrlInputBar: React.FC<UrlInputBarProps> = ({
  currentUrl,
  onAnalyze,
  onImportLocalPwa,
  isAnalyzing,
  analysisMeta,
}) => {
  const [inputMode, setInputMode] = useState<'url' | 'pwa-upload'>('url');
  const [inputValue, setInputValue] = useState(currentUrl);
  const [errorMsg, setErrorMsg] = useState('');
  const [isImportingZip, setIsImportingZip] = useState(false);
  const [uploadedInfo, setUploadedInfo] = useState<{ fileName: string; fileCount: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (currentUrl && !currentUrl.startsWith('/api/pwa-session/')) {
      setInputValue(currentUrl);
    }
  }, [currentUrl]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const trimmed = inputValue.trim();
    if (!trimmed) {
      setErrorMsg('Por favor, digite o endereço do site ou do manifest.json do PWA.');
      return;
    }
    setUploadedInfo(null);
    onAnalyze(trimmed);
  };

  const handleSelectPreset = (preset: (typeof PRESET_SITES)[0]) => {
    setInputMode('url');
    setInputValue(preset.url);
    setErrorMsg('');
    setUploadedInfo(null);
    onAnalyze(preset.url);
  };

  const processUploadedFile = async (file: File) => {
    setErrorMsg('');
    const lowerName = file.name.toLowerCase();

    if (lowerName.endsWith('.json') || lowerName.endsWith('.webmanifest')) {
      try {
        setIsImportingZip(true);
        const text = await file.text();
        const manifest = JSON.parse(text);
        const appName = String(manifest.name || manifest.short_name || file.name.replace(/\.(json|webmanifest)$/i, ''));
        const shortName = String(manifest.short_name || appName).slice(0, 12);
        const rawStart = manifest.start_url ? String(manifest.start_url) : '';
        const isHttpStart = rawStart.startsWith('http://') || rawStart.startsWith('https://');

        let iconDataUrl = '';
        if (Array.isArray(manifest.icons) && manifest.icons.length > 0) {
          const sorted = [...manifest.icons].sort((a: any, b: any) => {
            const sa = parseInt(String(a?.sizes || '0').split('x')[0], 10) || 0;
            const sb = parseInt(String(b?.sizes || '0').split('x')[0], 10) || 0;
            return sb - sa;
          });
          const src = String(sorted[0]?.src || '');
          if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
            iconDataUrl = src;
          }
        }

        const shortcuts = Array.isArray(manifest.shortcuts)
          ? manifest.shortcuts.slice(0, 5).map((sc: any, idx: number) => ({
              label: String(sc.short_name || sc.name || `Aba ${idx + 1}`).slice(0, 14),
              icon: idx === 0 ? 'Home' : 'Compass',
              url: String(sc.url || '/'),
            }))
          : undefined;

        onImportLocalPwa({
          fileName: file.name,
          name: appName.slice(0, 50),
          shortName,
          description: manifest.description ? String(manifest.description).slice(0, 250) : undefined,
          themeColor: manifest.theme_color ? String(manifest.theme_color) : undefined,
          backgroundColor: manifest.background_color ? String(manifest.background_color) : undefined,
          iconDataUrl: iconDataUrl || undefined,
          hasManifest: true,
          hasServiceWorker: false,
          display: manifest.display ? String(manifest.display) : 'standalone',
          startUrl: isHttpStart ? rawStart : undefined,
          shortcuts,
          isManifestOnly: true,
        });

        setUploadedInfo({ fileName: file.name, fileCount: 1 });
        if (isHttpStart) {
          setInputValue(rawStart);
        }
      } catch (err: any) {
        setErrorMsg('Não foi possível ler o manifest JSON: ' + (err?.message || 'formato inválido'));
      } finally {
        setIsImportingZip(false);
      }
      return;
    }

    if (!lowerName.endsWith('.zip')) {
      setErrorMsg('Envie um arquivo .ZIP do seu PWA (com index.html / manifest.json) ou um arquivo manifest.json.');
      return;
    }

    try {
      setIsImportingZip(true);
      const buffer = await file.arrayBuffer();
      const zip = await JSZip.loadAsync(buffer);

      const rawEntries: Array<{ rawPath: string; entry: JSZip.JSZipObject }> = [];
      zip.forEach((relativePath, zipEntry) => {
        if (zipEntry.dir) return;
        const normalized = relativePath.replace(/^\/+/, '');
        if (!normalized || normalized.startsWith('__MACOSX/') || normalized.endsWith('.DS_Store')) return;
        rawEntries.push({ rawPath: normalized, entry: zipEntry });
      });

      if (rawEntries.length === 0) {
        throw new Error('O arquivo .ZIP está vazio.');
      }

      // Strip single shared top-level root folder (e.g., dist/index.html -> index.html)
      const firstSegments = new Set(rawEntries.map((item) => item.rawPath.split('/')[0]));
      const allHaveSlash = rawEntries.every((item) => item.rawPath.includes('/'));
      const stripPrefix = firstSegments.size === 1 && allHaveSlash ? `${Array.from(firstSegments)[0]}/` : '';

      const files: Array<{ path: string; base64: string }> = [];
      const fileLookup = new Map<string, string>(); // normalized path -> base64
      let totalBytes = 0;

      for (const item of rawEntries) {
        let cleanPath = stripPrefix ? item.rawPath.slice(stripPrefix.length) : item.rawPath;
        cleanPath = cleanPath.replace(/^\.\//, '').replace(/^\/+/, '');
        if (!cleanPath) continue;

        const base64 = await item.entry.async('base64');
        totalBytes += Math.floor((base64.length * 3) / 4);
        if (totalBytes > 26 * 1024 * 1024) {
          throw new Error('O pacote PWA excede o limite de 26 MB descompactados.');
        }

        files.push({ path: cleanPath, base64 });
        fileLookup.set(cleanPath.toLowerCase(), base64);
      }

      // Locate index.html
      const indexEntry = files.find((f) => f.path.toLowerCase() === 'index.html');
      if (!indexEntry) {
        throw new Error('O arquivo .ZIP precisa conter um index.html na raiz (ou dentro da pasta principal do build).');
      }

      // Locate manifest.webmanifest or manifest.json
      const manifestEntry =
        files.find((f) => f.path.toLowerCase() === 'manifest.webmanifest') ||
        files.find((f) => f.path.toLowerCase() === 'manifest.json') ||
        files.find((f) => f.path.toLowerCase().endsWith('/manifest.webmanifest')) ||
        files.find((f) => f.path.toLowerCase().endsWith('/manifest.json'));

      let manifest: any = null;
      if (manifestEntry) {
        try {
          const decoded = new TextDecoder().decode(Uint8Array.from(atob(manifestEntry.base64), (c) => c.charCodeAt(0)));
          manifest = JSON.parse(decoded);
        } catch {
          manifest = null;
        }
      }

      // Inspect index.html for fallback title / theme-color / manifest link / SW registration
      const indexHtml = new TextDecoder().decode(Uint8Array.from(atob(indexEntry.base64), (c) => c.charCodeAt(0)));
      const titleMatch = indexHtml.match(/<title[^>]*>([^<]+)<\/title>/i);
      const themeMatch = indexHtml.match(/<meta\s+name=["']theme-color["']\s+content=["']([^"']+)["']/i);
      const hasSwFile = files.some((f) => /(^|\/)(sw|service-worker|registerSW)\.m?js$/i.test(f.path));
      const hasServiceWorker = hasSwFile || /serviceWorker\.register\s*\(/i.test(indexHtml);

      // Try to extract best icon from manifest inside ZIP
      let iconDataUrl = '';
      if (manifest && Array.isArray(manifest.icons) && manifest.icons.length > 0) {
        const sorted = [...manifest.icons].sort((a: any, b: any) => {
          const sa = parseInt(String(a?.sizes || '0').split('x')[0], 10) || 0;
          const sb = parseInt(String(b?.sizes || '0').split('x')[0], 10) || 0;
          return sb - sa;
        });

        for (const ic of sorted) {
          const src = String(ic?.src || '').trim();
          if (!src) continue;
          if (src.startsWith('data:') || src.startsWith('http://') || src.startsWith('https://')) {
            iconDataUrl = src;
            break;
          }
          const manifestDir = manifestEntry?.path.includes('/')
            ? manifestEntry.path.slice(0, manifestEntry.path.lastIndexOf('/') + 1)
            : '';
          const candidate1 = src.replace(/^\.\//, '').replace(/^\/+/, '').toLowerCase();
          const candidate2 = (manifestDir + src.replace(/^\.\//, '')).replace(/^\/+/, '').toLowerCase();
          const matchedBase64 = fileLookup.get(candidate1) || fileLookup.get(candidate2);
          if (matchedBase64) {
            iconDataUrl = `data:${guessImageMime(src)};base64,${matchedBase64}`;
            break;
          }
        }
      }

      // Fallback favicon inside ZIP if manifest icon not found
      if (!iconDataUrl) {
        const fallbackPng = files.find((f) => /(icon|logo|apple-touch-icon).*\.png$/i.test(f.path));
        if (fallbackPng) {
          iconDataUrl = `data:image/png;base64,${fallbackPng.base64}`;
        }
      }

      // Upload files to /api/pwa-session
      const resp = await fetch('/api/pwa-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files }),
      });

      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw new Error(errBody.error || 'Falha ao enviar pacote PWA para o servidor.');
      }

      const sessionData = await resp.json();

      const appName = String(
        manifest?.name ||
          manifest?.short_name ||
          titleMatch?.[1]?.trim() ||
          file.name.replace(/\.zip$/i, '')
      ).slice(0, 50);

      const shortcuts = Array.isArray(manifest?.shortcuts)
        ? manifest.shortcuts.slice(0, 5).map((sc: any, idx: number) => ({
            label: String(sc.short_name || sc.name || `Aba ${idx + 1}`).slice(0, 14),
            icon: idx === 0 ? 'Home' : 'Compass',
            url: String(sc.url || '/'),
          }))
        : undefined;

      setUploadedInfo({ fileName: file.name, fileCount: sessionData.fileCount || files.length });

      onImportLocalPwa({
        sessionId: sessionData.sessionId,
        previewUrl: sessionData.previewUrl,
        fileCount: sessionData.fileCount || files.length,
        fileName: file.name,
        name: appName,
        shortName: String(manifest?.short_name || appName).slice(0, 12),
        description: manifest?.description ? String(manifest.description).slice(0, 250) : undefined,
        themeColor: manifest?.theme_color || themeMatch?.[1] || undefined,
        backgroundColor: manifest?.background_color || undefined,
        iconDataUrl: iconDataUrl || undefined,
        hasManifest: Boolean(manifest),
        hasServiceWorker,
        display: manifest?.display ? String(manifest.display) : 'standalone',
        startUrl: 'index.html',
        shortcuts,
        isManifestOnly: false,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao processar arquivo .ZIP do PWA.');
    } finally {
      setIsImportingZip(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  return (
    <div className="w-full bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-7 backdrop-blur-xl shadow-2xl relative overflow-hidden">
      {/* Background glow subtle effect */}
      <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20"></div>

      <div className="relative z-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
              <span>Converter Site ou PWA em App Nativo</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Cole o link do site, URL de PWA (<code className="text-slate-300">manifest.json</code>) ou importe um pacote PWA local (<code className="text-slate-300">.ZIP</code>) para gerar APK, AAB e iOS.
            </p>
          </div>

          {/* Source Mode Switcher */}
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 self-start md:self-auto flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                setInputMode('url');
                setErrorMsg('');
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                inputMode === 'url'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Site ou PWA (URL)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setInputMode('pwa-upload');
                setErrorMsg('');
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                inputMode === 'pwa-upload'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar PWA (.ZIP)</span>
            </button>
          </div>
        </div>

        {inputMode === 'url' ? (
          /* URL / Online PWA Input Form */
          <form onSubmit={handleSubmit} className="relative">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-slate-950 p-2 rounded-2xl border border-slate-800 focus-within:border-blue-500/80 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all shadow-inner">
              <div className="flex items-center gap-2.5 px-3 flex-1">
                <Globe className="w-5 h-5 text-blue-400 flex-shrink-0" />
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="https://seusite.com.br ou https://app.com/manifest.json"
                  className="w-full bg-transparent text-sm sm:text-base text-white placeholder-slate-500 focus:outline-none py-1.5"
                />
              </div>

              <button
                type="submit"
                disabled={isAnalyzing}
                className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-blue-600/25 transition-all flex items-center justify-center gap-2 active:scale-98 disabled:opacity-50 flex-shrink-0"
              >
                {isAnalyzing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                    <span>Analisando...</span>
                  </>
                ) : (
                  <>
                    <span>Analisar &amp; Converter</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          /* Local PWA ZIP / manifest.json Uploader */
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => !isImportingZip && fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-5 transition-all flex flex-col sm:flex-row items-center justify-between gap-4 ${
              isDragging
                ? 'border-indigo-400 bg-indigo-500/10'
                : 'border-slate-700 hover:border-indigo-500/70 bg-slate-950/80'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip,.json,.webmanifest"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex items-center gap-3.5 text-left">
              <div className="w-11 h-11 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 flex-shrink-0">
                <FileArchive className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">
                  {uploadedInfo
                    ? `Pacote carregado: ${uploadedInfo.fileName} (${uploadedInfo.fileCount} arquivo${uploadedInfo.fileCount > 1 ? 's' : ''})`
                    : 'Arraste seu pacote PWA (.ZIP) ou manifest.json aqui'}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  O código do seu PWA será embutido dentro do <b className="text-emerald-400">.APK</b> e <b className="text-emerald-400">.AAB</b> para rodar 100% offline no Android.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isImportingZip}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg shadow-indigo-600/20 flex items-center gap-2 flex-shrink-0 disabled:opacity-50"
            >
              {isImportingZip ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/25 border-t-white rounded-full animate-spin"></div>
                  <span>Processando PWA...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Selecionar Arquivo</span>
                </>
              )}
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="mt-2.5 flex items-center gap-1.5 text-xs text-rose-400">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Preset quick test chips */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-slate-400 mr-1">Ou teste um site / PWA:</span>
          {PRESET_SITES.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => handleSelectPreset(preset)}
              className="text-xs px-3 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition flex items-center gap-1.5 active:scale-95"
            >
              <span>{preset.label}</span>
            </button>
          ))}
        </div>

        {/* Live Detected Metadata Indicators */}
        {analysisMeta && (
          <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-wrap items-center gap-2.5 text-xs">
            {analysisMeta.title && (
              <div className="flex items-center gap-1.5 bg-slate-950 px-3 py-1 rounded-lg border border-slate-800 text-slate-200">
                {analysisMeta.favicon && (
                  <img src={analysisMeta.favicon} alt="icon" className="w-4 h-4 rounded-sm object-contain" />
                )}
                <span className="font-medium truncate max-w-[200px]">{analysisMeta.title}</span>
              </div>
            )}

            {(analysisMeta.isPwa || analysisMeta.sourceType === 'pwa-bundle') && (
              <div className="flex items-center gap-1.5 bg-indigo-500/15 text-indigo-300 px-2.5 py-1 rounded-lg border border-indigo-500/30 text-[11px] font-semibold">
                <Layers className="w-3.5 h-3.5" />
                <span>
                  {analysisMeta.sourceType === 'pwa-bundle'
                    ? `PWA Offline (${analysisMeta.pwaFileCount || 1} arquivos)`
                    : 'PWA Detectado'}
                </span>
              </div>
            )}

            {analysisMeta.hasManifest && (
              <div className="flex items-center gap-1 bg-purple-500/10 text-purple-300 px-2.5 py-1 rounded-lg border border-purple-500/20 text-[11px] font-medium">
                <span>Manifest OK</span>
                {analysisMeta.pwaDisplay && (
                  <span className="text-purple-400/80">({analysisMeta.pwaDisplay})</span>
                )}
              </div>
            )}

            {analysisMeta.hasServiceWorker && (
              <div className="flex items-center gap-1 bg-cyan-500/10 text-cyan-300 px-2.5 py-1 rounded-lg border border-cyan-500/20 text-[11px] font-medium">
                <Cpu className="w-3.5 h-3.5" />
                <span>Service Worker</span>
              </div>
            )}

            {analysisMeta.isHttps && (
              <div className="flex items-center gap-1 bg-emerald-500/10 text-emerald-400 px-2.5 py-1 rounded-lg border border-emerald-500/20 text-[11px] font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>HTTPS</span>
              </div>
            )}

            {analysisMeta.themeColor && (
              <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 text-slate-300 text-[11px]">
                <div
                  className="w-3 h-3 rounded-full border border-white/20"
                  style={{ backgroundColor: analysisMeta.themeColor }}
                ></div>
                <span>{analysisMeta.themeColor}</span>
              </div>
            )}

            <div className="flex items-center gap-1 text-[11px] text-slate-400 ml-auto">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
              <span>
                {analysisMeta.sourceType === 'pwa-bundle'
                  ? 'PWA Offline para APK/AAB Pronto'
                  : 'WebView Android & iOS Pronta'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
