import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import JSZip from 'jszip';
import { buildSignedApk } from './server/apkBuilder';
import { buildSignedAab } from './server/aabBuilder';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '40mb' }));

// In-memory store for uploaded local PWA bundles (max 15 sessions)
interface PwaSession {
  files: Map<string, Buffer>;
  rawFiles: Array<{ path: string; base64: string }>;
  createdAt: number;
}
const pwaSessions = new Map<string, PwaSession>();

function guessMime(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'text/html; charset=utf-8';
  if (lower.endsWith('.js') || lower.endsWith('.mjs')) return 'application/javascript; charset=utf-8';
  if (lower.endsWith('.css')) return 'text/css; charset=utf-8';
  if (lower.endsWith('.json') || lower.endsWith('.webmanifest')) return 'application/json; charset=utf-8';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.ico')) return 'image/x-icon';
  if (lower.endsWith('.woff2')) return 'font/woff2';
  if (lower.endsWith('.woff')) return 'font/woff';
  return 'application/octet-stream';
}

// URL & PWA Metadata extraction endpoint
app.post('/api/analyze-url', async (req, res) => {
  try {
    let { url } = req.body;
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'URL inválida ou ausente.' });
    }

    url = url.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url;
    }

    const parsedUrl = new URL(url);
    const origin = parsedUrl.origin;
    const hostname = parsedUrl.hostname;

    // Fetch the target website HTML
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    let html = '';
    let responseHeaders: Record<string, string> = {};
    let isHttps = parsedUrl.protocol === 'https:';

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
        },
      });

      response.headers.forEach((value, key) => {
        responseHeaders[key.toLowerCase()] = value;
      });

      html = await response.text();
    } catch (fetchErr: any) {
      console.warn('Direct fetch failed or timed out:', fetchErr.message);
    } finally {
      clearTimeout(timeoutId);
    }

    // Extract Title
    let title = '';
    const ogTitleMatch = html.match(/<meta\s+property=["']og:title["']\s+content=["']([^"']+)["']/i) ||
      html.match(/<meta\s+content=["']([^"']+)["']\s+property=["']og:title["']/i);
    if (ogTitleMatch && ogTitleMatch[1]) {
      title = ogTitleMatch[1].trim();
    } else {
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      if (titleMatch && titleMatch[1]) {
        title = titleMatch[1].trim();
      }
    }

    if (!title) {
      // Derive clean name from domain
      const parts = hostname.replace('www.', '').split('.');
      title = parts[0] ? parts[0].charAt(0).toUpperCase() + parts[0].slice(1) : 'Meu Aplicativo';
    }

    // Extract Description
    let description = '';
    const ogDescMatch = html.match(/<meta\s+property=["']og:description["']\s+content=["']([^"']+)["']/i) ||
      html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
    if (ogDescMatch && ogDescMatch[1]) {
      description = ogDescMatch[1].trim();
    }

    // Extract Theme Color
    let themeColor = '#2563eb';
    const themeColorMatch = html.match(/<meta\s+name=["']theme-color["']\s+content=["']([^"']+)["']/i);
    if (themeColorMatch && themeColorMatch[1]) {
      themeColor = themeColorMatch[1].trim();
    }

    // Extract Icons
    let favicon = '';
    let appleTouchIcon = '';

    const appleIconMatch = html.match(/<link\s+[^>]*rel=["']apple-touch-icon(?:-precomposed)?["'][^>]*href=["']([^"']+)["']/i) ||
      html.match(/<link\s+[^>]*href=["']([^"']+)["'][^>]*rel=["']apple-touch-icon(?:-precomposed)?["']/i);
    if (appleIconMatch && appleIconMatch[1]) {
      appleTouchIcon = appleIconMatch[1];
    }

    const iconMatch = html.match(/<link\s+[^>]*rel=["'](?:shortcut )?icon["'][^>]*href=["']([^"']+)["']/i) ||
      html.match(/<link\s+[^>]*href=["']([^"']+)["'][^>]*rel=["'](?:shortcut )?icon["']/i);
    if (iconMatch && iconMatch[1]) {
      favicon = iconMatch[1];
    }

    // Resolve relative URLs
    const resolveUrl = (raw: string) => {
      if (!raw) return '';
      if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:')) {
        return raw;
      }
      try {
        return new URL(raw, origin).href;
      } catch {
        return '';
      }
    };

    favicon = resolveUrl(favicon) || `${origin}/favicon.ico`;
    appleTouchIcon = resolveUrl(appleTouchIcon) || favicon;

    // Detect and parse PWA Manifest (either direct .json/.webmanifest URL or <link rel="manifest"> in HTML)
    let manifestData: any = null;
    let manifestHref = '';
    const isDirectManifest =
      url.toLowerCase().endsWith('.json') ||
      url.toLowerCase().endsWith('.webmanifest') ||
      (responseHeaders['content-type'] || '').includes('manifest+json');

    if (isDirectManifest && html.trim().startsWith('{')) {
      try {
        manifestData = JSON.parse(html);
        manifestHref = url;
      } catch {
        manifestData = null;
      }
    } else {
      const manifestLinkMatch =
        html.match(/<link\s+[^>]*rel=["']manifest["'][^>]*href=["']([^"']+)["']/i) ||
        html.match(/<link\s+[^>]*href=["']([^"']+)["'][^>]*rel=["']manifest["']/i);
      const candidates = manifestLinkMatch?.[1]
        ? [resolveUrl(manifestLinkMatch[1])]
        : [`${origin}/manifest.webmanifest`, `${origin}/manifest.json`];

      for (const candidate of candidates) {
        if (!candidate) continue;
        try {
          const mResp = await fetch(candidate, {
            signal: AbortSignal.timeout(4000),
            headers: { Accept: 'application/manifest+json, application/json, */*' },
          });
          if (mResp.ok) {
            const text = await mResp.text();
            if (text.trim().startsWith('{')) {
              manifestData = JSON.parse(text);
              manifestHref = candidate;
              break;
            }
          }
        } catch {
          // ignore candidate errors
        }
      }
    }

    const hasManifest = Boolean(manifestData) || /<link\s+[^>]*rel=["']manifest["']/i.test(html);
    const hasServiceWorker =
      /serviceWorker\.register\s*\(/i.test(html) || /registerSW\.js|sw\.js/i.test(html);
    const hasViewport = /<meta\s+[^>]*name=["']viewport["']/i.test(html);

    let pwaStartUrl = url;
    let pwaDisplay = '';
    let pwaShortcuts: Array<{ label: string; icon: string; url: string }> = [];
    let shortName = '';

    if (manifestData) {
      if (manifestData.name) title = String(manifestData.name);
      if (manifestData.short_name) shortName = String(manifestData.short_name);
      if (manifestData.description) description = String(manifestData.description);
      if (manifestData.theme_color) themeColor = String(manifestData.theme_color);
      if (manifestData.display) pwaDisplay = String(manifestData.display);

      const manifestBase = manifestHref || origin;
      if (manifestData.start_url) {
        try {
          pwaStartUrl = new URL(manifestData.start_url, manifestBase).href;
        } catch {
          pwaStartUrl = origin;
        }
      } else if (isDirectManifest) {
        pwaStartUrl = origin;
      }

      if (Array.isArray(manifestData.icons) && manifestData.icons.length > 0) {
        const sortedIcons = [...manifestData.icons].sort((a: any, b: any) => {
          const sa = parseInt(String(a?.sizes || '0').split('x')[0], 10) || 0;
          const sb = parseInt(String(b?.sizes || '0').split('x')[0], 10) || 0;
          return sb - sa;
        });
        const bestIcon = sortedIcons[0]?.src;
        if (bestIcon) {
          try {
            appleTouchIcon = new URL(bestIcon, manifestBase).href;
            favicon = appleTouchIcon;
          } catch {
            // keep fallback
          }
        }
      }

      if (Array.isArray(manifestData.shortcuts) && manifestData.shortcuts.length > 0) {
        pwaShortcuts = manifestData.shortcuts.slice(0, 5).map((sc: any, idx: number) => ({
          label: String(sc.short_name || sc.name || `Aba ${idx + 1}`).slice(0, 14),
          icon: idx === 0 ? 'Home' : 'Compass',
          url: String(sc.url || '/'),
        }));
      }
    }

    // Check if iframe embedding is blocked
    const xFrameOptions = responseHeaders['x-frame-options'] || '';
    const csp = responseHeaders['content-security-policy'] || '';
    const frameBlocked =
      xFrameOptions.toUpperCase().includes('DENY') ||
      xFrameOptions.toUpperCase().includes('SAMEORIGIN') ||
      csp.includes("frame-ancestors 'none'") ||
      csp.includes("frame-ancestors 'self'");

    // Generate suggested clean Package ID (com.company.app)
    const cleanHost = hostname.replace(/^www\./, '').replace(/[^a-zA-Z0-9]/g, '');
    const cleanName = title.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'app';
    const packageId = `com.${cleanHost || 'web2app'}.${cleanName.slice(0, 15)}`;

    return res.json({
      url: isDirectManifest ? pwaStartUrl : url,
      title: title.slice(0, 50),
      shortName: (shortName || title).slice(0, 12),
      description: description.slice(0, 250),
      themeColor,
      backgroundColor: manifestData?.background_color || '#0f172a',
      favicon,
      appleTouchIcon,
      packageId,
      isHttps,
      hasManifest,
      hasServiceWorker,
      hasViewport,
      frameBlocked,
      isPwa: Boolean(manifestData),
      pwaDisplay,
      pwaStartUrl,
      pwaShortcuts,
    });
  } catch (error: any) {
    console.error('Analyze error:', error);
    return res.status(500).json({ error: error.message || 'Erro ao analisar URL' });
  }
});

// Store uploaded local PWA bundle for live simulation & APK/AAB embedding
app.post('/api/pwa-session', (req, res) => {
  try {
    const { files } = req.body as { files: Array<{ path: string; base64: string }> };
    if (!Array.isArray(files) || files.length === 0) {
      return res.status(400).json({ error: 'Nenhum arquivo PWA enviado.' });
    }

    if (pwaSessions.size >= 15) {
      const oldestKey = pwaSessions.keys().next().value;
      if (oldestKey) pwaSessions.delete(oldestKey);
    }

    const sessionId = Math.random().toString(36).substring(2, 10);
    const fileMap = new Map<string, Buffer>();
    for (const f of files) {
      const clean = f.path.replace(/^\/+/, '').replace(/\.\./g, '');
      if (clean) {
        fileMap.set(clean, Buffer.from(f.base64, 'base64'));
      }
    }

    pwaSessions.set(sessionId, {
      files: fileMap,
      rawFiles: files,
      createdAt: Date.now(),
    });

    return res.json({
      sessionId,
      previewUrl: `/api/pwa-session/${sessionId}/index.html`,
      fileCount: fileMap.size,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Erro ao processar pacote PWA' });
  }
});

app.get('/api/pwa-session/:id/*', (req, res) => {
  const session = pwaSessions.get(req.params.id);
  if (!session) {
    return res.status(404).send('Sessão PWA expirada ou não encontrada.');
  }

  let reqPath = (req.params as any)[0] || 'index.html';
  reqPath = reqPath.replace(/^\/+/, '') || 'index.html';

  let buf = session.files.get(reqPath);
  if (!buf && !reqPath.includes('.')) {
    reqPath = 'index.html';
    buf = session.files.get('index.html');
  }

  if (!buf) {
    return res.status(404).send('Arquivo não encontrado no pacote PWA.');
  }

  res.setHeader('Content-Type', guessMime(reqPath));
  return res.send(buf);
});

// Proxy preview endpoint for sites with strict X-Frame-Options
app.get('/api/proxy-preview', async (req, res) => {
  const targetUrl = req.query.url as string;
  if (!targetUrl) {
    return res.status(400).send('URL requerida');
  }

  try {
    const urlObj = new URL(targetUrl);
    const response = await fetch(targetUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });

    let html = await response.text();

    // Inject base tag so relative links, CSS, and images load correctly from the original server
    const baseTag = `<base href="${urlObj.origin}${urlObj.pathname}">`;
    if (html.includes('<head>')) {
      html = html.replace('<head>', `<head>${baseTag}`);
    } else {
      html = `${baseTag}${html}`;
    }

    // Strip frame busters
    html = html.replace(/window\.top\s*!==\s*window\.self/g, 'false');
    html = html.replace(/top\.location\s*=\s*self\.location/g, '// prevented');

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    // Remove frame headers so this can be safely embedded in our studio preview
    res.removeHeader('X-Frame-Options');
    res.removeHeader('Content-Security-Policy');
    return res.send(html);
  } catch (err: any) {
    return res.status(502).send(`
      <!DOCTYPE html>
      <html>
        <head><meta name="viewport" content="width=device-width, initial-scale=1.0"><style>body{background:#0f172a;color:#f8fafc;font-family:sans-serif;padding:24px;text-align:center;}</style></head>
        <body>
          <div style="margin-top:40px;">
            <svg width="48" height="48" fill="none" stroke="#ef4444" viewBox="0 0 24 24" style="margin:auto"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
            <h3 style="margin-top:16px;">Prévia segura do aplicativo</h3>
            <p style="color:#94a3b8;font-size:14px;">O site original não pôde ser carregado diretamente devido a políticas de segurança de rede da origem, mas o app nativo compilado funcionará normalmente usando a WebView local do Android/iOS.</p>
            <p style="font-size:12px;color:#64748b;">Destino: ${targetUrl}</p>
          </div>
        </body>
      </html>
    `);
  }
});

// AI Optimization & Store Metadata Generator
app.post('/api/ai-optimize', async (req, res) => {
  try {
    const { url, title, description, category } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      // Fallback deterministic smart metadata if API key is not configured
      return res.json({
        appStoreTitle: `${title || 'Meu App'} - Oficial`,
        subtitle: 'Acesse rápido e receba novidades exclusivas',
        playStoreDescription: `Bem-vindo ao aplicativo oficial de ${title || 'nosso serviço'}!\n\nAgora você pode navegar diretamente do seu smartphone com total velocidade, notificações instantâneas e a melhor experiência mobile.\n\n✨ Recursos Principais:\n• Navegação ultra rápida e otimizada\n• Notificações push com atualizações e ofertas\n• Modo offline inteligente\n• Acesso direto com um toque na tela inicial\n\nBaixe agora e aproveite!`,
        recommendedCategory: category || 'Shopping',
        keywords: ['aplicativo', 'oficial', 'mobile', 'compras', 'rapido', 'android', 'ios'],
        privacyPolicySnippet: `Este aplicativo exibe conteúdos fornecidos por ${url || 'nosso website'}. Respeitamos sua privacidade e não coletamos dados pessoais sensíveis além dos estritamente necessários para o funcionamento das notificações push e conectividade de rede.`,
        suggestedTabs: [
          { label: 'Início', icon: 'Home', path: '/' },
          { label: 'Explorar', icon: 'Search', path: '/buscar' },
          { label: 'Favoritos', icon: 'Heart', path: '/favoritos' },
          { label: 'Suporte', icon: 'HelpCircle', path: '/contato' },
        ],
        requiredPermissions: [
          { name: 'INTERNET', reason: 'Necessário para carregar o conteúdo do website online' },
          { name: 'POST_NOTIFICATIONS', reason: 'Para receber alertas importantes e avisos instantâneos' },
        ],
      });
    }

    const ai = new GoogleGenAI({});
    const prompt = `Você é um especialista em publicação de aplicativos nativos nas lojas Google Play Store e Apple App Store.
O usuário está convertendo o seguinte website em um aplicativo mobile nativo (Android APK e Apple iOS):
- URL: ${url}
- Nome atual: ${title}
- Resumo do site: ${description || 'Site web profissional'}
- Categoria pretendida: ${category || 'Geral'}

Gere em formato estritamente JSON (sem markdown, sem blocos de código adicionais):
{
  "appStoreTitle": "título curto e chamativo para o app (máx 30 caracteres)",
  "subtitle": "subtítulo cativante para a Apple App Store (máx 30 caracteres)",
  "playStoreDescription": "descrição completa e profissional para a Google Play Store (formatada com emojis, tópicos de benefícios e chamada para ação, em português)",
  "recommendedCategory": "categoria ideal (ex: E-commerce, Ferramentas, Notícias, Produtividade, etc.)",
  "keywords": ["5", "a", "8", "palavras-chave", "para", "aso"],
  "privacyPolicySnippet": "texto conciso de política de privacidade padrão para aprovação rápida na Google Play e App Store",
  "suggestedTabs": [
    {"label": "Início", "icon": "Home", "path": "/"},
    {"label": "Explorar", "icon": "Search", "path": "/produtos"},
    {"label": "Conta", "icon": "User", "path": "/conta"},
    {"label": "Ajuda", "icon": "HelpCircle", "path": "/contato"}
  ],
  "requiredPermissions": [
    {"name": "INTERNET", "reason": "Acesso para exibir conteúdos atualizados"},
    {"name": "POST_NOTIFICATIONS", "reason": "Envio de ofertas e notificações em tempo real"}
  ]
}`;

    // Add safe timeout
    const aiPromise = ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('AI generation timeout')), 6500)
    );

    const response: any = await Promise.race([aiPromise, timeoutPromise]);
    const text = response.text || '{}';
    const json = JSON.parse(text);
    return res.json(json);
  } catch (err: any) {
    console.error('Gemini optimize error:', err);
    // Graceful fallback
    return res.json({
      appStoreTitle: 'Meu App Oficial',
      subtitle: 'Versão nativa mobile oficial',
      playStoreDescription: 'Acesse todo o nosso conteúdo com performance nativa e notificações instantâneas no seu smartphone.',
      recommendedCategory: 'Utilidades',
      keywords: ['app', 'mobile', 'oficial'],
      privacyPolicySnippet: 'Este aplicativo utiliza visualização web segura para fornecer o serviço aos usuários cadastrados.',
      suggestedTabs: [
        { label: 'Início', icon: 'Home', path: '/' },
        { label: 'Buscar', icon: 'Search', path: '/busca' },
        { label: 'Contato', icon: 'Phone', path: '/contato' },
      ],
      requiredPermissions: [
        { name: 'INTERNET', reason: 'Carregamento do website e dados' },
      ],
    });
  }
});

// Helper to hydrate local PWA bundle files from pwaBundleId session
function hydratePwaFiles(config: any) {
  if (config.pwaBundleId && pwaSessions.has(config.pwaBundleId)) {
    const sess = pwaSessions.get(config.pwaBundleId)!;
    return { ...config, pwaFiles: sess.rawFiles };
  }
  return config;
}

// Direct Android Signed APK Builder endpoint
app.post('/api/build-apk', (req, res) => {
  try {
    const rawConfig = req.body;
    if (!rawConfig || !rawConfig.url) {
      return res.status(400).json({ error: 'Configuração inválida ou URL ausente.' });
    }
    const config = hydratePwaFiles(rawConfig);

    const apkBuffer = buildSignedApk(config);
    const safeName = (config.shortName || config.name || 'app')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'web2app';

    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}-v${config.version || '1.0.0'}.apk"`);
    res.setHeader('Content-Length', apkBuffer.length.toString());
    return res.send(apkBuffer);
  } catch (err: any) {
    console.error('APK build error:', err);
    return res.status(500).json({ error: err.message || 'Falha ao compilar APK' });
  }
});

// Direct Android Signed AAB Builder endpoint
app.post('/api/build-aab', (req, res) => {
  try {
    const rawConfig = req.body;
    if (!rawConfig || !rawConfig.url) {
      return res.status(400).json({ error: 'Configuração inválida ou URL ausente.' });
    }
    const config = hydratePwaFiles(rawConfig);

    const aabBuffer = buildSignedAab(config);
    const safeName = (config.shortName || config.name || 'app')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'web2app';

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}-v${config.version || '1.0.0'}.aab"`);
    res.setHeader('Content-Length', aabBuffer.length.toString());
    return res.send(aabBuffer);
  } catch (err: any) {
    console.error('AAB build error:', err);
    return res.status(500).json({ error: err.message || 'Falha ao compilar AAB' });
  }
});

// Combined Android APK + AAB Bundle Pack endpoint
app.post('/api/build-android-pack', async (req, res) => {
  try {
    const rawConfig = req.body;
    if (!rawConfig || !rawConfig.url) {
      return res.status(400).json({ error: 'Configuração inválida ou URL ausente.' });
    }
    const config = hydratePwaFiles(rawConfig);

    const apkBuffer = buildSignedApk(config);
    const aabBuffer = buildSignedAab(config);

    const safeName = (config.shortName || config.name || 'app')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'web2app';
    const ver = config.version || '1.0.0';

    const zip = new JSZip();
    zip.file(`${safeName}-v${ver}.apk`, apkBuffer);
    zip.file(`${safeName}-v${ver}.aab`, aabBuffer);
    zip.file(
      'LEIA-ME.txt',
      `Pacote Android Gerado - ${config.name || safeName} (v${ver})
Package ID: ${config.packageId}
URL: ${config.url}

1. ${safeName}-v${ver}.apk
   -> Arquivo pronto para instalar diretamente em qualquer celular Android (Android 6 ao 15).
   -> Assinado com APK Signature Scheme v1 + v2 e alinhado em 4 bytes.

2. ${safeName}-v${ver}.aab
   -> Android App Bundle pronto para envio na Google Play Console (assinado com JAR v1).
`
    );

    const zipBuffer = await zip.generateAsync({ type: 'nodebuffer' });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}-v${ver}-apk-aab.zip"`);
    res.setHeader('Content-Length', zipBuffer.length.toString());
    return res.send(zipBuffer);
  } catch (err: any) {
    console.error('Android pack build error:', err);
    return res.status(500).json({ error: err.message || 'Falha ao compilar APK e AAB' });
  }
});

async function startServer() {
  if (!isProduction) {
    // In development mode, mount Vite middleware
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve built files
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Web2App Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
