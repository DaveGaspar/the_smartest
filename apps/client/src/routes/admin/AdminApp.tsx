import type { Lang } from '@smartest/shared';
import { LogOut, Menu } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { type ComponentType, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Navigate, Route, Routes } from 'react-router';
import { toast } from 'sonner';
import { ConnectionDot } from '@/components/game/ConnectionDot';
import { LanguageToggle } from '@/components/game/LanguageToggle';
import { Button } from '@/components/ui/button';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { setLanguage, storedLanguage, storeLanguage, tMessage } from '@/i18n';
import { api, getAdminToken, onUnauthorized, setAdminToken } from '@/lib/api';
import { connectSocket } from '@/lib/socket';
import { cn } from '@/lib/utils';
import { useConnection } from '@/store/connection';
import { setActiveSocket, useAdminStore } from '@/store/surface';
import { Login } from './Login';
import { LivePage } from './live/LivePage';
import { PlayersPage } from './PlayersPage';
import { ImportExportPage } from './ImportExportPage';
import { SettingsPage } from './SettingsPage';
import { DecipherWordsPage } from './content/DecipherWordsPage';
import { QuestionsPage } from './content/QuestionsPage';
import { TopicsPage } from './content/TopicsPage';
import { HistoryPage } from './HistoryPage';
import { NewGameWizard } from './wizard/NewGameWizard';

interface Section {
  path: string;
  labelKey: string;
  element: ComponentType;
}

const SECTIONS: Section[] = [
  { path: '', labelKey: 'admin.nav.live', element: LivePage },
  { path: 'new', labelKey: 'admin.nav.newGame', element: NewGameWizard },
  { path: 'players', labelKey: 'admin.nav.players', element: PlayersPage },
  { path: 'questions', labelKey: 'admin.nav.questions', element: QuestionsPage },
  { path: 'topics', labelKey: 'admin.nav.topics', element: TopicsPage },
  { path: 'decipher', labelKey: 'admin.nav.decipher', element: DecipherWordsPage },
  { path: 'import', labelKey: 'admin.nav.importExport', element: ImportExportPage },
  { path: 'settings', labelKey: 'admin.nav.settings', element: SettingsPage },
  { path: 'history', labelKey: 'admin.nav.history', element: HistoryPage },
];

function useAdminSocket(token: string | null, onUnauthorized: () => void) {
  const setState = useAdminStore((s) => s.setState);
  const setStatus = useConnection((s) => s.setStatus);
  useEffect(() => {
    if (!token) return;
    const socket = connectSocket(() => ({ role: 'admin', token }));
    setActiveSocket(socket);
    socket.on('connect', () => setStatus('connected'));
    socket.on('disconnect', () => setStatus('disconnected'));
    socket.on('connect_error', (err) => {
      setStatus('disconnected');
      if (err.message === 'unauthorized') onUnauthorized();
    });
    socket.on('state:admin', (s) => setState(s));
    socket.on('notice', (n) => toast(tMessage(n)));
    return () => {
      socket.disconnect();
      setActiveSocket(null);
    };
  }, [token, setState, setStatus, onUnauthorized]);
}

export default function AdminApp() {
  const { t } = useTranslation();
  const [token, setToken] = useState<string | null>(() => getAdminToken());
  const [lang, setLang] = useState<Lang>(() => storedLanguage('admin'));
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setLanguage(lang);
    storeLanguage('admin', lang);
  }, [lang]);

  const logout = useCallback(() => {
    setAdminToken(null);
    setToken(null);
  }, []);

  useEffect(() => onUnauthorized(logout), [logout]);

  // Validate a stored token once.
  useEffect(() => {
    if (token) api('/api/admin/check').catch(() => undefined);
  }, [token]);

  useAdminSocket(token, logout);

  if (!token) {
    return (
      <Shell>
        <Login
          onLogin={(tk) => {
            setAdminToken(tk);
            setToken(tk);
          }}
        />
      </Shell>
    );
  }

  return (
    <Shell>
      <TooltipProvider>
        <div className="flex min-h-dvh">
          <aside
            className={cn(
              'fixed inset-y-0 left-0 z-40 w-60 border-r bg-card/95 p-3 backdrop-blur transition-transform lg:static lg:translate-x-0',
              menuOpen ? 'translate-x-0' : '-translate-x-full',
            )}
          >
            <div className="mb-4 px-3 pt-2 text-lg font-black uppercase" style={{ fontStretch: '80%' }}>
              {t('common.appTitle')}
            </div>
            <nav className="flex flex-col gap-1">
              {SECTIONS.map((s) => (
                <NavLink
                  key={s.path}
                  to={`/admin/${s.path}`}
                  end
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors',
                      isActive ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                    )
                  }
                >
                  {t(s.labelKey)}
                </NavLink>
              ))}
            </nav>
          </aside>
          {menuOpen && <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setMenuOpen(false)} />}
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur">
              <Button variant="ghost" size="icon" className="size-11 lg:hidden" onClick={() => setMenuOpen(true)} aria-label={t('admin.menu')}>
                <Menu />
              </Button>
              <ConnectionDot />
              <div className="flex-1" />
              <LanguageToggle value={lang} onChange={setLang} />
              <Button variant="ghost" size="sm" className="min-h-11" onClick={logout}>
                <LogOut />
                <span className="hidden sm:inline">{t('admin.logout')}</span>
              </Button>
            </header>
            <main className="min-w-0 flex-1 p-4 md:p-6">
              <Routes>
                {SECTIONS.map((s) => (
                  <Route key={s.path} path={s.path} element={<s.element />} />
                ))}
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </Routes>
            </main>
          </div>
        </div>
      </TooltipProvider>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="reduce-motion-scope dark min-h-dvh bg-background text-foreground">
        {children}
        <Toaster position="top-center" richColors />
      </div>
    </MotionConfig>
  );
}
