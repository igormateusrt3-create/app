import React, { useState } from 'react';
import {
  Smartphone,
  Sparkles,
  Layers,
  Wand2,
  Upload,
  Palette,
  Shield,
  WifiOff,
  Navigation,
  Check,
  Plus,
  Trash2,
  Info,
  Copy,
  ExternalLink,
  ShoppingBag,
  Newspaper,
  Briefcase,
  UtensilsCrossed,
  GraduationCap,
  HeartPulse,
  Code2,
  Music2,
  Tv,
} from 'lucide-react';
import { AppConfig, BottomNavTab } from '../types/app';

interface TabsConfigProps {
  config: AppConfig;
  onChange: (updated: Partial<AppConfig>) => void;
  onOptimizeWithAi: () => void;
  isAiOptimizing: boolean;
  onTriggerSplashTest: () => void;
}

const PRESET_ICONS = [
  { name: 'Smartphone', icon: Smartphone, label: 'App Padrão' },
  { name: 'ShoppingBag', icon: ShoppingBag, label: 'E-commerce' },
  { name: 'Newspaper', icon: Newspaper, label: 'Notícias' },
  { name: 'Briefcase', icon: Briefcase, label: 'Negócios' },
  { name: 'UtensilsCrossed', icon: UtensilsCrossed, label: 'Restaurante' },
  { name: 'GraduationCap', icon: GraduationCap, label: 'Educação' },
  { name: 'HeartPulse', icon: HeartPulse, label: 'Saúde' },
  { name: 'Code2', icon: Code2, label: 'Tecnologia' },
  { name: 'Music2', icon: Music2, label: 'Música' },
  { name: 'Tv', icon: Tv, label: 'Mídia' },
];

const PRESET_COLORS = [
  '#4f46e5', // Indigo
  '#2563eb', // Blue
  '#0284c7', // Sky
  '#059669', // Emerald
  '#10b981', // Teal
  '#d97706', // Amber
  '#dc2626', // Red
  '#e11d48', // Rose
  '#7c3aed', // Purple
  '#0f172a', // Slate Dark
];

