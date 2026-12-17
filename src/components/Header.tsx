import React, { useState } from 'react';
import {
  Smartphone,
  Apple,
  Sparkles,
  HelpCircle,
  X,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Zap,
} from 'lucide-react';

export const Header: React.FC = () => {
  const [showGuideModal, setShowGuideModal] = useState(false);

  return (
    <>
      <header className="border-b border-slate-800/80 bg-slate-950/70 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
              <div className="flex items-center -space-x-1">
                <Smartphone className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold text-white tracking-tight">
                  Web2App <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">Native Studio</span>
                </h1>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  Android &amp; Apple iOS
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Converta endereços web em aplicativos nativos de forma automática e intuitiva
              </p>
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2.5">
            <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400 bg-slate-900/60 px-3 py-1.5 rounded-xl border border-slate-800">
              <span className="flex items-center gap-1 text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" /> SDK 34
              </span>
              <span className="text-slate-600">•</span>
              <span className="flex items-center gap-1 text-blue-400">
                <Apple className="w-3.5 h-3.5" /> iOS 15+
              </span>
              <span className="text-slate-600">•</span>
              <span className="flex items-center gap-1 text-purple-400">
                <Zap className="w-3.5 h-3.5" /> WKWebView
              </span>
            </div>

            <button
              onClick={() => setShowGuideModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 transition"
            >
              <HelpCircle className="w-4 h-4 text-blue-400" />
              <span className="hidden sm:inline">Como Funciona</span>
            </button>
          </div>
        </div>
      </header>

      {/* Guide Modal */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowGuideModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-2 rounded-xl bg-slate-800 hover:bg-slate-700 transition"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Guia de Conversão: Web para App Nativo</h3>
                <p className="text-xs text-slate-400">Como funciona o processo de geração para Android e Apple</p>
              </div>
            </div>

            <div className="space-y-4 text-xs text-slate-300 leading-relaxed mt-6">
              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-600/30 text-blue-400 flex items-center justify-center font-bold flex-shrink-0">
                  1
                </div>
                <div>
                  <h4 className="font-semibold text-white mb-1">Insira a URL do seu site</h4>
                  <p className="text-slate-400">
                    Nossa ferramenta analisa automaticamente o título, cores da marca, ícone (favicon/apple-touch-icon) e metatags para configurar o app em segundos.
                  </p>
                </div>
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-emerald-600/30 text-emerald-400 flex items-center justify-center font-bold flex-shrink-0">
                  2
                </div>
                <div>
                  <h4 className="font-semibold text-white mb-1">Personalize os Recursos Nativos</h4>
                  <p className="text-slate-400">
                    Defina Splash Screen, cores da barra de status, ative puxar para atualizar (pull-to-refresh), barra de navegação inferior (tabs), modo offline e permissões de câmera ou GPS.
                  </p>
                </div>
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-purple-600/30 text-purple-400 flex items-center justify-center font-bold flex-shrink-0">
                  3
                </div>
                <div>
                  <h4 className="font-semibold text-white mb-1">Gere para Android (.APK / .AAB)</h4>
                  <p className="text-slate-400">
                    Baixe o projeto completo em Kotlin para o Android Studio ou o pacote compilado para instalar em qualquer smartphone ou enviar à Google Play Store.
                  </p>
                </div>
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-indigo-600/30 text-indigo-400 flex items-center justify-center font-bold flex-shrink-0">
                  4
                </div>
                <div>
                  <h4 className="font-semibold text-white mb-1">Gere para Apple iOS (.mobileconfig &amp; Xcode Swift)</h4>
                  <p className="text-slate-400">
                    Use o arquivo <b>.mobileconfig</b> para instalar <b>imediatamente em qualquer iPhone</b> via Safari sem precisar de computador Mac, ou baixe o código Swift para a Apple App Store.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setShowGuideModal(false)}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-lg transition"
              >
                Entendi, vamos começar!
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
