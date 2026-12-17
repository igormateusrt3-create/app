import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  Apple,
  RotateCw,
  WifiOff,
  Bell,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  Compass,
  Home,
  Heart,
  User,
  ShoppingBag,
  Search,
  Settings,
  HelpCircle,
  Menu,
} from 'lucide-react';
import { AppConfig } from '../types/app';

interface DeviceSimulatorProps {
  config: AppConfig;
  frameBlocked?: boolean;
}

const ICON_MAP: Record<string, React.ElementType> = {
  Home,
  Search,
  Compass,
  Heart,
  User,
  ShoppingBag,
  Settings,
  HelpCircle,
  Menu,
  Smartphone,
};

export const DeviceSimulator: React.FC<DeviceSimulatorProps> = ({ config, frameBlocked }) => {
  const [deviceType, setDeviceType] = useState<'ios' | 'android'>('ios');
  const [isSplashPlaying, setIsSplashPlaying] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [showNotification, setShowNotification] = useState(false);
  const [isLoadingUrl, setIsLoadingUrl] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [activeTabId, setActiveTabId] = useState<string>('1');
  const [currentTime, setCurrentTime] = useState('09:41');

  useEffect(() => {
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    setCurrentTime(`${hours}:${minutes}`);
  }, []);

  const triggerSplash = () => {
    setIsSplashPlaying(true);
    setTimeout(() => {
      setIsSplashPlaying(false);
    }, (config.splashDuration || 2) * 1000);
  };

  const triggerNotification = () => {
    setShowNotification(true);
    setTimeout(() => {
      setShowNotification(false);
    }, 4500);
  };

  const reloadPreview = () => {
    setIsLoadingUrl(true);
    setIframeKey((prev) => prev + 1);
    setTimeout(() => setIsLoadingUrl(false), 800);
  };

  // Determine iframe source: local PWA sessions load directly; external frame-blocked sites use proxy
  const isLocalPwa = config.url.startsWith('/api/pwa-session/');
  const previewSrc =
    !isLocalPwa && frameBlocked
      ? `/api/proxy-preview?url=${encodeURIComponent(config.url)}`
      : config.url;

  return (
    <div className="flex flex-col items-center w-full">
      {/* Device Toolbar */}
      <div className="w-full max-w-md mb-4 flex items-center justify-between bg-slate-900/90 border border-slate-800 p-2 rounded-2xl backdrop-blur-md shadow-lg">
        {/* Switch Device */}
        <div className="flex bg-slate-800/80 p-1 rounded-xl">
          <button
            onClick={() => setDeviceType('ios')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              deviceType === 'ios'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Simular no Apple iPhone 16 Pro"
          >
            <Apple className="w-3.5 h-3.5" />
            <span>iPhone 16</span>
          </button>
          <button
            onClick={() => setDeviceType('android')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              deviceType === 'android'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Simular no Android Pixel 9"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Android</span>
          </button>
        </div>

        {/* Action simulator triggers */}
        <div className="flex items-center gap-1">
          <button
            onClick={triggerSplash}
            className="p-2 text-slate-400 hover:text-amber-400 hover:bg-slate-800/60 rounded-lg transition text-xs flex items-center gap-1"
            title="Testar animação da Splash Screen nativa"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline text-[11px]">Splash</span>
          </button>

          <button
            onClick={triggerNotification}
            className="p-2 text-slate-400 hover:text-blue-400 hover:bg-slate-800/60 rounded-lg transition text-xs flex items-center gap-1"
            title="Disparar Notificação Push simulada"
          >
            <Bell className="w-3.5 h-3.5 text-blue-400" />
            <span className="hidden sm:inline text-[11px]">Push</span>
          </button>

          <button
            onClick={() => setIsOffline(!isOffline)}
            className={`p-2 rounded-lg transition text-xs flex items-center gap-1 ${
              isOffline
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                : 'text-slate-400 hover:text-rose-400 hover:bg-slate-800/60'
            }`}
            title="Alternar modo offline (sem internet)"
          >
            <WifiOff className="w-3.5 h-3.5" />
            <span className="hidden sm:inline text-[11px]">{isOffline ? 'Offline On' : 'Offline'}</span>
          </button>

          <button
            onClick={reloadPreview}
            className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 rounded-lg transition"
            title="Recarregar tela"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isLoadingUrl ? 'animate-spin text-blue-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Realistic Mobile Device Frame */}
      <div className="relative">
        {deviceType === 'ios' ? (
          /* ================= Apple iPhone 16 Pro Frame ================= */
          <div className="w-[340px] sm:w-[370px] h-[720px] rounded-[52px] bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 p-[10px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8),0_0_0_1px_rgba(255,255,255,0.1)] relative border border-slate-600/40">
            {/* Volume & Power buttons */}
            <div className="absolute -left-[14px] top-[115px] w-[4px] h-[26px] bg-slate-600 rounded-l-md"></div>
            <div className="absolute -left-[14px] top-[155px] w-[4px] h-[48px] bg-slate-600 rounded-l-md"></div>
            <div className="absolute -left-[14px] top-[215px] w-[4px] h-[48px] bg-slate-600 rounded-l-md"></div>
            <div className="absolute -right-[14px] top-[170px] w-[4px] h-[64px] bg-slate-600 rounded-r-md"></div>

            {/* Inner Screen Display */}
            <div
              className="w-full h-full rounded-[44px] overflow-hidden relative flex flex-col shadow-inner"
              style={{ backgroundColor: config.backgroundColor || '#090d16' }}
            >
              {/* iOS Status Bar */}
              <div
                className="w-full h-11 px-6 flex items-center justify-between text-xs z-30 select-none"
                style={{
                  color: config.statusBarStyle === 'dark-content' ? '#0f172a' : '#ffffff',
                }}
              >
                <span className="font-semibold text-[13px] tracking-tight">{currentTime}</span>

                {/* Dynamic Island */}
                <div className="w-28 h-6 bg-black rounded-full flex items-center justify-between px-2 shadow-sm transition-all duration-300 hover:w-32 cursor-pointer">
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-950"></div>
                  </div>
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-900"></div>
                </div>

                {/* Battery & Signals */}
                <div className="flex items-center gap-1.5 text-[11px] font-medium">
                  <span>5G</span>
                  <div className="w-5 h-2.5 border border-current rounded-[3px] p-[1px] flex items-center">
                    <div className="h-full bg-current rounded-[1px] w-[80%]"></div>
                  </div>
                </div>
              </div>

              {/* Progress Bar */}
              {config.showProgressBar && (
                <div className="w-full h-1 bg-transparent overflow-hidden z-20">
                  <div
                    className={`h-full transition-all duration-500 ${
                      isLoadingUrl ? 'w-2/3 animate-pulse' : 'w-full opacity-0'
                    }`}
                    style={{ backgroundColor: config.themeColor }}
                  ></div>
                </div>
              )}

              {/* Push Notification Banner */}
              {showNotification && (
                <div className="absolute top-12 inset-x-3 z-40 bg-slate-900/95 border border-slate-700/80 text-white rounded-2xl p-3 shadow-2xl backdrop-blur-xl animate-in slide-in-from-top-4 duration-300">
                  <div className="flex items-start gap-2.5">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 text-white shadow-md text-xs font-bold"
                      style={{ backgroundColor: config.iconBgColor || config.themeColor }}
                    >
                      {config.iconUrl ? (
                        <img src={config.iconUrl} alt="icon" className="w-8 h-8 rounded-xl object-cover" />
                      ) : (
                        <span>{config.name.charAt(0)}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-bold text-slate-100 truncate">{config.name}</span>
                        <span className="text-[10px] text-slate-400">Agora</span>
                      </div>
                      <p className="text-[11px] text-slate-300 font-medium mt-0.5">
                        🎉 Seu aplicativo está pronto para uso!
                      </p>
                      <p className="text-[10px] text-slate-400 line-clamp-1">
                        Toque para abrir novidades exclusivas e promoções direto no app.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Screen Content Container */}
              <div className="flex-1 relative overflow-hidden bg-slate-950 flex flex-col">
                {/* 1. Splash Screen Mode */}
                {isSplashPlaying ? (
                  <div
                    className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-300"
                    style={{ backgroundColor: config.splashBgColor || config.backgroundColor }}
                  >
                    <div
                      className="w-20 h-20 rounded-3xl flex items-center justify-center shadow-2xl mb-4 border border-white/10"
                      style={{ backgroundColor: config.iconBgColor || config.themeColor }}
                    >
                      {config.iconUrl ? (
                        <img src={config.iconUrl} alt="logo" className="w-20 h-20 rounded-3xl object-cover" />
                      ) : (
                        <Smartphone className="w-10 h-10 text-white" />
                      )}
                    </div>
                    <h2 className="text-xl font-bold text-white tracking-tight">{config.name}</h2>
                    <p className="text-xs text-slate-400 mt-1">{config.splashText || 'Carregando...'}</p>
                    {config.splashShowSpinner && (
                      <div className="mt-6">
                        <div
                          className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin"
                          style={{ borderTopColor: config.themeColor }}
                        ></div>
                      </div>
                    )}
                  </div>
                ) : isOffline ? (
                  /* 2. Offline Fallback Screen */
                  <div
                    className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center"
                    style={{ backgroundColor: config.backgroundColor }}
                  >
                    <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mb-4 text-rose-400">
                      <WifiOff className="w-8 h-8" />
                    </div>
                    <h3 className="text-lg font-bold text-white mb-2">{config.offlineTitle}</h3>
                    <p className="text-xs text-slate-400 max-w-[240px] mb-6 leading-relaxed">
                      {config.offlineMessage}
                    </p>
                    <button
                      onClick={() => setIsOffline(false)}
                      className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white shadow-lg transition-transform active:scale-95"
                      style={{ backgroundColor: config.themeColor }}
                    >
                      {config.offlineButtonText}
                    </button>
                  </div>
                ) : (
                  /* 3. Live WebView Screen */
                  <div className="w-full h-full relative">
                    <iframe
                      key={iframeKey}
                      src={previewSrc}
                      title="App Live Preview"
                      className="w-full h-full border-0 bg-white"
                      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    />
                  </div>
                )}
              </div>

              {/* Bottom Navigation Bar (if enabled) */}
              {config.bottomNavEnabled && !isSplashPlaying && !isOffline && (
                <div
                  className="w-full py-2 px-3 border-t border-slate-800/80 flex items-center justify-around z-20"
                  style={{ backgroundColor: config.backgroundColor }}
                >
                  {config.bottomNavTabs.map((tab) => {
                    const IconComponent = ICON_MAP[tab.icon] || Home;
                    const isActive = activeTabId === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTabId(tab.id)}
                        className="flex flex-col items-center justify-center gap-0.5 flex-1 transition-all"
                      >
                        <IconComponent
                          className="w-5 h-5 transition-colors"
                          style={{
                            color: isActive ? config.themeColor : '#64748b',
                          }}
                        />
                        <span
                          className="text-[10px] font-medium transition-colors"
                          style={{
                            color: isActive ? config.themeColor : '#64748b',
                          }}
                        >
                          {tab.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* iOS Home Indicator Bar */}
              <div className="w-full py-2 flex justify-center bg-transparent z-20 select-none">
                <div className="w-32 h-1 bg-white/40 rounded-full"></div>
              </div>
            </div>
          </div>
        ) : (
          /* ================= Android Pixel 9 Frame ================= */
          <div className="w-[340px] sm:w-[370px] h-[720px] rounded-[44px] bg-gradient-to-b from-zinc-700 via-zinc-800 to-zinc-900 p-[9px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8),0_0_0_1px_rgba(255,255,255,0.1)] relative border border-zinc-600/40">
            {/* Power & Volume Rocker */}
            <div className="absolute -right-[13px] top-[140px] w-[4px] h-[40px] bg-zinc-600 rounded-r-md"></div>
            <div className="absolute -right-[13px] top-[195px] w-[4px] h-[68px] bg-zinc-600 rounded-r-md"></div>

            {/* Inner Screen */}
            <div
              className="w-full h-full rounded-[36px] overflow-hidden relative flex flex-col shadow-inner"
              style={{ backgroundColor: config.backgroundColor || '#090d16' }}
            >
              {/* Android Status Bar */}
              <div
                className="w-full h-8 px-5 flex items-center justify-between text-[11px] font-medium z-30 select-none"
                style={{
                  color: config.statusBarStyle === 'dark-content' ? '#0f172a' : '#ffffff',
                }}
              >
                <span>{currentTime}</span>

                {/* Central Punch-Hole Camera */}
                <div className="w-3.5 h-3.5 rounded-full bg-black border border-zinc-800 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-zinc-900"></div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[10px]">LTE</span>
                  <div className="w-3.5 h-3 border border-current rounded-sm p-[1px]">
                    <div className="h-full bg-current w-[75%]"></div>
                  </div>
                </div>
              </div>

              {/* Progress Bar */}
              {config.showProgressBar && (
                <div className="w-full h-0.5 bg-transparent overflow-hidden z-20">
                  <div
                    className={`h-full transition-all duration-500 ${
                      isLoadingUrl ? 'w-2/3 animate-pulse' : 'w-full opacity-0'
                    }`}
                    style={{ backgroundColor: config.themeColor }}
                  ></div>
                </div>
              )}

              {/* Notification simulation */}
              {showNotification && (
                <div className="absolute top-10 inset-x-3 z-40 bg-zinc-900/95 border border-zinc-700 text-white rounded-xl p-3 shadow-2xl backdrop-blur-xl animate-in slide-in-from-top-4 duration-300">
                  <div className="flex items-start gap-2.5">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-white shadow-md text-xs font-bold"
                      style={{ backgroundColor: config.iconBgColor || config.themeColor }}
                    >
                      {config.iconUrl ? (
                        <img src={config.iconUrl} alt="icon" className="w-7 h-7 rounded-lg object-cover" />
                      ) : (
                        <span>{config.name.charAt(0)}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-zinc-100 truncate">{config.name}</span>
                        <span className="text-[9px] text-zinc-400">Agora</span>
                      </div>
                      <p className="text-[11px] text-zinc-300 font-semibold mt-0.5">
                        Novo APK instalado com sucesso!
                      </p>
                      <p className="text-[10px] text-zinc-400 line-clamp-1">
                        Toque para navegar com performance nativa no seu celular.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Screen Content */}
              <div className="flex-1 relative overflow-hidden bg-zinc-950 flex flex-col">
                {isSplashPlaying ? (
                  <div
                    className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-300"
                    style={{ backgroundColor: config.splashBgColor || config.backgroundColor }}
                  >
                    <div
                      className="w-18 h-18 rounded-2xl flex items-center justify-center shadow-2xl mb-4 border border-white/10"
                      style={{ backgroundColor: config.iconBgColor || config.themeColor }}
                    >
                      {config.iconUrl ? (
                        <img src={config.iconUrl} alt="logo" className="w-18 h-18 rounded-2xl object-cover" />
                      ) : (
                        <Smartphone className="w-9 h-9 text-white" />
                      )}
                    </div>
                    <h2 className="text-lg font-bold text-white">{config.name}</h2>
                    <p className="text-xs text-zinc-400 mt-1">{config.splashText || 'Carregando...'}</p>
                    {config.splashShowSpinner && (
                      <div className="mt-5">
                        <div
                          className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin"
                          style={{ borderTopColor: config.themeColor }}
                        ></div>
                      </div>
                    )}
                  </div>
                ) : isOffline ? (
                  <div
                    className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center"
                    style={{ backgroundColor: config.backgroundColor }}
                  >
                    <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mb-4 text-rose-400">
                      <WifiOff className="w-7 h-7" />
                    </div>
                    <h3 className="text-base font-bold text-white mb-2">{config.offlineTitle}</h3>
                    <p className="text-xs text-zinc-400 max-w-[240px] mb-6 leading-relaxed">
                      {config.offlineMessage}
                    </p>
                    <button
                      onClick={() => setIsOffline(false)}
                      className="px-4 py-2 rounded-lg text-xs font-semibold text-white shadow-lg transition-transform active:scale-95"
                      style={{ backgroundColor: config.themeColor }}
                    >
                      {config.offlineButtonText}
                    </button>
                  </div>
                ) : (
                  <div className="w-full h-full relative">
                    <iframe
                      key={iframeKey}
                      src={previewSrc}
                      title="App Live Preview"
                      className="w-full h-full border-0 bg-white"
                      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    />
                  </div>
                )}
              </div>

              {/* Bottom Navigation */}
              {config.bottomNavEnabled && !isSplashPlaying && !isOffline && (
                <div
                  className="w-full py-2 px-3 border-t border-zinc-800 flex items-center justify-around z-20"
                  style={{ backgroundColor: config.backgroundColor }}
                >
                  {config.bottomNavTabs.map((tab) => {
                    const IconComponent = ICON_MAP[tab.icon] || Home;
                    const isActive = activeTabId === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTabId(tab.id)}
                        className="flex flex-col items-center justify-center gap-0.5 flex-1 transition-all"
                      >
                        <IconComponent
                          className="w-5 h-5 transition-colors"
                          style={{
                            color: isActive ? config.themeColor : '#71717a',
                          }}
                        />
                        <span
                          className="text-[10px] font-medium transition-colors"
                          style={{
                            color: isActive ? config.themeColor : '#71717a',
                          }}
                        >
                          {tab.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Android Navigation Bar Pill */}
              <div className="w-full py-1.5 flex justify-center bg-transparent z-20 select-none">
                <div className="w-20 h-1 bg-white/30 rounded-full"></div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Frame details note */}
      <div className="mt-4 text-center">
        <p className="text-[12px] text-slate-400 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>
            {config.sourceType === 'pwa-bundle'
              ? 'Prévia do pacote PWA embarcado (rodará 100% offline no APK/AAB)'
              : config.sourceType === 'pwa-url'
              ? 'Prévia PWA nativa em tempo real com suporte a Manifesto & WebView'
              : 'Prévia nativa em tempo real com WebView acelerada por hardware'}
          </span>
        </p>
      </div>
    </div>
  );
};