export const TabsConfig: React.FC<TabsConfigProps> = ({
  config,
  onChange,
  onOptimizeWithAi,
  isAiOptimizing,
  onTriggerSplashTest,
}) => {
  const [activeTab, setActiveTab] = useState<'identity' | 'splash' | 'features' | 'ai'>('identity');
  const [copiedPrivacy, setCopiedPrivacy] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        onChange({
          iconUrl: event.target?.result as string,
          iconType: 'custom',
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddBottomTab = () => {
    if (config.bottomNavTabs.length >= 5) return;
    const newTab: BottomNavTab = {
      id: Date.now().toString(),
      label: 'Nova Aba',
      icon: 'Compass',
      url: '/nova-pagina',
    };
    onChange({
      bottomNavTabs: [...config.bottomNavTabs, newTab],
    });
  };

  const handleRemoveBottomTab = (id: string) => {
    onChange({
      bottomNavTabs: config.bottomNavTabs.filter((t) => t.id !== id),
    });
  };

  const handleUpdateBottomTab = (id: string, field: keyof BottomNavTab, value: string) => {
    onChange({
      bottomNavTabs: config.bottomNavTabs.map((t) => (t.id === id ? { ...t, [field]: value } : t)),
    });
  };

  const copyPrivacyText = () => {
    navigator.clipboard.writeText(config.privacyPolicy);
    setCopiedPrivacy(true);
    setTimeout(() => setCopiedPrivacy(false), 2000);
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-4 sm:p-6 backdrop-blur-xl shadow-xl flex flex-col h-full">
      {/* Tab Navigation Navigation */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 bg-slate-950/80 rounded-2xl border border-slate-800/80 mb-6">
        <button
          onClick={() => setActiveTab('identity')}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'identity'
              ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>Identidade</span>
        </button>

        <button
          onClick={() => setActiveTab('splash')}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'splash'
              ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Splash Screen</span>
        </button>

        <button
          onClick={() => setActiveTab('features')}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'features'
              ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Recursos &amp; Abas</span>
        </button>

        <button
          onClick={() => setActiveTab('ai')}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'ai'
              ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-md'
              : 'text-purple-400 hover:text-purple-300 hover:bg-purple-950/20'
          }`}
        >
          <Wand2 className="w-4 h-4 text-pink-400" />
          <span>ASO &amp; IA</span>
        </button>
      </div>

      {/* Tab 1: Identidade & Marca */}
      {activeTab === 'identity' && (
        <div className="space-y-6 animate-in fade-in duration-200 flex-1">
          {/* App Names & Package */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Nome do Aplicativo
              </label>
              <input
                type="text"
                value={config.name}
                onChange={(e) => onChange({ name: e.target.value })}
                placeholder="Ex: Minha Loja Oficial"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">Exibido na tela de carregamento e lojas.</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Nome Curto (Ícone)
              </label>
              <input
                type="text"
                value={config.shortName}
                maxLength={12}
                onChange={(e) => onChange({ shortName: e.target.value })}
                placeholder="Ex: Minha Loja"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">Máx 12 caracteres (tela inicial do celular).</p>
            </div>
          </div>

          {/* Package and Bundle IDs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center justify-between">
                <span>Package ID (Android)</span>
                <span className="text-[10px] text-slate-500">Google Play</span>
              </label>
              <input
                type="text"
                value={config.packageId}
                onChange={(e) => onChange({ packageId: e.target.value })}
                placeholder="com.empresa.app"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center justify-between">
                <span>Bundle ID (Apple iOS)</span>
                <span className="text-[10px] text-slate-500">App Store</span>
              </label>
              <input
                type="text"
                value={config.bundleId}
                onChange={(e) => onChange({ bundleId: e.target.value })}
                placeholder="com.empresa.app"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Version and Build */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Versão do App</label>
              <input
                type="text"
                value={config.version}
                onChange={(e) => onChange({ version: e.target.value })}
                placeholder="1.0.0"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Código de Build</label>
              <input
                type="number"
                value={config.buildNumber}
                onChange={(e) => onChange({ buildNumber: Number(e.target.value) || 1 })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Icon Customizer Section */}
          <div className="border-t border-slate-800/80 pt-5">
            <h4 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
              <Palette className="w-4 h-4 text-indigo-400" />
              <span>Ícone do Aplicativo</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
              {/* Icon Preview */}
              <div className="flex items-center gap-4 bg-slate-950/60 p-4 rounded-2xl border border-slate-800">
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg border border-white/10 overflow-hidden"
                    style={{ backgroundColor: config.iconBgColor }}
                  >
                    {config.iconUrl ? (
                      <img src={config.iconUrl} alt="icon" className="w-full h-full object-cover" />
                    ) : (
                      <Smartphone className="w-7 h-7 text-white" />
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400">iOS (Squircle)</span>
                </div>

                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className="w-14 h-14 rounded-full flex items-center justify-center shadow-lg border border-white/10 overflow-hidden"
                    style={{ backgroundColor: config.iconBgColor }}
                  >
                    {config.iconUrl ? (
                      <img src={config.iconUrl} alt="icon" className="w-full h-full object-cover" />
                    ) : (
                      <Smartphone className="w-7 h-7 text-white" />
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400">Android (Círculo)</span>
                </div>
              </div>

              {/* Upload custom icon or use presets */}
              <div className="md:col-span-2 space-y-3">
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl cursor-pointer transition border border-slate-700">
                    <Upload className="w-4 h-4" />
                    <span>Carregar Ícone Personalizado</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml,image/webp"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  {config.iconUrl && (
                    <button
                      onClick={() => onChange({ iconUrl: '' })}
                      className="text-xs text-rose-400 hover:underline"
                    >
                      Remover foto
                    </button>
                  )}
                </div>

                {/* Preset Icons Selection */}
                <div>
                  <span className="text-xs text-slate-400 block mb-2">Ou selecione um ícone de tema:</span>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_ICONS.map((preset) => {
                      const IconComp = preset.icon;
                      const isSelected = config.iconSymbol === preset.name && !config.iconUrl;
                      return (
                        <button
                          key={preset.name}
                          onClick={() =>
                            onChange({
                              iconSymbol: preset.name,
                              iconUrl: '',
                            })
                          }
                          className={`p-2 rounded-xl border flex items-center gap-1.5 text-xs transition ${
                            isSelected
                              ? 'border-indigo-500 bg-indigo-500/20 text-white'
                              : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                          }`}
                          title={preset.label}
                        >
                          <IconComp className="w-4 h-4" />
                          <span className="text-[11px] hidden sm:inline">{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Color Palette */}
                <div className="pt-2">
                  <span className="text-xs text-slate-400 block mb-2">Cor de fundo do ícone:</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {PRESET_COLORS.map((color) => (
                      <button
                        key={color}
                        onClick={() => onChange({ iconBgColor: color })}
                        className="w-7 h-7 rounded-lg border border-white/20 transition-transform hover:scale-110 relative"
                        style={{ backgroundColor: color }}
                      >
                        {config.iconBgColor === color && (
                          <Check className="w-4 h-4 text-white absolute inset-0 m-auto" />
                        )}
                      </button>
                    ))}
                    <input
                      type="color"
                      value={config.iconBgColor}
                      onChange={(e) => onChange({ iconBgColor: e.target.value })}
                      className="w-7 h-7 rounded-lg cursor-pointer bg-transparent border-0"
                      title="Escolher cor personalizada"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Theme Colors */}
          <div className="border-t border-slate-800/80 pt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Cor Primária (Theme Color)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.themeColor}
                  onChange={(e) => onChange({ themeColor: e.target.value })}
                  className="w-10 h-10 rounded-xl cursor-pointer bg-transparent border-0"
                />
                <input
                  type="text"
                  value={config.themeColor}
                  onChange={(e) => onChange({ themeColor: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Cor de Fundo da Tela</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.backgroundColor}
                  onChange={(e) => onChange({ backgroundColor: e.target.value })}
                  className="w-10 h-10 rounded-xl cursor-pointer bg-transparent border-0"
                />
                <input
                  type="text"
                  value={config.backgroundColor}
                  onChange={(e) => onChange({ backgroundColor: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Barra de Status (Topo)</label>
              <select
                value={config.statusBarStyle}
                onChange={(e) =>
                  onChange({
                    statusBarStyle: e.target.value as 'dark-content' | 'light-content',
                  })
                }
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="light-content">Ícones Claros (Fundo Escuro)</option>
                <option value="dark-content">Ícones Escuros (Fundo Claro)</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Splash Screen */}
      {activeTab === 'splash' && (
        <div className="space-y-6 animate-in fade-in duration-200 flex-1">
          <div className="flex items-center justify-between p-4 bg-slate-950/60 border border-slate-800 rounded-2xl">
            <div>
              <h4 className="text-sm font-semibold text-slate-100">Ativar Splash Screen Nativa</h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Exibe tela de apresentação profissional enquanto o site inicializa na WebView.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={config.splashEnabled}
                onChange={(e) => onChange({ splashEnabled: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Duração da Splash (Segundos)
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4].map((sec) => (
                  <button
                    key={sec}
                    onClick={() => onChange({ splashDuration: sec })}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition ${
                      config.splashDuration === sec
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Texto de Inicialização
              </label>
              <input
                type="text"
                value={config.splashText}
                onChange={(e) => onChange({ splashText: e.target.value })}
                placeholder="Ex: Carregando experiência..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Cor de Fundo da Splash
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.splashBgColor}
                  onChange={(e) => onChange({ splashBgColor: e.target.value })}
                  className="w-10 h-10 rounded-xl cursor-pointer bg-transparent border-0"
                />
                <input
                  type="text"
                  value={config.splashBgColor}
                  onChange={(e) => onChange({ splashBgColor: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-200"
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl mt-4 sm:mt-0">
              <span className="text-xs text-slate-300">Exibir animação circular (Spinner)</span>
              <input
                type="checkbox"
                checked={config.splashShowSpinner}
                onChange={(e) => onChange({ splashShowSpinner: e.target.checked })}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 bg-slate-900 border-slate-700"
              />
            </div>
          </div>

          <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-blue-400" />
              <div>
                <h5 className="text-xs font-semibold text-blue-200">Testar Splash ao Vivo</h5>
                <p className="text-[11px] text-blue-300/80">
                  Veja como seus usuários verão a abertura do aplicativo nativo no celular.
                </p>
              </div>
            </div>
            <button
              onClick={onTriggerSplashTest}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl shadow-md transition"
            >
              Simular Splash
            </button>
          </div>
        </div>
      )}

      {/* Tab 3: Recursos Nativos & Abas */}
      {activeTab === 'features' && (
        <div className="space-y-6 animate-in fade-in duration-200 flex-1">
          {/* WebView Controls */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Comportamento da WebView
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer hover:border-slate-700">
                <span className="text-xs font-medium text-slate-200">Puxar para atualizar (Pull-to-refresh)</span>
                <input
                  type="checkbox"
                  checked={config.pullToRefresh}
                  onChange={(e) => onChange({ pullToRefresh: e.target.checked })}
                  className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700"
                />
              </label>

              <label className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer hover:border-slate-700">
                <span className="text-xs font-medium text-slate-200">Barra de progresso no topo</span>
                <input
                  type="checkbox"
                  checked={config.showProgressBar}
                  onChange={(e) => onChange({ showProgressBar: e.target.checked })}
                  className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700"
                />
              </label>

              <label className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer hover:border-slate-700">
                <span className="text-xs font-medium text-slate-200">Deslizar para voltar (Swipe Back)</span>
                <input
                  type="checkbox"
                  checked={config.enableSwipeNavigation}
                  onChange={(e) => onChange({ enableSwipeNavigation: e.target.checked })}
                  className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700"
                />
              </label>

              <label className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer hover:border-slate-700">
                <span className="text-xs font-medium text-slate-200">Manter tela sempre acesa</span>
                <input
                  type="checkbox"
                  checked={config.keepScreenOn}
                  onChange={(e) => onChange({ keepScreenOn: e.target.checked })}
                  className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700"
                />
              </label>
            </div>
          </div>

          {/* Bottom Navigation Bar */}
          <div className="border-t border-slate-800/80 pt-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-blue-400" />
                  <span>Barra de Navegação Inferior (Bottom Tabs)</span>
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  Adiciona abas nativas fixas na parte inferior do aplicativo para atalhos rápidos.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.bottomNavEnabled}
                  onChange={(e) => onChange({ bottomNavEnabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>

            {config.bottomNavEnabled && (
              <div className="space-y-3 bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
                {config.bottomNavTabs.map((tab, idx) => (
                  <div key={tab.id} className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-500 w-4">{idx + 1}</span>
                    <input
                      type="text"
                      value={tab.label}
                      onChange={(e) => handleUpdateBottomTab(tab.id, 'label', e.target.value)}
                      placeholder="Nome da Aba"
                      className="w-28 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                    <select
                      value={tab.icon}
                      onChange={(e) => handleUpdateBottomTab(tab.id, 'icon', e.target.value)}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                    >
                      <option value="Home">Início (Home)</option>
                      <option value="Search">Buscar (Search)</option>
                      <option value="ShoppingBag">Carrinho (Bag)</option>
                      <option value="Heart">Favoritos (Heart)</option>
                      <option value="User">Perfil (User)</option>
                      <option value="HelpCircle">Ajuda (Support)</option>
                      <option value="Compass">Explorar (Compass)</option>
                    </select>
                    <input
                      type="text"
                      value={tab.url}
                      onChange={(e) => handleUpdateBottomTab(tab.id, 'url', e.target.value)}
                      placeholder="/caminho"
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-mono focus:outline-none"
                    />
                    {config.bottomNavTabs.length > 2 && (
                      <button
                        onClick={() => handleRemoveBottomTab(tab.id)}
                        className="p-1.5 text-slate-500 hover:text-rose-400 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}

                {config.bottomNavTabs.length < 5 && (
                  <button
                    onClick={handleAddBottomTab}
                    className="flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300 pt-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar Aba (Máx 5)</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Hardware Permissions */}
          <div className="border-t border-slate-800/80 pt-5">
            <h4 className="text-sm font-semibold text-slate-200 flex items-center gap-2 mb-3">
              <Shield className="w-4 h-4 text-emerald-400" />
              <span>Permissões de Hardware Solicitadas</span>
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {[
                { key: 'camera', label: 'Câmera (Fotos/Upload)' },
                { key: 'location', label: 'Localização GPS' },
                { key: 'notifications', label: 'Notificações Push' },
                { key: 'microphone', label: 'Microfone (Áudio)' },
                { key: 'storage', label: 'Galeria / Arquivos' },
                { key: 'biometrics', label: 'Biometria (Face ID)' },
              ].map((perm) => (
                <label
                  key={perm.key}
                  className="flex items-center gap-2 p-2.5 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer hover:border-slate-700 transition"
                >
                  <input
                    type="checkbox"
                    checked={config.permissions[perm.key as keyof typeof config.permissions]}
                    onChange={(e) =>
                      onChange({
                        permissions: {
                          ...config.permissions,
                          [perm.key]: e.target.checked,
                        },
                      })
                    }
                    className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700"
                  />
                  <span className="text-xs text-slate-300 font-medium">{perm.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Offline Page Configuration */}
          <div className="border-t border-slate-800/80 pt-5">
            <h4 className="text-sm font-semibold text-slate-200 flex items-center gap-2 mb-3">
              <WifiOff className="w-4 h-4 text-rose-400" />
              <span>Tela Offline Nativa</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Título Sem Internet</label>
                <input
                  type="text"
                  value={config.offlineTitle}
                  onChange={(e) => onChange({ offlineTitle: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Texto do Botão</label>
                <input
                  type="text"
                  value={config.offlineButtonText}
                  onChange={(e) => onChange({ offlineButtonText: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: ASO & Otimizador IA */}
      {activeTab === 'ai' && (
        <div className="space-y-6 animate-in fade-in duration-200 flex-1">
          {/* AI Banner Call to Action */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-purple-900/40 via-pink-900/30 to-indigo-900/40 border border-purple-500/30 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white shadow-lg flex-shrink-0">
                <Wand2 className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Otimização ASO com Gemini IA</h4>
                <p className="text-xs text-purple-200/80 mt-0.5">
                  Gere textos profissionais prontos para aprovação imediata na Google Play e Apple App Store.
                </p>
              </div>
            </div>

            <button
              onClick={onOptimizeWithAi}
              disabled={isAiOptimizing}
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-400 hover:to-pink-400 text-white font-bold text-xs shadow-lg shadow-purple-500/25 transition-all transform active:scale-95 flex items-center justify-center gap-2 flex-shrink-0 disabled:opacity-50"
            >
              {isAiOptimizing ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                  <span>Analisando com IA...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Otimizar Metadados com IA</span>
                </>
              )}
            </button>
          </div>

          {/* Generated fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Subtítulo App Store (Máx 30 caracteres)
              </label>
              <input
                type="text"
                value={config.storeSubtitle}
                maxLength={30}
                onChange={(e) => onChange({ storeSubtitle: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Categoria Recomendada</label>
              <input
                type="text"
                value={config.category}
                onChange={(e) => onChange({ category: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Descrição para as Lojas de Aplicativos (Google Play &amp; Apple)
            </label>
            <textarea
              rows={4}
              value={config.description}
              onChange={(e) => onChange({ description: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 leading-relaxed focus:outline-none focus:ring-2 focus:ring-purple-500"
            ></textarea>
          </div>

          {/* Keywords */}
          {config.storeKeywords && config.storeKeywords.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-2">
                Palavras-chave Estratégicas (ASO):
              </label>
              <div className="flex flex-wrap gap-1.5">
                {config.storeKeywords.map((kw, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-300 text-[11px] font-medium"
                  >
                    #{kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Privacy Policy Box */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-300">
                Modelo de Política de Privacidade (Exigido pelas lojas)
              </span>
              <button
                onClick={copyPrivacyText}
                className="flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300"
              >
                {copiedPrivacy ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar Texto</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 line-clamp-3 leading-relaxed">
              {config.privacyPolicy}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
