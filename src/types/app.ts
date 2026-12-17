export interface BottomNavTab {
  id: string;
  label: string;
  icon: string;
  url: string;
}

export interface AppConfig {
  // Core Identity
  url: string;
  name: string;
  shortName: string;
  packageId: string; // com.company.app
  bundleId: string;  // com.company.app
  version: string;
  buildNumber: number;
  category: string;
  description: string;

  // Visuals & Branding
  themeColor: string;
  backgroundColor: string;
  statusBarStyle: 'dark-content' | 'light-content' | 'translucent';
  iconUrl: string;
  iconBgColor: string;
  iconSymbol: string;
  iconType: 'preset' | 'custom' | 'url';

  // Splash Screen
  splashEnabled: boolean;
  splashDuration: number; // in seconds
  splashBgColor: string;
  splashShowSpinner: boolean;
  splashText: string;

  // Native Features
  pullToRefresh: boolean;
  showProgressBar: boolean;
  enableSwipeNavigation: boolean;
  enableZoom: boolean;
  keepScreenOn: boolean;
  customUserAgent: boolean;
  userAgentSuffix: string;

  // Bottom Navigation Bar
  bottomNavEnabled: boolean;
  bottomNavTabs: BottomNavTab[];

  // Hardware Permissions
  permissions: {
    camera: boolean;
    location: boolean;
    microphone: boolean;
    notifications: boolean;
    storage: boolean;
    biometrics: boolean;
  };

  // Offline Handling
  offlineScreenEnabled: boolean;
  offlineTitle: string;
  offlineMessage: string;
  offlineButtonText: string;

  // Push Notifications
  pushEnabled: boolean;
  oneSignalAppId: string;

  // Store & ASO
  storeSubtitle: string;
  storeKeywords: string[];
  privacyPolicy: string;

  // PWA Source Support
  sourceType?: 'website' | 'pwa-url' | 'pwa-bundle';
  pwaMeta?: {
    hasManifest: boolean;
    hasServiceWorker: boolean;
    display?: string;
    startUrl?: string;
    shortcutsCount?: number;
  };
  pwaBundleId?: string;
  pwaFiles?: Array<{ path: string; base64: string }>;
}

export const DEFAULT_CONFIG: AppConfig = {
  url: 'https://exemplo.com.br',
  name: 'Meu App',
  shortName: 'Meu App',
  packageId: 'com.empresa.meuapp',
  bundleId: 'com.empresa.meuapp',
  version: '1.0.0',
  buildNumber: 1,
  category: 'Shopping',
  description: 'O aplicativo oficial para acesso rápido, seguro e com notificações exclusivas no seu smartphone.',

  themeColor: '#4f46e5',
  backgroundColor: '#0f172a',
  statusBarStyle: 'light-content',
  iconUrl: '',
  iconBgColor: '#4f46e5',
  iconSymbol: 'Smartphone',
  iconType: 'preset',

  splashEnabled: true,
  splashDuration: 2,
  splashBgColor: '#0f172a',
  splashShowSpinner: true,
  splashText: 'Carregando...',

  pullToRefresh: true,
  showProgressBar: true,
  enableSwipeNavigation: true,
  enableZoom: false,
  keepScreenOn: false,
  customUserAgent: true,
  userAgentSuffix: 'Web2AppNative/1.0',

  bottomNavEnabled: false,
  bottomNavTabs: [
    { id: '1', label: 'Início', icon: 'Home', url: '/' },
    { id: '2', label: 'Explorar', icon: 'Compass', url: '/explorar' },
    { id: '3', label: 'Favoritos', icon: 'Heart', url: '/favoritos' },
    { id: '4', label: 'Perfil', icon: 'User', url: '/perfil' },
  ],

  permissions: {
    camera: true,
    location: true,
    microphone: false,
    notifications: true,
    storage: true,
    biometrics: false,
  },

  offlineScreenEnabled: true,
  offlineTitle: 'Sem conexão com a internet',
  offlineMessage: 'Verifique sua conexão Wi-Fi ou dados móveis para continuar navegando.',
  offlineButtonText: 'Tentar Novamente',

  pushEnabled: false,
  oneSignalAppId: '',

  storeSubtitle: 'Acesse rápido no seu bolso',
  storeKeywords: ['aplicativo', 'oficial', 'mobile', 'android', 'ios'],
  privacyPolicy: 'Este aplicativo utiliza visualização web segura para fornecer o serviço aos usuários cadastrados sem coleta indevida de dados privados.',
};
