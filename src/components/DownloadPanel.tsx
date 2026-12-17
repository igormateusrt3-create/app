import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  Apple,
  QrCode,
  CheckCircle2,
  FileCode,
  Package,
  Layers,
  Sparkles,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Check,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AppConfig } from '../types/app';
import {
  generateAndroidProjectZip,
  generateIosProjectZip,
  generateAppleMobileConfig,
  generatePwaZip,
  generateAppIconBase64,
} from '../utils/projectGenerators';
import { generateQrCodeSvg } from '../utils/qrCode';

interface DownloadPanelProps {
  config: AppConfig;
}

export const DownloadPanel: React.FC<DownloadPanelProps> = ({ config }) => {
  const [activePlatform, setActivePlatform] = useState<'android' | 'ios' | 'pwa' | 'qrcode'>('android');
  const [isBuildingApk, setIsBuildingApk] = useState(false);
  const [isBuildingAndroid, setIsBuildingAndroid] = useState(false);
  const [isBuildingIos, setIsBuildingIos] = useState(false);
  const [isBuildingPwa, setIsBuildingPwa] = useState(false);
  const [buildProgress, setBuildProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');

  const triggerConfetti = () => {
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.7 },
      colors: ['#3b82f6', '#10b981', '#8b5cf6', '#ec4899'],
    });
  };

  const handleDownloadAndroidBinary = async (mode: 'apk' | 'aab' | 'pack') => {
    try {
      setIsBuildingApk(true);
      const labelMap = {
        apk: 'Gerando ícone PNG, configurando AndroidManifest e assinando .APK (v1 + v2)...',
        aab: 'Gerando ícone PNG, compilando Protobuf Manifest/Resources e assinando .AAB...',
        pack: 'Gerando pacote completo com .APK (celular) + .AAB (Google Play)...',
      };
      setStatusMessage(labelMap[mode]);

      const endpointMap = {
        apk: '/api/build-apk',
        aab: '/api/build-aab',
        pack: '/api/build-android-pack',
      };

      const iconPngBase64 = await generateAppIconBase64(config, 192);
      const { pwaFiles: _omitPwaFiles, ...leanConfig } = config;
      const response = await fetch(endpointMap[mode], {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...leanConfig,
          iconPngBase64,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Erro ao gerar pacote Android');
      }

      const blob = await response.blob();
      const safeName = (config.shortName || config.name || 'app')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || 'web2app';
      const ver = config.version || '1.0.0';

      const extMap = {
        apk: `${safeName}-v${ver}.apk`,
        aab: `${safeName}-v${ver}.aab`,
        pack: `${safeName}-v${ver}-apk-aab.zip`,
      };

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = extMap[mode];
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      triggerConfetti();
      setIsBuildingApk(false);
      setStatusMessage(
        mode === 'pack'
          ? 'Pacote .APK + .AAB gerado e baixado com sucesso!'
          : mode === 'aab'
          ? 'Arquivo .AAB (Android App Bundle) gerado e baixado com sucesso!'
          : 'Arquivo .APK assinado (v1 + v2) gerado e baixado com sucesso!'
      );
    } catch (err: any) {
      console.error(err);
      setIsBuildingApk(false);
      setStatusMessage(err.message || 'Erro ao compilar pacote Android.');
    }
  };

  const handleDownloadAndroidZip = async () => {
    try {
      setIsBuildingAndroid(true);
      setStatusMessage('Gerando projeto Gradle Kotlin para Android Studio...');
      setBuildProgress(25);

      setTimeout(async () => {
        setBuildProgress(65);
        setStatusMessage('Configurando AndroidManifest.xml, permissões e WebView...');

        const blob = await generateAndroidProjectZip(config);
        setBuildProgress(100);

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${config.packageId || 'app'}-android-studio.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        triggerConfetti();
        setIsBuildingAndroid(false);
        setStatusMessage('Projeto Android baixado com sucesso!');
      }, 700);
    } catch (err: any) {
      console.error(err);
      setIsBuildingAndroid(false);
      setStatusMessage('Erro ao gerar projeto Android.');
    }
  };

  const handleDownloadIosZip = async () => {
    try {
      setIsBuildingIos(true);
      setStatusMessage('Gerando projeto Xcode Swift para Apple iOS...');
      setBuildProgress(30);

      setTimeout(async () => {
        setBuildProgress(70);
        setStatusMessage('Configurando WKWebView, Info.plist e perfil Apple...');

        const blob = await generateIosProjectZip(config);
        setBuildProgress(100);

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${config.bundleId || 'app'}-ios-xcode.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        triggerConfetti();
        setIsBuildingIos(false);
        setStatusMessage('Projeto Apple iOS baixado com sucesso!');
      }, 700);
    } catch (err: any) {
      console.error(err);
      setIsBuildingIos(false);
      setStatusMessage('Erro ao gerar projeto iOS.');
    }
  };

  const handleDownloadMobileConfig = async () => {
    const content = await generateAppleMobileConfig(config);
    const blob = new Blob([content], { type: 'application/x-apple-aspen-config' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${config.shortName || 'app'}.mobileconfig`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    triggerConfetti();
    setStatusMessage('Perfil Apple MobileConfig baixado para teste direto no iPhone!');
  };

  const handleDownloadPwa = async () => {
    try {
      setIsBuildingPwa(true);
      const blob = await generatePwaZip(config);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${config.name}-pwa-manifest.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      triggerConfetti();
      setIsBuildingPwa(false);
    } catch (err) {
      console.error(err);
      setIsBuildingPwa(false);
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 backdrop-blur-xl shadow-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <h3 className="text-lg font-bold text-white">Central de Exportação &amp; Compilação</h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Gere aplicativos nativos prontos para compilar, testar no celular ou publicar nas lojas oficiais.
          </p>
        </div>

        {/* Platform Tabs */}
        <div className="flex items-center bg-slate-950 p-1.5 rounded-2xl border border-slate-800 self-start sm:self-auto">
          <button
            onClick={() => setActivePlatform('android')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              activePlatform === 'android'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Android APK</span>
          </button>

          <button
            onClick={() => setActivePlatform('ios')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              activePlatform === 'ios'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Apple className="w-3.5 h-3.5" />
            <span>Apple iOS</span>
          </button>

          <button
            onClick={() => setActivePlatform('qrcode')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              activePlatform === 'qrcode'
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Testar no Celular</span>
          </button>

          <button
            onClick={() => setActivePlatform('pwa')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              activePlatform === 'pwa'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>PWA</span>
          </button>
        </div>
      </div>

      {/* Android Tab */}
      {activePlatform === 'android' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Direct Signed APK + AAB Download */}
            <div className="p-5 bg-gradient-to-br from-emerald-950/60 via-emerald-950/30 to-slate-950 border border-emerald-500/40 rounded-2xl flex flex-col justify-between shadow-lg shadow-emerald-950/30">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    APK + AAB Diretos
                  </span>
                </div>
                <h4 className="text-sm font-bold text-white">Gerar .APK e .AAB Prontos</h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Gera e baixa o <b>.APK</b> (instalação direta no celular, assinado v1+v2) junto com o <b>.AAB</b> (Android App Bundle validado com Protobuf para Google Play), já com seu ícone PNG, nome, Splash e URL configurados!
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-emerald-300">
                  <span className="bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                    APK + AAB (SDK 34)
                  </span>
                  {config.sourceType === 'pwa-bundle' && (
                    <span className="bg-indigo-500/20 text-indigo-200 px-2 py-0.5 rounded border border-indigo-500/30">
                      PWA 100% Offline Embarcado
                    </span>
                  )}
                  {config.sourceType === 'pwa-url' && (
                    <span className="bg-purple-500/20 text-purple-200 px-2 py-0.5 rounded border border-purple-500/30">
                      PWA Online + WebView
                    </span>
                  )}
                  <span className="bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 font-mono">
                    {config.packageId}
                  </span>
                </div>
              </div>

              <div className="mt-5 space-y-2">
                <button
                  onClick={() => handleDownloadAndroidBinary('pack')}
                  disabled={isBuildingApk}
                  className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-emerald-500/25 transition-all flex items-center justify-center gap-2 active:scale-98 disabled:opacity-50"
                >
                  {isBuildingApk ? (
                    <>
                      <div className="w-4 h-4 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin"></div>
                      <span>Compilando &amp; Assinando...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>Baixar .APK + .AAB Juntos (.ZIP)</span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleDownloadAndroidBinary('apk')}
                    disabled={isBuildingApk}
                    className="py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-semibold text-[11px] transition flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Só .APK</span>
                  </button>
                  <button
                    onClick={() => handleDownloadAndroidBinary('aab')}
                    disabled={isBuildingApk}
                    className="py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-semibold text-[11px] transition flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Só .AAB</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Android Studio / AAB Google Play Project */}
            <div className="p-5 bg-slate-950 border border-slate-800 rounded-2xl flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-400 mb-3">
                  <Package className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-white">Projeto Android Studio &amp; .AAB (Google Play)</h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Código-fonte Kotlin completo com Gradle e automação GitHub Actions para gerar o <b>.AAB</b> assinado com sua chave oficial da Google Play Store.
                </p>
                <div className="mt-2.5 space-y-1.5 text-[11px] text-slate-400">
                  <div className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-blue-600/30 text-blue-300 flex items-center justify-center text-[10px] flex-shrink-0 mt-0.5">1</span>
                    <span><b>Google Play (.AAB):</b> abra no Android Studio e use <i>Generate Signed Bundle</i> (ou suba no GitHub Actions).</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-blue-600/30 text-blue-300 flex items-center justify-center text-[10px] flex-shrink-0 mt-0.5">2</span>
                    <span>Inclui ícones PNG, <code>proguard-rules.pro</code> e <code>AndroidManifest.xml</code> configurados.</span>
                  </div>
                </div>
              </div>

              <button
                onClick={handleDownloadAndroidZip}
                disabled={isBuildingAndroid}
                className="mt-5 w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 transition-all flex items-center justify-center gap-2 active:scale-98 disabled:opacity-50"
              >
                {isBuildingAndroid ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                    <span>Gerando Projeto ZIP...</span>
                  </>
                ) : (
                  <>
                    <FileCode className="w-4 h-4" />
                    <span>Baixar Projeto Kotlin / .AAB (.ZIP)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Apple iOS Tab */}
      {activePlatform === 'ios' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Instant MobileConfig direct iOS installer */}
            <div className="p-5 bg-gradient-to-br from-indigo-950/40 to-slate-950 border border-indigo-500/30 rounded-2xl flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 mb-3">
                  <Zap className="w-5 h-5 text-amber-400" />
                </div>
                <h4 className="text-sm font-bold text-white">Instalar Direto no iPhone (Sem Mac!)</h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Baixe o perfil oficial <b>.mobileconfig</b> com ícone PNG já embutido. Abra no <b>Safari do iPhone</b> para instalar direto na tela inicial em tela cheia, sem precisar de Mac!
                </p>
                <div className="mt-3 flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
                  <Sparkles className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>
                    {config.sourceType === 'pwa-bundle'
                      ? 'Atenção: perfis .mobileconfig do iOS exigem um endereço HTTPS público. Para PWA local (.ZIP), publique o site ou use o .APK/.AAB no Android.'
                      : 'Método imediato para testes e distribuição direta no iOS!'}
                  </span>
                </div>
              </div>

              <button
                onClick={handleDownloadMobileConfig}
                disabled={config.sourceType === 'pwa-bundle'}
                className="mt-5 w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 active:scale-98 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4" />
                <span>Baixar Perfil Apple (.mobileconfig)</span>
              </button>
            </div>

            {/* Complete Xcode Project */}
            <div className="p-5 bg-slate-950 border border-slate-800 rounded-2xl flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-200 mb-3">
                  <Apple className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-white">Projeto Xcode Swift Completo (.ZIP)</h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Projeto Swift com WKWebView, Info.plist, ícones AppIcon (1024px), <code>project.yml</code> (XcodeGen) e workflow macOS CI para compilar e publicar na App Store / TestFlight.
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-blue-300">
                  <span className="bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                    iOS 15.0+
                  </span>
                  <span className="bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                    Swift 5 / XcodeGen
                  </span>
                  <span className="bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                    AppIcon Incluso
                  </span>
                </div>
              </div>

              <button
                onClick={handleDownloadIosZip}
                disabled={isBuildingIos}
                className="mt-5 w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 transition-all flex items-center justify-center gap-2 active:scale-98 disabled:opacity-50"
              >
                {isBuildingIos ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                    <span>Gerando Arquivos Xcode...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Baixar Projeto Xcode (.ZIP)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Tab */}
      {activePlatform === 'qrcode' && (
        <div className="p-6 bg-slate-950 border border-slate-800 rounded-2xl animate-in fade-in duration-200 flex flex-col items-center text-center">
          <div className="bg-white p-4 rounded-2xl shadow-xl mb-4">
            <img
              src={generateQrCodeSvg(
                config.url.startsWith('/') && typeof window !== 'undefined'
                  ? `${window.location.origin}${config.url}`
                  : config.url,
                220
              )}
              alt="QR Code do App"
              className="w-48 h-48 rounded-lg"
            />
          </div>
          <h4 className="text-base font-bold text-white">Escaneie com a câmera do seu celular</h4>
          <p className="text-xs text-slate-400 max-w-sm mt-1">
            {config.sourceType === 'pwa-bundle'
              ? 'Como este PWA foi carregado localmente (.ZIP), recomendamos baixar o .APK na aba Android para testar no aparelho.'
              : 'Abra a câmera do seu iPhone ou Android e aponte para a tela para testar o site ou PWA no seu aparelho real agora mesmo.'}
          </p>
          <div className="mt-4 px-3.5 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-300 truncate max-w-md">
            {config.url}
          </div>
        </div>
      )}

      {/* PWA Tab */}
      {activePlatform === 'pwa' && (
        <div className="p-6 bg-slate-950 border border-slate-800 rounded-2xl animate-in fade-in duration-200 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="max-w-md">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400 mb-3">
              <Layers className="w-5 h-5" />
            </div>
            <h4 className="text-base font-bold text-white">Pacote Progressive Web App (PWA)</h4>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Inclui <code className="text-purple-300">manifest.json</code> e <code className="text-purple-300">service-worker.js</code> prontos para adicionar ao seu servidor web, permitindo que visitantes instalem o aplicativo direto pelo navegador Chrome ou Safari.
            </p>
          </div>

          <button
            onClick={handleDownloadPwa}
            disabled={isBuildingPwa}
            className="w-full md:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-purple-600/20 transition-all flex items-center justify-center gap-2 flex-shrink-0 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>Baixar Manifest &amp; Service Worker (.ZIP)</span>
          </button>
        </div>
      )}

      {/* Progress / Status feedback toast */}
      {statusMessage && (
        <div className="mt-4 p-3 bg-slate-950/80 border border-slate-800 rounded-xl flex items-center justify-between text-xs text-slate-300 animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{statusMessage}</span>
          </div>
          <button
            onClick={() => setStatusMessage('')}
            className="text-slate-500 hover:text-slate-300 text-xs"
          >
            Fechar
          </button>
        </div>
      )}
    </div>
  );
};
