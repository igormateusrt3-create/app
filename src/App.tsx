import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { Header } from './components/Header';
import { UrlInputBar, LocalPwaImportPayload } from './components/UrlInputBar';
import { DeviceSimulator } from './components/DeviceSimulator';
import { TabsConfig } from './components/TabsConfig';
import { DownloadPanel } from './components/DownloadPanel';
import { AppConfig, DEFAULT_CONFIG } from './types/app';
import { Sparkles, CheckCircle2, ShieldCheck, Zap, Smartphone, Apple } from 'lucide-react';

export default function App() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isAiOptimizing, setIsAiOptimizing] = useState(false);
  const [frameBlocked, setFrameBlocked] = useState(false);
  const [analysisMeta, setAnalysisMeta] = useState<{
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
  }>({
    title: DEFAULT_CONFIG.name,
    themeColor: DEFAULT_CONFIG.themeColor,
    isHttps: true,
  });

  const handleConfigChange = (updated: Partial<AppConfig>) => {
    setConfig((prev) => ({ ...prev, ...updated }));
  };

  const handleAnalyzeUrl = async (targetUrl: string) => {
    try {
      setIsAnalyzing(true);
      let normalized = targetUrl.trim();
      if (!normalized.startsWith('http://') && !normalized.startsWith('https://')) {
        normalized = 'https://' + normalized;
      }

      // Optimistically update URL and reset local bundle session
      handleConfigChange({ url: normalized, pwaBundleId: undefined });

      const response = await fetch('/api/analyze-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: normalized }),
      });

      if (response.ok) {
        const data = await response.json();
        setFrameBlocked(!!data.frameBlocked);

        const sourceType: 'website' | 'pwa-url' = data.isPwa ? 'pwa-url' : 'website';

        setAnalysisMeta({
          title: data.title,
          themeColor: data.themeColor,
          favicon: data.appleTouchIcon || data.favicon,
          isHttps: data.isHttps,
          hasViewport: data.hasViewport,
          isPwa: !!data.isPwa,
          hasManifest: !!data.hasManifest,
          hasServiceWorker: !!data.hasServiceWorker,
          pwaDisplay: data.pwaDisplay || undefined,
          sourceType,
        });

        const hasPwaShortcuts = Array.isArray(data.pwaShortcuts) && data.pwaShortcuts.length > 0;

        // Auto-configure the native app parameters based on scanned website or PWA manifest
        handleConfigChange({
          url: data.url,
          sourceType,
          pwaBundleId: undefined,
          pwaMeta: {
            hasManifest: !!data.hasManifest,
            hasServiceWorker: !!data.hasServiceWorker,
            display: data.pwaDisplay || undefined,
            startUrl: data.pwaStartUrl || data.url,
            shortcutsCount: hasPwaShortcuts ? data.pwaShortcuts.length : 0,
          },
          name: data.title || config.name,
          shortName: data.shortName || (data.title || config.name).slice(0, 12),
          themeColor: data.themeColor || config.themeColor,
          backgroundColor: data.backgroundColor || config.backgroundColor,
          splashBgColor: data.themeColor || config.themeColor,
          iconBgColor: data.themeColor || config.themeColor,
          iconUrl: data.appleTouchIcon || data.favicon || '',
          iconType: (data.appleTouchIcon || data.favicon) ? 'custom' : 'preset',
          packageId: data.packageId || config.packageId,
          bundleId: data.packageId || config.bundleId,
          description: data.description || config.description,
          ...(hasPwaShortcuts
            ? {
                bottomNavEnabled: true,
                bottomNavTabs: data.pwaShortcuts.map((sc: any, idx: number) => ({
                  id: String(idx + 1),
                  label: sc.label,
                  icon: sc.icon || 'Compass',
                  url: sc.url || '/',
                })),
              }
            : {}),
        });

        // Trigger pleasant celebratory confetti
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.3 },
          colors: ['#3b82f6', '#10b981', '#6366f1'],
        });
      }
    } catch (err) {
      console.warn('URL analyze error:', err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleImportLocalPwa = (payload: LocalPwaImportPayload) => {
    const cleanId =
      payload.name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 15) || 'pwaapp';
    const generatedPackage = `com.pwa.${cleanId}`;
    const hasBundle = Boolean(payload.sessionId && payload.previewUrl);

    setFrameBlocked(false);
    setAnalysisMeta({
      title: payload.name,
      themeColor: payload.themeColor || config.themeColor,
      favicon: payload.iconDataUrl,
      isHttps: false,
      hasViewport: true,
      isPwa: true,
      hasManifest: payload.hasManifest,
      hasServiceWorker: payload.hasServiceWorker,
      pwaDisplay: payload.display || 'standalone',
      sourceType: hasBundle ? 'pwa-bundle' : 'pwa-url',
      pwaFileCount: payload.fileCount,
    });

    const hasShortcuts = Array.isArray(payload.shortcuts) && payload.shortcuts.length > 0;

    handleConfigChange({
      url: payload.previewUrl || payload.startUrl || config.url,
      sourceType: hasBundle ? 'pwa-bundle' : 'pwa-url',
      pwaBundleId: payload.sessionId,
      pwaMeta: {
        hasManifest: payload.hasManifest,
        hasServiceWorker: payload.hasServiceWorker,
        display: payload.display || 'standalone',
        startUrl: payload.startUrl || 'index.html',
        shortcutsCount: hasShortcuts ? payload.shortcuts!.length : 0,
      },
      name: payload.name,
      shortName: payload.shortName || payload.name.slice(0, 12),
      description: payload.description || config.description,
      themeColor: payload.themeColor || config.themeColor,
      backgroundColor: payload.backgroundColor || config.backgroundColor,
      splashBgColor: payload.backgroundColor || payload.themeColor || config.splashBgColor,
      iconBgColor: payload.themeColor || config.iconBgColor,
      iconUrl: payload.iconDataUrl || '',
      iconType: payload.iconDataUrl ? 'custom' : 'preset',
      packageId: generatedPackage,
      bundleId: generatedPackage,
      ...(hasShortcuts
        ? {
            bottomNavEnabled: true,
            bottomNavTabs: payload.shortcuts!.map((sc, idx) => ({
              id: String(idx + 1),
              label: sc.label,
              icon: sc.icon || 'Compass',
              url: sc.url || '/',
            })),
          }
        : {}),
    });

    confetti({
      particleCount: 65,
      spread: 70,
      origin: { y: 0.3 },
      colors: ['#6366f1', '#10b981', '#a855f7'],
    });
  };

  const handleAiOptimize = async () => {
    try {
      setIsAiOptimizing(true);
      const res = await fetch('/api/ai-optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: config.url,
          title: config.name,
          description: config.description,
          category: config.category,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        handleConfigChange({
          storeSubtitle: data.subtitle || config.storeSubtitle,
          description: data.playStoreDescription || config.description,
          category: data.recommendedCategory || config.category,
          storeKeywords: data.keywords || config.storeKeywords,
          privacyPolicy: data.privacyPolicySnippet || config.privacyPolicy,
          bottomNavTabs: data.suggestedTabs
            ? data.suggestedTabs.map((t: any, idx: number) => ({
                id: (idx + 1).toString(),
                label: t.label,
                icon: t.icon,
                url: t.path,
              }))
            : config.bottomNavTabs,
        });

        confetti({
          particleCount: 70,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#a855f7', '#ec4899', '#3b82f6'],
        });
      }
    } catch (err) {
      console.error('AI optimize error:', err);
    } finally {
      setIsAiOptimizing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col selection:bg-blue-500 selection:text-white">
      {/* Header */}
      <Header />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* Hero URL Input Section */}
        <section>
          <UrlInputBar
            currentUrl={config.url}
            onAnalyze={handleAnalyzeUrl}
            onImportLocalPwa={handleImportLocalPwa}
            isAnalyzing={isAnalyzing}
            analysisMeta={analysisMeta}
          />
        </section>

        {/* Studio Workspace: Device Simulator (Left) + Customizer Tabs (Right) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Interactive Mobile Device Preview Simulator */}
          <div className="lg:col-span-5 flex flex-col items-center sticky top-20">
            <DeviceSimulator
              config={config}
              frameBlocked={frameBlocked}
            />
          </div>

          {/* Right Column: Customization & Configuration Tabs */}
          <div className="lg:col-span-7 flex flex-col">
            <TabsConfig
              config={config}
              onChange={handleConfigChange}
              onOptimizeWithAi={handleAiOptimize}
              isAiOptimizing={isAiOptimizing}
              onTriggerSplashTest={() => {
                // Triggers splash on simulator
                const btn = document.querySelector('button[title*="Splash"]') as HTMLButtonElement;
                if (btn) btn.click();
              }}
            />
          </div>
        </section>

        {/* Platform Compilation & Download Center */}
        <section id="download-section" className="pt-4">
          <DownloadPanel config={config} />
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950/80 py-8 mt-12 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-slate-400">
            <Smartphone className="w-4 h-4 text-emerald-400" />
            <Apple className="w-4 h-4 text-blue-400" />
            <span className="font-semibold text-slate-300">Web2App Native Studio</span>
            <span>— Conversão automática de endereços web para APK &amp; iOS</span>
          </div>

          <div className="flex items-center gap-4 text-slate-400 text-[11px]">
            <span>Compatível com Google Play Store</span>
            <span>•</span>
            <span>Compatível com Apple App Store &amp; TestFlight</span>
            <span>•</span>
            <span>Privacidade &amp; Segurança Garantidas</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
