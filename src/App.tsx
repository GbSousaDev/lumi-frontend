import React, { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  Calendar as CalendarIcon,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Cloud,
  FolderKanban,
  LogOut,
  Monitor,
  Plus,
  Search,
  Settings,
  Smartphone,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';

interface Reminder {
  id?: number;
  title: string;
  description: string;
  reminderTime: string;
  completed: boolean;
  createdBy?: string;
}

interface Project {
  id: number;
  name: string;
  tasksCount: number;
  completedCount: number;
  progress: number;
  color: string;
}

interface AuthUser {
  id: string;
  email: string;
  name: string;
}

interface AuthResponse {
  token: string;
  user: AuthUser;
}

const VALID_TABS = ['inicio', 'calendario', 'tarefas', 'projetos', 'metas', 'estatisticas', 'configuracoes'] as const;
type TabId = (typeof VALID_TABS)[number];

function getTabFromHash(): TabId {
  const hash = window.location.hash.replace('#', '');
  return (VALID_TABS.includes(hash as TabId) ? hash : 'inicio') as TabId;
}

function normalizeApiUrl(value: string) {
  return value.trim().replace(/\/+$/, '');
}

function defaultApiUrl() {
  const envUrl = import.meta.env.VITE_API_URL as string | undefined;
  if (envUrl) return normalizeApiUrl(envUrl);
  if (typeof window !== 'undefined' && !window.location.hostname.includes('localhost')) {
    return 'https://lumi-backend-gd4y.onrender.com';
  }
  return 'http://localhost:8080';
}

function readStoredJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>(getTabFromHash());
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [apiUrl, setApiUrl] = useState(
    normalizeApiUrl(localStorage.getItem('lumi_api_url') || defaultApiUrl())
  );
  const [token, setToken] = useState<string | null>(localStorage.getItem('lumi_token'));
  const [user, setUser] = useState<AuthUser | null>(readStoredJson<AuthUser>('lumi_user'));

  const [isCloudConnected, setIsCloudConnected] = useState(false);
  const [isLoadingReminders, setIsLoadingReminders] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusKind, setStatusKind] = useState<'ok' | 'error' | 'info'>('info');
  const [notionStatus, setNotionStatus] = useState<{ configured: boolean; message: string } | null>(null);

  // Auth form
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Reminder form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [reminderDate, setReminderDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reminderTime, setReminderTime] = useState('09:00');
  const [category, setCategory] = useState('Estudos');

  const [projects] = useState<Project[]>([
    { id: 1, name: 'Estudos', tasksCount: 12, completedCount: 9, progress: 75, color: 'bg-[#792BFF]' },
    { id: 2, name: 'Treinos', tasksCount: 8, completedCount: 5, progress: 63, color: 'bg-emerald-500' },
    { id: 3, name: 'Trabalho', tasksCount: 10, completedCount: 2, progress: 20, color: 'bg-blue-500' },
    { id: 4, name: 'Vida Pessoal', tasksCount: 6, completedCount: 1, progress: 17, color: 'bg-amber-500' },
  ]);

  const api = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers || {});
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const res = await fetch(`${normalizeApiUrl(apiUrl)}${path}`, { ...init, headers });
    if (res.status === 401) {
      localStorage.removeItem('lumi_token');
      localStorage.removeItem('lumi_user');
      setToken(null);
      setUser(null);
      setReminders([]);
      throw new Error('Sessão expirada. Faça login novamente.');
    }
    return res;
  };

  useEffect(() => {
    const handleHashChange = () => setActiveTab(getTabFromHash());
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 900);
    return () => clearTimeout(timer);
  }, []);

  const changeTab = (tabId: TabId) => {
    setActiveTab(tabId);
    window.location.hash = tabId;
  };

  const setStatus = (kind: 'ok' | 'error' | 'info', message: string | null) => {
    setStatusKind(kind);
    setStatusMessage(message);
  };

  const saveSession = (nextToken: string, nextUser: AuthUser) => {
    localStorage.setItem('lumi_token', nextToken);
    localStorage.setItem('lumi_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  };

  const logout = () => {
    localStorage.removeItem('lumi_token');
    localStorage.removeItem('lumi_user');
    setToken(null);
    setUser(null);
    setReminders([]);
    setIsCloudConnected(false);
    setStatus('info', 'Você saiu da conta.');
  };

  const fetchNotionStatus = async () => {
    try {
      const response = await fetch(`${normalizeApiUrl(apiUrl)}/api/integrations/notion/status`);
      if (!response.ok) return;
      const data = await response.json();
      setNotionStatus({ configured: !!data.configured, message: String(data.message || '') });
    } catch {
      // optional
    }
  };

  const fetchReminders = async (silent = false) => {
    if (!token) {
      setReminders([]);
      setIsCloudConnected(false);
      setIsLoadingReminders(false);
      return;
    }
    if (!silent) setIsLoadingReminders(true);
    try {
      const response = await api('/api/reminders');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      setReminders(Array.isArray(data) ? data : []);
      setIsCloudConnected(true);
      if (!silent) setStatus('ok', 'Sincronizado com o servidor.');
      void fetchNotionStatus();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Erro ao conectar.';
      setIsCloudConnected(false);
      if (msg.includes('Sessão expirada')) {
        setAuthError(msg);
      } else if (!silent) {
        setStatus('error', 'Não foi possível conectar ao servidor. Verifique a URL da API e seu login.');
      }
    } finally {
      if (!silent) setIsLoadingReminders(false);
    }
  };

  useEffect(() => {
    void fetchNotionStatus();
  }, [apiUrl]);

  useEffect(() => {
    if (!token) return;
    void fetchReminders();
    const interval = setInterval(() => { void fetchReminders(true); }, 15000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiUrl, token]);

  useEffect(() => {
    const validateSession = async () => {
      if (!token) return;
      try {
        const res = await api('/api/auth/me');
        if (!res.ok) throw new Error('unauthorized');
        const me = (await res.json()) as AuthUser;
        setUser(me);
        localStorage.setItem('lumi_user', JSON.stringify(me));
      } catch {
        // api() already clears session on 401
      }
    };
    void validateSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsAuthLoading(true);
    try {
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload = authMode === 'register'
        ? { name: authName.trim(), email: authEmail.trim(), password: authPassword }
        : { email: authEmail.trim(), password: authPassword };
      const res = await fetch(`${normalizeApiUrl(apiUrl)}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = (data && (data.message || data.error)) || 'Falha na autenticação.';
        throw new Error(String(msg));
      }
      const auth = data as AuthResponse;
      saveSession(auth.token, auth.user);
      setAuthPassword('');
      setStatus('ok', authMode === 'register' ? 'Conta criada com sucesso.' : 'Login realizado com sucesso.');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Falha na autenticação.');
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const trimmedTitle = title.trim();
    if (!trimmedTitle) { setStatus('error', 'O título é obrigatório.'); return; }
    if (!reminderDate || !reminderTime) { setStatus('error', 'Data e horário são obrigatórios.'); return; }

    const newReminder = {
      title: trimmedTitle,
      description: description.trim(),
      reminderTime: `${reminderDate}T${reminderTime}:00`,
      completed: false,
    };

    setIsSaving(true);
    try {
      const response = await api('/api/reminders', { method: 'POST', body: JSON.stringify(newReminder) });
      if (!response.ok) {
        const msg = await response.text();
        throw new Error(msg || `HTTP ${response.status}`);
      }
      await response.json();
      setTitle('');
      setDescription('');
      setReminderDate(new Date().toISOString().slice(0, 10));
      setReminderTime('09:00');
      setIsModalOpen(false);
      setStatus('ok', 'Lembrete salvo no servidor.');
      await fetchReminders(true);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Falha ao salvar.';
      setStatus('error', msg.includes('Sessão expirada') ? msg : 'Falha ao salvar no servidor. Nada foi marcado como salvo.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id?: number) => {
    if (!id) return;
    const previous = reminders;
    setReminders((prev) => prev.filter((r) => r.id !== id));
    try {
      const response = await api(`/api/reminders/${id}`, { method: 'DELETE' });
      if (!response.ok && response.status !== 204) throw new Error(`HTTP ${response.status}`);
      setStatus('ok', 'Lembrete removido.');
    } catch (error) {
      setReminders(previous);
      const msg = error instanceof Error ? error.message : '';
      setStatus('error', msg.includes('Sessão expirada') ? msg : 'Não foi possível remover no servidor. A lista foi restaurada.');
    }
  };

  const toggleComplete = async (id?: number) => {
    if (!id) return;
    const current = reminders.find((r) => r.id === id);
    if (!current) return;
    const nextCompleted = !current.completed;
    setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, completed: nextCompleted } : r)));
    try {
      const response = await api(`/api/reminders/${id}/complete`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: nextCompleted }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const updated = await response.json();
      setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, ...updated } : r)));
    } catch (error) {
      setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, completed: !nextCompleted } : r)));
      const msg = error instanceof Error ? error.message : '';
      setStatus('error', msg.includes('Sessão expirada') ? msg : 'Não foi possível atualizar no servidor.');
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-[#080817] flex flex-col items-center justify-center z-50 select-none">
        <div className="relative flex items-center justify-center">
          <div className="absolute w-24 h-24 bg-[#792BFF]/20 rounded-full blur-2xl animate-pulse" />
          <div className="w-[45px] h-[45px] rounded-2xl bg-[#080817] border-2 border-[#792BFF] shadow-2xl shadow-[#792BFF]/50 flex items-center justify-center animate-bounce">
            <svg className="w-6 h-6 text-[#792BFF] drop-shadow-[0_0_8px_rgba(121,43,255,0.8)]" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
            </svg>
          </div>
        </div>
        <h1 className="text-white font-semibold text-base tracking-widest mt-6 opacity-90 animate-pulse">LUMI</h1>
        <p className="text-xs text-purple-400 font-medium mt-1">Carregando...</p>
      </div>
    );
  }

  if (!token || !user) {
    return (
      <div className="min-h-screen bg-[#080817] text-gray-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#0b0b1a] border border-white/[0.08] rounded-2xl p-6 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-2xl bg-[#080817] border-2 border-[#792BFF] shadow-lg shadow-[#792BFF]/30 flex items-center justify-center">
              <svg className="w-5 h-5 text-[#792BFF]" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
              </svg>
            </div>
            <div>
              <h1 className="text-white font-semibold text-lg">Lumi</h1>
              <p className="text-xs text-gray-400">Entre para sincronizar seus lembretes</p>
            </div>
          </div>

          <div className="flex gap-2 mb-4 bg-[#0e0e22] p-1 rounded-xl border border-white/[0.06]">
            <button onClick={() => setAuthMode('login')} className={`flex-1 py-2 rounded-lg text-xs font-medium ${authMode === 'login' ? 'bg-[#792BFF] text-white' : 'text-gray-400'}`}>Entrar</button>
            <button onClick={() => setAuthMode('register')} className={`flex-1 py-2 rounded-lg text-xs font-medium ${authMode === 'register' ? 'bg-[#792BFF] text-white' : 'text-gray-400'}`}>Criar conta</button>
          </div>

          <form onSubmit={handleAuth} className="space-y-3">
            {authMode === 'register' && (
              <div>
                <label className="text-[11px] text-gray-400 block mb-1">Nome</label>
                <input value={authName} onChange={(e) => setAuthName(e.target.value)} className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-[#792BFF]" placeholder="Seu nome" />
              </div>
            )}
            <div>
              <label className="text-[11px] text-gray-400 block mb-1">Email</label>
              <input type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} required className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-[#792BFF]" placeholder="voce@exemplo.com" />
            </div>
            <div>
              <label className="text-[11px] text-gray-400 block mb-1">Senha</label>
              <input type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} required minLength={6} className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-[#792BFF]" placeholder="Mínimo 6 caracteres" />
            </div>
            {authError && <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{authError}</div>}
            <button type="submit" disabled={isAuthLoading} className="w-full py-2.5 rounded-xl bg-[#792BFF] hover:bg-[#6822df] text-white text-sm font-medium disabled:opacity-60">
              {isAuthLoading ? 'Aguarde...' : authMode === 'register' ? 'Criar conta' : 'Entrar'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-white/[0.06]">
            <label className="text-[11px] text-gray-400 block mb-1">URL da API (avançado)</label>
            <input
              value={apiUrl}
              onChange={(e) => { const v = e.target.value; setApiUrl(v); localStorage.setItem('lumi_api_url', normalizeApiUrl(v)); }}
              className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2 text-xs text-gray-300 focus:outline-none focus:border-[#792BFF]"
              placeholder="https://lumi-backend-gd4y.onrender.com"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#080817] text-gray-100 font-sans overflow-hidden select-none antialiased">
      <aside className="w-64 border-r border-white/[0.06] bg-[#0b0b1a] flex flex-col justify-between p-5 z-20">
        <div>
          <div className="flex items-center gap-3.5 px-2 py-3 mb-8">
            <div className="w-[45px] h-[45px] rounded-2xl bg-[#080817] border-2 border-[#792BFF] shadow-lg shadow-[#792BFF]/30 flex items-center justify-center">
              <svg className="w-6 h-6 text-[#792BFF] drop-shadow-[0_0_8px_rgba(121,43,255,0.8)]" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
              </svg>
            </div>
            <div>
              <h1 className="font-semibold text-base tracking-tight text-white">Lumi</h1>
              <p className="text-[10px] text-gray-400 font-medium">Sincronizado por conta</p>
            </div>
          </div>

          <nav className="space-y-1">
            {[
              { id: 'inicio', label: 'Início', icon: Sparkles },
              { id: 'calendario', label: 'Calendário', icon: CalendarIcon },
              { id: 'tarefas', label: 'Tarefas', icon: CheckSquare },
              { id: 'projetos', label: 'Projetos', icon: FolderKanban },
              { id: 'metas', label: 'Metas', icon: Target },
              { id: 'estatisticas', label: 'Estatísticas', icon: BarChart3 },
              { id: 'configuracoes', label: 'Configurações', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button key={item.id} onClick={() => changeTab(item.id as TabId)} className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-xs transition-all ${isActive ? 'bg-[#792BFF] text-white font-semibold shadow-md shadow-[#792BFF]/25' : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.03]'}`}>
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-gray-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/[0.06] pt-4 space-y-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.02] border border-white/[0.04] text-[11px]">
            <Cloud className={`w-3.5 h-3.5 ${isCloudConnected ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`} />
            <span className="text-gray-300 font-medium truncate">{isCloudConnected ? 'Servidor sincronizado' : 'Sem conexão'}</span>
          </div>

          <div className="flex items-center gap-3 p-2 rounded-xl bg-white/[0.02] border border-white/[0.04]">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#792BFF] to-indigo-600 flex items-center justify-center font-bold text-xs text-white shadow-inner">
              {(user.name || user.email || 'U').slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-gray-200 truncate">{user.name || 'Usuário'}</p>
              <p className="text-[10px] text-[#a78bfa] font-medium truncate">{user.email}</p>
            </div>
            <button onClick={logout} title="Sair" className="text-gray-500 hover:text-white p-1">
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col bg-[#080817] overflow-hidden">
        <header className="h-16 border-b border-white/[0.06] px-8 flex items-center justify-between bg-[#080817]/80 backdrop-blur-md">
          <div className="flex items-center gap-3 w-80">
            <div className="flex items-center gap-2.5 bg-[#0e0e22] px-3.5 py-2 rounded-xl border border-white/[0.06] text-gray-400 w-full">
              <Search className="w-3.5 h-3.5 text-gray-400" />
              <input type="text" placeholder="Pesquisar..." className="bg-transparent border-none text-xs text-gray-200 focus:outline-none w-full" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button className="w-9 h-9 rounded-xl bg-[#0e0e22] border border-white/[0.06] flex items-center justify-center text-gray-400 hover:text-white transition-colors relative">
              <Bell className="w-4 h-4" />
              <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#792BFF]" />
            </button>
            <button onClick={() => setIsModalOpen(true)} className="px-4 py-2 rounded-xl bg-[#792BFF] hover:bg-[#6822df] text-white font-medium text-xs flex items-center gap-2 shadow-md shadow-[#792BFF]/20">
              <Plus className="w-3.5 h-3.5" /> Novo lembrete
            </button>
          </div>
        </header>

        <div className="flex-1 p-8 overflow-y-auto">
          {statusMessage && (
            <div className={`mb-4 text-[11px] px-3 py-2 rounded-lg border ${statusKind === 'error' ? 'bg-red-500/10 border-red-500/30 text-red-300' : statusKind === 'ok' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-white/5 border-white/10 text-gray-300'}`}>
              {statusMessage}
            </div>
          )}

          {activeTab === 'inicio' && (
            <div className="space-y-6 max-w-7xl mx-auto">
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <div className="xl:col-span-2 bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] shadow-xl">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h2 className="text-base font-semibold text-white">Seus lembretes</h2>
                      <p className="text-xs text-gray-400">Sincronizados na sua conta Lumi</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex gap-1 text-gray-400 bg-[#0e0e22] p-1 rounded-lg border border-white/[0.06]">
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-gray-400 mb-3">
                    <span>D</span><span>S</span><span>T</span><span>Q</span><span>Q</span><span>S</span><span>S</span>
                  </div>
                  <div className="grid grid-cols-7 gap-2 text-center text-xs">
                    {Array.from({ length: 35 }, (_, i) => {
                      const day = i - 2;
                      const isCurrent = day === new Date().getDate();
                      return (
                        <div key={i} className={`py-2.5 rounded-xl ${isCurrent ? 'bg-[#792BFF] text-white font-semibold shadow-md shadow-[#792BFF]/30' : day > 0 && day <= 30 ? 'text-gray-300 bg-[#0e0e22]/50 border border-white/[0.03]' : 'text-gray-700'}`}>
                          {day > 0 && day <= 30 ? day : ''}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] flex flex-col justify-between shadow-xl">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Lembretes na nuvem</h3>
                      <button onClick={() => changeTab('tarefas')} className="text-xs text-[#792BFF] hover:underline font-medium">Ver todos</button>
                    </div>
                    <div className="space-y-2.5">
                      {isLoadingReminders ? (
                        <p className="text-xs text-gray-500 italic py-6 text-center">Carregando lembretes...</p>
                      ) : reminders.length === 0 ? (
                        <p className="text-xs text-gray-500 italic py-6 text-center">Nenhum lembrete salvo ainda.</p>
                      ) : (
                        reminders.slice(0, 5).map((r) => (
                          <div key={r.id} className="p-3 rounded-xl bg-[#792BFF]/10 border border-[#792BFF]/30 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-2 h-2 rounded-full bg-[#792BFF]" />
                              <div>
                                <h4 className="text-xs font-semibold text-white">{r.title}</h4>
                                <p className="text-[10px] text-purple-300">{r.reminderTime ? new Date(r.reminderTime).toLocaleString('pt-BR') : 'Sem data'}</p>
                              </div>
                            </div>
                            <button onClick={() => void handleDelete(r.id)} className="text-gray-500 hover:text-red-400">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-gray-400">
                    <span className="flex items-center gap-1"><Monitor className="w-3.5 h-3.5" /> PC ↔ <Smartphone className="w-3.5 h-3.5" /> Celular</span>
                    <span className="text-emerald-400 font-medium">• Conta ativa</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] shadow-xl">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Projetos</h3>
                    <span className="text-[10px] text-gray-500">visual</span>
                  </div>
                  <div className="space-y-3">
                    {projects.map((p) => (
                      <div key={p.id} className="p-3.5 rounded-xl bg-[#0e0e22]/50 border border-white/[0.04] flex items-center justify-between">
                        <div>
                          <h4 className="text-xs font-semibold text-gray-200">{p.name}</h4>
                          <p className="text-[10px] text-gray-400">{p.tasksCount} tarefas • {p.completedCount} concluídas</p>
                        </div>
                        <div className="flex items-center gap-3 w-32">
                          <div className="flex-1 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                            <div className={`h-full ${p.color}`} style={{ width: `${p.progress}%` }} />
                          </div>
                          <span className="text-[11px] font-semibold text-gray-300">{p.progress}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] flex flex-col justify-between shadow-xl">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Resumo</h3>
                    <span className="text-xs text-gray-400">conta</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 mb-6">
                    <div className="p-3.5 rounded-xl bg-[#0e0e22]/60 border border-white/[0.04] text-center">
                      <p className="text-[11px] text-gray-400 mb-1">Lembretes</p>
                      <p className="text-lg font-bold text-white">{reminders.length}</p>
                      <span className="text-[10px] text-purple-400 font-medium">total</span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#0e0e22]/60 border border-white/[0.04] text-center">
                      <p className="text-[11px] text-gray-400 mb-1">Concluídos</p>
                      <p className="text-lg font-bold text-white">{reminders.filter((r) => r.completed).length}</p>
                      <span className="text-[10px] text-emerald-400 font-medium">ok</span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#0e0e22]/60 border border-white/[0.04] text-center">
                      <p className="text-[11px] text-gray-400 mb-1">Pendentes</p>
                      <p className="text-lg font-bold text-white">{reminders.filter((r) => !r.completed).length}</p>
                      <span className="text-[10px] text-amber-400 font-medium">ativo</span>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#792BFF]/10 border border-[#792BFF]/30 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-semibold text-white">Sincronização ativa</h4>
                      <p className="text-[10px] text-purple-300">PC, web e celular (PWA) com a mesma conta.</p>
                    </div>
                    <Award className="w-6 h-6 text-amber-400" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tarefas' && (
            <div className="space-y-6 max-w-7xl mx-auto">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white">Lembretes</h2>
                  <p className="text-xs text-gray-400">Gerencie seus lembretes sincronizados</p>
                </div>
                <button onClick={() => setIsModalOpen(true)} className="px-4 py-2 rounded-xl bg-[#792BFF] text-white text-xs font-medium">+ Novo lembrete</button>
              </div>
              <div className="bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] space-y-2.5">
                {isLoadingReminders ? (
                  <p className="text-xs text-gray-500 italic py-8 text-center">Carregando lembretes...</p>
                ) : reminders.length === 0 ? (
                  <p className="text-xs text-gray-500 italic py-8 text-center">Nenhum lembrete na nuvem.</p>
                ) : (
                  reminders.map((r) => (
                    <div key={r.id} className="p-3.5 rounded-xl bg-[#0e0e22]/60 border border-white/[0.04] flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <input type="checkbox" checked={!!r.completed} onChange={() => void toggleComplete(r.id)} className="w-4 h-4 accent-[#792BFF] rounded cursor-pointer" />
                        <div>
                          <h4 className={`text-xs font-semibold ${r.completed ? 'line-through text-gray-500' : 'text-white'}`}>{r.title}</h4>
                          <p className="text-[10px] text-gray-400">{r.description || 'Sem descrição'}{r.reminderTime ? ` • ${new Date(r.reminderTime).toLocaleString('pt-BR')}` : ''}</p>
                        </div>
                      </div>
                      <button onClick={() => void handleDelete(r.id)} className="text-gray-500 hover:text-red-400">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'calendario' && (
            <div className="space-y-6 max-w-7xl mx-auto">
              <div>
                <h2 className="text-xl font-bold text-white">Calendário inteligente</h2>
                <p className="text-xs text-gray-400">Sincronizado na nuvem (em evolução)</p>
              </div>
              <div className="bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] h-[400px] flex items-center justify-center text-gray-500 text-sm">
                Grade de horários integrada com a API online (em evolução).
              </div>
            </div>
          )}

          {activeTab === 'projetos' && (
            <div className="space-y-6 max-w-7xl mx-auto">
              <h2 className="text-xl font-bold text-white">Meus projetos</h2>
              <div className="grid grid-cols-2 gap-6">
                {projects.map((p) => (
                  <div key={p.id} className="bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] space-y-3">
                    <h3 className="text-sm font-bold text-white">{p.name}</h3>
                    <p className="text-xs text-gray-400">{p.tasksCount} tarefas vinculadas</p>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden"><div className={`h-full ${p.color}`} style={{ width: `${p.progress}%` }} /></div>
                      <span className="text-xs font-semibold text-gray-300">{p.progress}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'metas' && (
            <div className="space-y-6 max-w-7xl mx-auto">
              <h2 className="text-xl font-bold text-white">Metas pessoais</h2>
              <div className="bg-[#0b0b1a] p-12 rounded-2xl border border-white/[0.06] text-center">
                <Target className="w-10 h-10 text-[#792BFF] mx-auto mb-3" />
                <h3 className="text-sm font-bold text-white">Nenhuma meta definida</h3>
                <p className="text-xs text-gray-400 mt-1">Acompanhe objetivos de longo prazo (em breve).</p>
              </div>
            </div>
          )}

          {activeTab === 'estatisticas' && (
            <div className="space-y-6 max-w-7xl mx-auto">
              <h2 className="text-xl font-bold text-white">Estatísticas</h2>
              <div className="bg-[#0b0b1a] p-8 rounded-2xl border border-white/[0.06] text-center space-y-3">
                <BarChart3 className="w-12 h-12 text-[#792BFF] mx-auto" />
                <h3 className="text-base font-bold text-white">Sincronização em nuvem ativa</h3>
                <p className="text-xs text-gray-400">Seus lembretes ficam salvos na sua conta.</p>
              </div>
            </div>
          )}

          {activeTab === 'configuracoes' && (
            <div className="space-y-6 max-w-7xl mx-auto">
              <h2 className="text-xl font-bold text-white">Configurações</h2>
              <div className="bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] space-y-4">
                <div>
                  <label className="text-xs text-gray-400 font-medium block mb-1.5">URL do backend (API Lumi)</label>
                  <div className="flex gap-2">
                    <input type="text" value={apiUrl} onChange={(e) => { const v = e.target.value; setApiUrl(v); localStorage.setItem('lumi_api_url', normalizeApiUrl(v)); }} className="flex-1 bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#792BFF]" />
                    <button onClick={() => void fetchReminders()} className="px-4 py-2 bg-[#792BFF] text-white rounded-xl text-xs font-medium hover:bg-[#6822df]">Testar</button>
                  </div>
                  <p className="text-[10px] text-gray-500 mt-1">Ex.: https://lumi-backend-gd4y.onrender.com</p>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#0e0e22]/50 border border-white/[0.04]">
                  <div>
                    <h4 className="text-xs font-semibold text-white">Conta</h4>
                    <p className="text-[10px] text-gray-400">{user.email}</p>
                  </div>
                  <button onClick={logout} className="text-[11px] px-2.5 py-1 rounded-lg font-medium bg-white/5 text-gray-200 hover:bg-white/10">Sair</button>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#0e0e22]/50 border border-white/[0.04]">
                  <div>
                    <h4 className="text-xs font-semibold text-white">Sincronização Notion</h4>
                    <p className="text-[10px] text-gray-400">{notionStatus?.message || 'Requer NOTION_API_TOKEN e NOTION_DATABASE_ID no backend.'}</p>
                  </div>
                  <span className={`text-[11px] px-2.5 py-1 rounded-lg font-medium ${notionStatus?.configured ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-300'}`}>
                    {notionStatus?.configured ? 'Configurado' : 'Pendente'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-[#0b0b1a] border border-white/[0.08] p-6 rounded-2xl w-[380px] shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2"><Sparkles className="w-4 h-4 text-[#792BFF]" /> Novo lembrete</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateReminder} className="space-y-3.5">
              <div>
                <label className="text-[11px] text-gray-400 font-medium block mb-1">Título</label>
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Ex: Revisar projeto" className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#792BFF]" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] text-gray-400 font-medium block mb-1">Data</label>
                  <input type="date" value={reminderDate} onChange={(e) => setReminderDate(e.target.value)} className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#792BFF]" />
                </div>
                <div>
                  <label className="text-[11px] text-gray-400 font-medium block mb-1">Horário</label>
                  <input type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#792BFF]" />
                </div>
              </div>
              <div>
                <label className="text-[11px] text-gray-400 font-medium block mb-1">Categoria</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#792BFF]">
                  <option>Estudos</option>
                  <option>Treinos</option>
                  <option>Trabalho</option>
                  <option>Vida Pessoal</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-gray-400 font-medium block mb-1">Descrição</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Detalhes..." className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#792BFF] resize-none" />
              </div>
              <div className="flex gap-2.5 pt-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-2.5 rounded-xl bg-white/[0.03] text-gray-400 font-medium text-xs hover:bg-white/[0.06]">Cancelar</button>
                <button type="submit" disabled={isSaving} className="flex-1 py-2.5 rounded-xl bg-[#792BFF] text-white font-medium text-xs hover:bg-[#6822df] shadow-sm disabled:opacity-60">{isSaving ? 'Salvando...' : 'Salvar lembrete'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
