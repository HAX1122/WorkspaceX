import React from 'react';
import { AppProvider, useApp } from '@/context/AppContext';
import { AppShell } from '@/components/AppShell';
import { SplashOverlay } from '@/components/SplashOverlay';
import { AboutPage } from '@/pages/AboutPage';
import { AutomationPage } from '@/pages/AutomationPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { FocusModePage } from '@/pages/FocusModePage';
import { InsightsHealthPage } from '@/pages/InsightsHealthPage';
import { LayoutDesignerPage } from '@/pages/LayoutDesignerPage';
import { MiniModeView } from '@/pages/MiniModeView';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { QuickLauncherView } from '@/pages/QuickLauncherView';
import { SettingsPage } from '@/pages/SettingsPage';
import { SmartCapturePage } from '@/pages/SmartCapturePage';
import { TemplatesPage } from '@/pages/TemplatesPage';
import { VoiceControlPage } from '@/pages/VoiceControlPage';
import { WorkspaceEditorPage } from '@/pages/WorkspaceEditorPage';

function MainAppRouter() {
  const { route, settings, t } = useApp();

  if (!settings.general.onboardingCompleted) {
    return (
      <>
        <SplashOverlay reducedMotion={settings.appearance.reducedMotion} tagline={t.app.tagline} />
        <OnboardingPage />
      </>
    );
  }

  const renderPage = () => {
    switch (route) {
      case 'dashboard':
        return <DashboardPage />;
      case 'workspaces':
        return <DashboardPage showAllOnly />;
      case 'editor':
        return <WorkspaceEditorPage />;
      case 'voice':
        return <VoiceControlPage />;
      case 'capture':
        return <SmartCapturePage />;
      case 'layout':
        return <LayoutDesignerPage />;
      case 'focus':
        return <FocusModePage />;
      case 'automation':
        return <AutomationPage />;
      case 'templates':
        return <TemplatesPage />;
      case 'insights':
        return <InsightsHealthPage />;
      case 'settings':
        return <SettingsPage />;
      case 'about':
        return <AboutPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <>
      <SplashOverlay reducedMotion={settings.appearance.reducedMotion} tagline={t.app.tagline} />
      <AppShell>{renderPage()}</AppShell>
    </>
  );
}

export function App() {
  const params = new URLSearchParams(window.location.search);
  const windowParam = params.get('window');
  const windowMode: 'main' | 'quick' | 'mini' =
    windowParam === 'quick' ? 'quick' : windowParam === 'mini' ? 'mini' : 'main';

  return (
    <AppProvider windowMode={windowMode}>
      {windowMode === 'quick' ? (
        <QuickLauncherView />
      ) : windowMode === 'mini' ? (
        <MiniModeView />
      ) : (
        <MainAppRouter />
      )}
    </AppProvider>
  );
}

export default App;
