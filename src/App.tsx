import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Calendar as CalendarIcon,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Cloud,
  FolderKanban,
  LogOut,
  Menu,
  Palette,
  Plus,
  Search,
  Settings,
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
  color?: string;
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

const COLOR_OPTIONS = ['#792BFF', '#3B82F6', '#22C55E', '#F97316', '#EC4899', '#EAB308', '#14B8A6', '#EF4444'];

function getTabFromHash(): TabId {
  const hash = window.location.hash.replace('#', '');
  return (VALID_TABS.includes(hash as TabId) ? hash : 'inicio') as TabId;
}
function normalizeApiUrl(value: string) { return value.trim().replace(/\/+$/, ''); }
function defaultApiUrl() {
  const envUrl = import.meta.env.VITE_API_URL as string | undefined;
  if (envUrl) return normalizeApiUrl(envUrl);
  if (typeof window !== 'undefined' && !window.location.hostname.includes('localhost')) return 'https://lumi-backend-gd4y.onrender.com';
  return 'http://localhost:8080';
}
function readStoredJson<T>(key: string): T | null { try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; } }
function pad(n: number) { return String(n).padStart(2, '0'); }
function toDateInputValue(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function startOfWeek(date: Date) { const d = new Date(date); const day = d.getDay(); const diff = (day === 0 ? -6 : 1) - day; d.setDate(d.getDate() + diff); d.setHours(0,0,0,0); return d; }
function addDays(date: Date, days: number) { const d = new Date(date); d.setDate(d.getDate() + days); return d; }
function sameDay(a: Date, b: Date) { return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate(); }
function monthLabel(date: Date) { return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); }
function shortDay(date: Date) { return date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''); }
function formatDateTime(value: string) { const d = new Date(value); if (Number.isNaN(d.getTime())) return value; return d.toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }); }
function formatTime(value: string) { const d = new Date(value); if (Number.isNaN(d.getTime())) return ''; return d.toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit' }); }
function hexToRgba(hex: string, alpha: number) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
  if (!m) return `rgba(121,43,255,${alpha})`;
  return `rgba(${parseInt(m[1],16)},${parseInt(m[2],16)},${parseInt(m[3],16)},${alpha})`;
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>(getTabFromHash());
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [apiUrl, setApiUrl] = useState(normalizeApiUrl(localStorage.getItem('lumi_api_url') || defaultApiUrl()));
  const [token, setToken] = useState<string | null>(localStorage.getItem('lumi_token'));
  const [user, setUser] = useState<AuthUser | null>(readStoredJson<AuthUser>('lumi_user'));

  const [isCloudConnected, setIsCloudConnected] = useState(false);
  const [isLoadingReminders, setIsLoadingReminders] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusKind, setStatusKind] = useState<'ok' | 'error' | 'info'>('info');
  const [notionStatus, setNotionStatus] = useState<{ configured: boolean; message: string } | null>(null);

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [reminderDate, setReminderDate] = useState(() => toDateInputValue(new Date()));
  const [reminderTime, setReminderTime] = useState('09:00');
  const [reminderColor, setReminderColor] = useState(COLOR_OPTIONS[0]);

  const [calendarMonth, setCalendarMonth] = useState(() => { const d = new Date(); d.setDate(1); d.setHours(0,0,0,0); return d; });
  const [weekAnchor, setWeekAnchor] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => new Date());

  const [projects] = useState<Project[]>([
    { id: 1, name: 'Estudos', tasksCount: 12, completedCount: 9, progress: 75, color: '#792BFF' },
    { id: 2, name: 'Treinos', tasksCount: 8, completedCount: 5, progress: 63, color: '#22C55E' },
    { id: 3, name: 'Trabalho', tasksCount: 10, completedCount: 2, progress: 20, color: '#3B82F6' },
    { id: 4, name: 'Vida Pessoal', tasksCount: 6, completedCount: 1, progress: 17, color: '#F59E0B' },
  ]);

  const api = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers || {});
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const res = await fetch(`${normalizeApiUrl(apiUrl)}${path}`, { ...init, headers });
    if (res.status === 401) {
      localStorage.removeItem('lumi_token'); localStorage.removeItem('lumi_user');
      setToken(null); setUser(null); setReminders([]);
      throw new Error('Sessão expirada. Faça login novamente.');
    }
    return res;
  };

  useEffect(() => { const onHash = () => { setActiveTab(getTabFromHash()); setMobileNavOpen(false); }; window.addEventListener('hashchange', onHash); return () => window.removeEventListener('hashchange', onHash); }, []);
  useEffect(() => { const t = setTimeout(() => setLoading(false), 700); return () => clearTimeout(t); }, []);

  const changeTab = (tabId: TabId) => { setActiveTab(tabId); window.location.hash = tabId; setMobileNavOpen(false); };
  const setStatus = (kind: 'ok' | 'error' | 'info', message: string | null) => { setStatusKind(kind); setStatusMessage(message); };
  const saveSession = (nextToken: string, nextUser: AuthUser) => { localStorage.setItem('lumi_token', nextToken); localStorage.setItem('lumi_user', JSON.stringify(nextUser)); setToken(nextToken); setUser(nextUser); };
  const logout = () => { localStorage.removeItem('lumi_token'); localStorage.removeItem('lumi_user'); setToken(null); setUser(null); setReminders([]); setIsCloudConnected(false); setStatus('info', 'Você saiu da conta.'); };

  const fetchNotionStatus = async () => {
    try { const r = await fetch(`${normalizeApiUrl(apiUrl)}/api/integrations/notion/status`); if (!r.ok) return; const d = await r.json(); setNotionStatus({ configured: !!d.configured, message: String(d.message || '') }); } catch { /* optional */ }
  };
  const fetchReminders = async (silent = false) => {
    if (!token) { setReminders([]); setIsCloudConnected(false); setIsLoadingReminders(false); return; }
    if (!silent) setIsLoadingReminders(true);
    try {
      const r = await api('/api/reminders');
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      setReminders(Array.isArray(data) ? data : []);
      setIsCloudConnected(true);
      if (!silent) setStatus('ok', 'Sincronizado com o servidor.');
      void fetchNotionStatus();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Erro ao conectar.';
      setIsCloudConnected(false);
      if (msg.includes('Sessão expirada')) setAuthError(msg);
      else if (!silent) setStatus('error', 'Não foi possível conectar ao servidor. Verifique a URL da API e seu login.');
    } finally { if (!silent) setIsLoadingReminders(false); }
  };

  useEffect(() => { void fetchNotionStatus(); }, [apiUrl]);
  useEffect(() => { if (!token) return; void fetchReminders(); const i = setInterval(() => { void fetchReminders(true); }, 15000); return () => clearInterval(i); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [apiUrl, token]);
  useEffect(() => { const validate = async () => { if (!token) return; try { const r = await api('/api/auth/me'); if (!r.ok) throw new Error('unauthorized'); const me = (await r.json()) as AuthUser; setUser(me); localStorage.setItem('lumi_user', JSON.stringify(me)); } catch { /* api() handles 401 */ } }; void validate(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault(); setAuthError(null); setIsAuthLoading(true);
    try {
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload = authMode === 'register' ? { name: authName.trim(), email: authEmail.trim(), password: authPassword } : { email: authEmail.trim(), password: authPassword };
      const res = await fetch(`${normalizeApiUrl(apiUrl)}${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(String((data && (data.message || data.error)) || 'Falha na autenticação.'));
      const auth = data as AuthResponse;
      saveSession(auth.token, auth.user); setAuthPassword(''); setStatus('ok', authMode === 'register' ? 'Conta criada com sucesso.' : 'Login realizado com sucesso.');
    } catch (error) { setAuthError(error instanceof Error ? error.message : 'Falha na autenticação.'); }
    finally { setIsAuthLoading(false); }
  };

  const openNewReminder = (date?: Date) => {
    const d = date || selectedDate || new Date();
    setReminderDate(toDateInputValue(d));
    setReminderTime('09:00');
    setTitle(''); setDescription(''); setReminderColor(COLOR_OPTIONS[0]);
    setIsModalOpen(true);
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault(); setStatusMessage(null);
    const trimmedTitle = title.trim();
    if (!trimmedTitle) { setStatus('error', 'O título é obrigatório.'); return; }
    if (!reminderDate || !reminderTime) { setStatus('error', 'Data e horário são obrigatórios.'); return; }
    const newReminder = { title: trimmedTitle, description: description.trim(), reminderTime: `${reminderDate}T${reminderTime}:00`, completed: false, color: reminderColor };
    setIsSaving(true);
    try {
      const response = await api('/api/reminders', { method: 'POST', body: JSON.stringify(newReminder) });
      if (!response.ok) { const msg = await response.text(); throw new Error(msg || `HTTP ${response.status}`); }
      await response.json();
      setTitle(''); setDescription(''); setIsModalOpen(false); setStatus('ok', 'Lembrete salvo no servidor.');
      await fetchReminders(true);
    } catch (error) { const msg = error instanceof Error ? error.message : 'Falha ao salvar.'; setStatus('error', msg.includes('Sessão expirada') ? msg : 'Falha ao salvar no servidor. Nada foi marcado como salvo.'); }
    finally { setIsSaving(false); }
  };

  const handleDelete = async (id?: number) => {
    if (!id) return; const previous = reminders; setReminders((prev) => prev.filter((r) => r.id !== id));
    try { const r = await api(`/api/reminders/${id}`, { method: 'DELETE' }); if (!r.ok && r.status !== 204) throw new Error(`HTTP ${r.status}`); setStatus('ok', 'Lembrete removido.'); }
    catch (error) { setReminders(previous); const msg = error instanceof Error ? error.message : ''; setStatus('error', msg.includes('Sessão expirada') ? msg : 'Não foi possível remover no servidor. A lista foi restaurada.'); }
  };

  const toggleComplete = async (id?: number) => {
    if (!id) return; const current = reminders.find((r) => r.id === id); if (!current) return; const nextCompleted = !current.completed;
    setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, completed: nextCompleted } : r)));
    try {
      const r = await api(`/api/reminders/${id}/complete`, { method: 'PATCH', body: JSON.stringify({ completed: nextCompleted }) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`); const updated = await r.json();
      setReminders((prev) => prev.map((x) => (x.id === id ? { ...x, ...updated } : x)));
    } catch (error) { setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, completed: !nextCompleted } : r))); const msg = error instanceof Error ? error.message : ''; setStatus('error', msg.includes('Sessão expirada') ? msg : 'Não foi possível atualizar no servidor.'); }
  };

  const remindersForDay = (date: Date) => reminders.filter((r) => { const d = new Date(r.reminderTime); return !Number.isNaN(d.getTime()) && sameDay(d, date); }).sort((a,b)=>a.reminderTime.localeCompare(b.reminderTime));
  const selectedDayReminders = useMemo(() => remindersForDay(selectedDate), [reminders, selectedDate]);
  const weekDays = useMemo(() => { const start = startOfWeek(weekAnchor); return Array.from({ length: 7 }, (_, i) => addDays(start, i)); }, [weekAnchor]);
  const monthGrid = useMemo(() => { const first = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1); const start = startOfWeek(first); return Array.from({ length: 42 }, (_, i) => addDays(start, i)); }, [calendarMonth]);
  const upcoming = useMemo(() => [...reminders].filter(r => !r.completed).sort((a,b)=>a.reminderTime.localeCompare(b.reminderTime)).slice(0, 6), [reminders]);
  const completedCount = reminders.filter(r => r.completed).length;

  if (loading) {
    return (
      <div className="fixed inset-0 bg-[#090816] flex flex-col items-center justify-center z-50">
        <div className="w-14 h-14 rounded-2xl border-2 border-[#792BFF] flex items-center justify-center shadow-[0_0_30px_rgba(121,43,255,0.35)]">
          <Sparkles className="w-6 h-6 text-[#A78BFA]" />
        </div>
        <h1 className="text-white font-semibold tracking-[0.25em] mt-5">LUMI</h1>
        <p className="text-xs text-purple-300/70 mt-2">Carregando seu espaço...</p>
      </div>
    );
  }

  if (!token || !user) {
    return (
      <div className="min-h-screen bg-[#090816] text-gray-100 flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(121,43,255,0.28),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.18),transparent_30%)]" />
        <div className="w-full max-w-md bg-[#121126]/90 backdrop-blur-xl border border-white/10 rounded-3xl p-6 sm:p-7 shadow-2xl relative">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-[#1a1630] border border-[#792BFF]/50 flex items-center justify-center shadow-[0_0_20px_rgba(121,43,255,0.25)]">
              <Sparkles className="w-5 h-5 text-[#A78BFA]" />
            </div>
            <div>
              <h1 className="text-white font-semibold text-xl">Lumi</h1>
              <p className="text-xs text-gray-400">Organize sua vida com calma e clareza.</p>
            </div>
          </div>
          <div className="flex gap-2 mb-4 bg-[#0d0c1d] p-1 rounded-xl border border-white/5">
            <button onClick={() => setAuthMode('login')} className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition ${authMode === 'login' ? 'bg-[#792BFF] text-white' : 'text-gray-400 hover:text-white'}`}>Entrar</button>
            <button onClick={() => setAuthMode('register')} className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition ${authMode === 'register' ? 'bg-[#792BFF] text-white' : 'text-gray-400 hover:text-white'}`}>Criar conta</button>
          </div>
          <form onSubmit={handleAuth} className="space-y-3">
            {authMode === 'register' && (
              <div>
                <label className="text-[11px] text-gray-400 block mb-1.5">Nome</label>
                <input value={authName} onChange={(e) => setAuthName(e.target.value)} className="w-full bg-[#0d0c1d] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" placeholder="Seu nome" />
              </div>
            )}
            <div>
              <label className="text-[11px] text-gray-400 block mb-1.5">Email</label>
              <input type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} required className="w-full bg-[#0d0c1d] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" placeholder="voce@exemplo.com" />
            </div>
            <div>
              <label className="text-[11px] text-gray-400 block mb-1.5">Senha</label>
              <input type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} required minLength={6} className="w-full bg-[#0d0c1d] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" placeholder="Mínimo 6 caracteres" />
            </div>
            {authError && <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2.5">{authError}</div>}
            <button type="submit" disabled={isAuthLoading} className="w-full py-3 rounded-xl bg-[#792BFF] hover:bg-[#6a22e6] text-white text-sm font-semibold disabled:opacity-60 transition shadow-[0_10px_30px_rgba(121,43,255,0.25)]">
              {isAuthLoading ? 'Aguarde...' : authMode === 'register' ? 'Criar conta' : 'Entrar'}
            </button>
          </form>
          <div className="mt-5 pt-4 border-t border-white/10">
            <label className="text-[11px] text-gray-400 block mb-1.5">URL da API (avançado)</label>
            <input value={apiUrl} onChange={(e) => { const v = e.target.value; setApiUrl(v); localStorage.setItem('lumi_api_url', normalizeApiUrl(v)); }} className="w-full bg-[#0d0c1d] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-gray-300 focus:outline-none focus:border-[#792BFF]" placeholder="https://lumi-backend-gd4y.onrender.com" />
          </div>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: 'inicio', label: 'Início', icon: Sparkles },
    { id: 'calendario', label: 'Calendário', icon: CalendarIcon },
    { id: 'tarefas', label: 'Tarefas', icon: CheckSquare },
    { id: 'projetos', label: 'Projetos', icon: FolderKanban },
    { id: 'metas', label: 'Metas', icon: Target },
    { id: 'estatisticas', label: 'Estatísticas', icon: BarChart3 },
    { id: 'configuracoes', label: 'Configurações', icon: Settings },
  ] as const;

  const SidebarContent = () => (
    <>
      <div>
        <div className="flex items-center gap-3 px-2 py-2 mb-8">
          <div className="w-11 h-11 rounded-2xl bg-[#17142b] border border-[#792BFF]/40 flex items-center justify-center shadow-[0_0_24px_rgba(121,43,255,0.2)]">
            <Sparkles className="w-5 h-5 text-[#A78BFA]" />
          </div>
          <div>
            <h1 className="font-semibold text-lg tracking-tight text-white">Lumi</h1>
            <p className="text-[11px] text-gray-400">Seu dia, com leveza.</p>
          </div>
        </div>
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button key={item.id} onClick={() => changeTab(item.id)} className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm transition-all ${active ? 'bg-[#792BFF] text-white shadow-[0_10px_24px_rgba(121,43,255,0.28)]' : 'text-gray-400 hover:text-white hover:bg-white/[0.04]'}`}>
                <Icon className="w-4 h-4" />
                <span className="font-medium">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
      <div className="space-y-3 pt-4 border-t border-white/8">
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-white/[0.03] border border-white/5 text-xs">
          <Cloud className={`w-3.5 h-3.5 ${isCloudConnected ? 'text-emerald-400' : 'text-amber-400'}`} />
          <span className="text-gray-300">{isCloudConnected ? 'Sincronizado' : 'Sem conexão'}</span>
        </div>
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.03] border border-white/5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#792BFF] to-[#4F46E5] flex items-center justify-center text-xs font-bold text-white">
            {(user.name || user.email || 'U').slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-white truncate">{user.name || 'Usuário'}</p>
            <p className="text-[11px] text-gray-400 truncate">{user.email}</p>
          </div>
          <button onClick={logout} title="Sair" className="text-gray-500 hover:text-white p-1.5 rounded-lg hover:bg-white/5"><LogOut className="w-4 h-4" /></button>
        </div>
      </div>
    </>
  );
  return (
    <div className="min-h-screen bg-[#090816] text-gray-100 overflow-x-hidden">
      <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(circle_at_15%_20%,rgba(121,43,255,0.22),transparent_28%),radial-gradient(circle_at_85%_10%,rgba(59,130,246,0.12),transparent_25%),radial-gradient(circle_at_70%_80%,rgba(168,85,247,0.10),transparent_25%)]" />

      {mobileNavOpen && <button aria-label="Fechar menu" onClick={() => setMobileNavOpen(false)} className="fixed inset-0 bg-black/50 z-40 lg:hidden" />}
      <aside className={`fixed top-0 left-0 h-full w-[280px] bg-[#100f20]/95 backdrop-blur-xl border-r border-white/8 p-5 z-50 transform transition-transform duration-200 lg:translate-x-0 ${mobileNavOpen ? 'translate-x-0' : '-translate-x-full'} flex flex-col justify-between`}>
        <div className="flex items-center justify-between lg:hidden mb-2">
          <span className="text-sm text-gray-400">Menu</span>
          <button onClick={() => setMobileNavOpen(false)} className="p-2 rounded-xl hover:bg-white/5 text-gray-400"><X className="w-4 h-4" /></button>
        </div>
        <SidebarContent />
      </aside>

      <main className="lg:pl-[280px] relative z-10">
        <header className="sticky top-0 z-30 border-b border-white/8 bg-[#090816]/75 backdrop-blur-xl">
          <div className="px-4 sm:px-6 lg:px-8 py-4 flex items-center gap-3 justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <button onClick={() => setMobileNavOpen(true)} className="lg:hidden w-10 h-10 rounded-xl border border-white/10 bg-white/[0.03] flex items-center justify-center text-gray-300">
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <p className="text-xs text-purple-300/80 font-medium">Lumi</p>
                <h2 className="text-base sm:text-lg font-semibold text-white truncate">
                  {activeTab === 'inicio' ? 'Visão geral' : navItems.find(n=>n.id===activeTab)?.label}
                </h2>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden md:flex items-center gap-2 bg-[#121126] border border-white/8 rounded-2xl px-3 py-2.5 text-gray-400 w-[260px]">
                <Search className="w-4 h-4" />
                <input className="bg-transparent text-sm text-gray-200 placeholder:text-gray-500 focus:outline-none w-full" placeholder="Buscar lembretes..." />
              </div>
              <button className="w-10 h-10 rounded-xl bg-[#121126] border border-white/8 flex items-center justify-center text-gray-400 hover:text-white relative">
                <Bell className="w-4 h-4" />
                {upcoming.length > 0 && <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#A78BFA]" />}
              </button>
              <button onClick={() => openNewReminder(selectedDate)} className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#792BFF] hover:bg-[#6a22e6] text-white text-sm font-medium shadow-[0_10px_24px_rgba(121,43,255,0.25)]">
                <Plus className="w-4 h-4" /> Novo lembrete
              </button>
            </div>
          </div>
        </header>

        <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-5">
          {statusMessage && (
            <div className={`text-sm px-4 py-3 rounded-2xl border ${statusKind === 'error' ? 'bg-red-500/10 border-red-500/25 text-red-200' : statusKind === 'ok' ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200' : 'bg-white/5 border-white/10 text-gray-200'}`}>
              {statusMessage}
            </div>
          )}

          {activeTab === 'inicio' && (
            <div className="space-y-5">
              <section className="grid grid-cols-1 xl:grid-cols-[1.65fr_1fr] gap-5">
                <div className="bg-[#121126]/85 border border-white/8 rounded-3xl p-5 sm:p-6 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-purple-300/70 mb-2">Calendário</p>
                      <h3 className="text-2xl font-semibold text-white capitalize">{monthLabel(calendarMonth)}</h3>
                      <p className="text-sm text-gray-400 mt-1">Clique em um dia para ver os lembretes.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))} className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/8 flex items-center justify-center text-gray-300 hover:text-white"><ChevronLeft className="w-4 h-4" /></button>
                      <button onClick={() => { const now = new Date(); setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1)); setSelectedDate(now); setWeekAnchor(now); }} className="px-3 h-9 rounded-xl bg-white/[0.04] border border-white/8 text-xs text-gray-300 hover:text-white">Hoje</button>
                      <button onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))} className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/8 flex items-center justify-center text-gray-300 hover:text-white"><ChevronRight className="w-4 h-4" /></button>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-2 text-center text-[11px] sm:text-xs text-gray-500 mb-2">
                    {['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(d => <div key={d} className="py-2">{d}</div>)}
                  </div>
                  <div className="grid grid-cols-7 gap-2">
                    {monthGrid.map((day, i) => {
                      const inMonth = day.getMonth() === calendarMonth.getMonth();
                      const selected = sameDay(day, selectedDate);
                      const today = sameDay(day, new Date());
                      const dayReminders = remindersForDay(day);
                      return (
                        <button key={i} onClick={() => { setSelectedDate(day); setWeekAnchor(day); }} className={`min-h-[74px] sm:min-h-[88px] rounded-2xl border p-2 text-left transition ${selected ? 'bg-[#792BFF]/20 border-[#792BFF]/60 shadow-[inset_0_0_0_1px_rgba(167,139,250,0.35)]' : 'bg-[#0d0c1d]/60 border-white/[0.05] hover:border-white/15'} ${!inMonth ? 'opacity-40' : ''}`}>
                          <div className="flex items-center justify-between">
                            <span className={`text-xs sm:text-sm font-medium ${today ? 'text-[#C4B5FD]' : 'text-gray-200'}`}>{day.getDate()}</span>
                            {today && <span className="w-1.5 h-1.5 rounded-full bg-[#A78BFA]" />}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1">
                            {dayReminders.slice(0,3).map((r) => (
                              <span key={r.id ?? `${r.title}-${r.reminderTime}`} className="w-2 h-2 rounded-full" style={{ backgroundColor: r.color || '#792BFF' }} />
                            ))}
                            {dayReminders.length > 3 && <span className="text-[10px] text-gray-400">+{dayReminders.length - 3}</span>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-[#121126]/85 border border-white/8 rounded-3xl p-5 sm:p-6 shadow-[0_8px_30px_rgba(0,0,0,0.2)]">
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-purple-300/70 mb-2">Dia selecionado</p>
                      <h3 className="text-lg font-semibold text-white capitalize">{selectedDate.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</h3>
                      <p className="text-sm text-gray-400 mt-1">{selectedDayReminders.length} lembrete(s)</p>
                    </div>
                    <button onClick={() => openNewReminder(selectedDate)} className="w-10 h-10 rounded-xl bg-[#792BFF]/20 border border-[#792BFF]/40 text-[#C4B5FD] flex items-center justify-center hover:bg-[#792BFF]/30">
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-3 max-h-[420px] overflow-auto pr-1">
                    {isLoadingReminders ? (
                      <p className="text-sm text-gray-500 py-10 text-center">Carregando lembretes...</p>
                    ) : selectedDayReminders.length === 0 ? (
                      <div className="py-10 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/8 flex items-center justify-center mx-auto mb-3">
                          <CalendarIcon className="w-5 h-5 text-gray-500" />
                        </div>
                        <p className="text-sm text-gray-300">Nada por aqui nesse dia.</p>
                        <p className="text-xs text-gray-500 mt-1">Crie um lembrete para organizar seu tempo.</p>
                      </div>
                    ) : (
                      selectedDayReminders.map((r) => (
                        <div key={r.id} className="rounded-2xl border p-3.5" style={{ borderColor: hexToRgba(r.color || '#792BFF', 0.35), backgroundColor: hexToRgba(r.color || '#792BFF', 0.10) }}>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <button onClick={() => void toggleComplete(r.id)} className={`mt-0.5 w-[18px] h-[18px] min-w-[18px] rounded-full border flex items-center justify-center ${r.completed ? 'bg-emerald-400/90 border-emerald-300' : 'border-white/30'}`}>
                                {r.completed && <span className="w-1.5 h-1.5 bg-[#0b1020] rounded-full" />}
                              </button>
                              <div className="min-w-0">
                                <p className={`text-sm font-medium ${r.completed ? 'line-through text-gray-400' : 'text-white'}`}>{r.title}</p>
                                <p className="text-xs text-gray-300/80 mt-0.5">{formatTime(r.reminderTime)} {r.description ? `• ${r.description}` : ''}</p>
                              </div>
                            </div>
                            <button onClick={() => void handleDelete(r.id)} className="text-gray-400 hover:text-red-300 p-1"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 xl:grid-cols-[1.65fr_1fr] gap-5">
                <div className="bg-[#121126]/85 border border-white/8 rounded-3xl p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-purple-300/70 mb-2">Agenda da semana</p>
                      <h3 className="text-lg font-semibold text-white">Visão rápida</h3>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setWeekAnchor(addDays(weekAnchor, -7))} className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/8 text-gray-300 flex items-center justify-center"><ChevronLeft className="w-4 h-4" /></button>
                      <button onClick={() => setWeekAnchor(addDays(weekAnchor, 7))} className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/8 text-gray-300 flex items-center justify-center"><ChevronRight className="w-4 h-4" /></button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
                    {weekDays.map((day) => {
                      const items = remindersForDay(day);
                      const active = sameDay(day, selectedDate);
                      return (
                        <button key={day.toISOString()} onClick={() => { setSelectedDate(day); setCalendarMonth(new Date(day.getFullYear(), day.getMonth(), 1)); }} className={`text-left rounded-2xl border p-3 min-h-[140px] transition ${active ? 'bg-[#792BFF]/10 border-[#792BFF]/45' : 'bg-[#0d0c1d]/60 border-white/[0.05] hover:border-white/15'}`}>
                          <div className="flex items-center justify-between mb-3">
                            <div>
                              <p className="text-[11px] text-gray-400 uppercase">{shortDay(day)}</p>
                              <p className={`text-sm font-semibold ${sameDay(day,new Date()) ? 'text-[#C4B5FD]' : 'text-white'}`}>{day.getDate()}</p>
                            </div>
                            {items.length > 0 && <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/5 text-gray-300">{items.length}</span>}
                          </div>
                          <div className="space-y-2">
                            {items.slice(0,3).map((r) => (
                              <div key={r.id ?? `${r.title}-${r.reminderTime}`} className="rounded-lg px-2 py-1.5 text-[10px] leading-tight border" style={{ backgroundColor: hexToRgba(r.color || '#792BFF', 0.16), borderColor: hexToRgba(r.color || '#792BFF', 0.35), color: '#EDE9FE' }}>
                                <div className="font-medium truncate">{r.title}</div>
                                <div className="opacity-75">{formatTime(r.reminderTime)}</div>
                              </div>
                            ))}
                            {items.length === 0 && <p className="text-[11px] text-gray-600">Livre</p>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-[#121126]/85 border border-white/8 rounded-3xl p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-purple-300/70 mb-2">Próximos</p>
                      <h3 className="text-lg font-semibold text-white">Lembretes</h3>
                    </div>
                    <span className="text-xs text-gray-400">{upcoming.length}</span>
                  </div>
                  <div className="space-y-3">
                    {upcoming.length === 0 ? (
                      <p className="text-sm text-gray-500 py-6 text-center">Nenhum lembrete pendente.</p>
                    ) : upcoming.map((r) => (
                      <div key={r.id} className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.03] border border-white/6">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: r.color || '#792BFF' }} />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm text-white truncate">{r.title}</p>
                          <p className="text-[11px] text-gray-400">{formatDateTime(r.reminderTime)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-[#121126]/80 border border-white/8 rounded-2xl p-4">
                  <p className="text-xs text-gray-400 mb-1">Lembretes</p>
                  <p className="text-2xl font-semibold text-white">{reminders.length}</p>
                </div>
                <div className="bg-[#121126]/80 border border-white/8 rounded-2xl p-4">
                  <p className="text-xs text-gray-400 mb-1">Concluídos</p>
                  <p className="text-2xl font-semibold text-white">{completedCount}</p>
                </div>
                <div className="bg-[#121126]/80 border border-white/8 rounded-2xl p-4">
                  <p className="text-xs text-gray-400 mb-1">Pendentes</p>
                  <p className="text-2xl font-semibold text-white">{reminders.length - completedCount}</p>
                </div>
                <div className="bg-[#121126]/80 border border-white/8 rounded-2xl p-4">
                  <p className="text-xs text-gray-400 mb-1">Conta</p>
                  <p className="text-sm font-medium text-white truncate">{user.email}</p>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'calendario' && (
            <div className="bg-[#121126]/85 border border-white/8 rounded-3xl p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-purple-300/70 mb-2">Agenda</p>
                  <h3 className="text-2xl font-semibold text-white capitalize">{monthLabel(calendarMonth)}</h3>
                </div>
                <button onClick={() => openNewReminder(selectedDate)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#792BFF] hover:bg-[#6a22e6] text-white text-sm font-medium w-fit">
                  <Plus className="w-4 h-4" /> Novo lembrete
                </button>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-[1.7fr_1fr] gap-5">
                <div>
                  <div className="grid grid-cols-7 gap-2 text-center text-xs text-gray-500 mb-2">{['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(d => <div key={d} className="py-2">{d}</div>)}</div>
                  <div className="grid grid-cols-7 gap-2">
                    {monthGrid.map((day, i) => {
                      const inMonth = day.getMonth() === calendarMonth.getMonth();
                      const selected = sameDay(day, selectedDate);
                      const items = remindersForDay(day);
                      return (
                        <button key={i} onClick={() => setSelectedDate(day)} className={`min-h-[88px] rounded-2xl border p-2 text-left ${selected ? 'bg-[#792BFF]/20 border-[#792BFF]/60' : 'bg-[#0d0c1d]/60 border-white/[0.05] hover:border-white/15'} ${!inMonth ? 'opacity-40' : ''}`}>
                          <div className="text-sm text-white">{day.getDate()}</div>
                          <div className="mt-2 space-y-1">
                            {items.slice(0,2).map((r) => <div key={r.id ?? `${r.title}-${r.reminderTime}`} className="text-[10px] px-1.5 py-1 rounded-md truncate" style={{ backgroundColor: hexToRgba(r.color || '#792BFF', 0.2), color: '#E9D5FF' }}>{r.title}</div>)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#0d0c1d]/70 border border-white/6 p-4">
                  <h4 className="font-medium text-white mb-1 capitalize">{selectedDate.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</h4>
                  <p className="text-xs text-gray-400 mb-4">Lembretes do dia</p>
                  <div className="space-y-2">
                    {selectedDayReminders.length === 0 ? <p className="text-sm text-gray-500">Sem lembretes.</p> : selectedDayReminders.map(r => (
                      <div key={r.id} className="p-3 rounded-xl border" style={{ borderColor: hexToRgba(r.color || '#792BFF',0.35), backgroundColor: hexToRgba(r.color || '#792BFF',0.1) }}>
                        <p className="text-sm text-white">{r.title}</p>
                        <p className="text-xs text-gray-400">{formatTime(r.reminderTime)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tarefas' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-purple-300/70 mb-2">Tarefas</p>
                  <h3 className="text-2xl font-semibold text-white">Seus lembretes</h3>
                </div>
                <button onClick={() => openNewReminder(selectedDate)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#792BFF] hover:bg-[#6a22e6] text-white text-sm font-medium"><Plus className="w-4 h-4" /> Novo</button>
              </div>
              <div className="bg-[#121126]/85 border border-white/8 rounded-3xl p-4 sm:p-5 space-y-3">
                {reminders.length === 0 ? <p className="text-sm text-gray-500 py-10 text-center">Nenhum lembrete ainda.</p> : reminders.map((r) => (
                  <div key={r.id} className="p-4 rounded-2xl bg-[#0d0c1d]/70 border border-white/6 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <input type="checkbox" checked={!!r.completed} onChange={() => void toggleComplete(r.id)} className="mt-1 w-4 h-4 accent-[#792BFF]" />
                      <span className="w-2.5 h-2.5 rounded-full mt-1.5" style={{ backgroundColor: r.color || '#792BFF' }} />
                      <div className="min-w-0">
                        <p className={`text-sm font-medium ${r.completed ? 'line-through text-gray-500' : 'text-white'}`}>{r.title}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{r.description || 'Sem descrição'} • {formatDateTime(r.reminderTime)}</p>
                      </div>
                    </div>
                    <button onClick={() => void handleDelete(r.id)} className="text-gray-500 hover:text-red-300 p-1"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'projetos' && (
            <div className="space-y-4">
              <p className="text-xs uppercase tracking-[0.18em] text-purple-300/70">Projetos</p>
              <h3 className="text-2xl font-semibold text-white">Áreas da sua vida</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {projects.map((p) => (
                  <div key={p.id} className="bg-[#121126]/85 border border-white/8 rounded-3xl p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: p.color }} />
                        <h4 className="font-semibold text-white">{p.name}</h4>
                      </div>
                      <span className="text-sm text-gray-400">{p.progress}%</span>
                    </div>
                    <p className="text-xs text-gray-400 mb-4">{p.completedCount} de {p.tasksCount} tarefas concluídas</p>
                    <div className="h-2 rounded-full bg-white/6 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${p.progress}%`, backgroundColor: p.color }} /></div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'metas' && (
            <div className="bg-[#121126]/85 border border-white/8 rounded-3xl p-10 text-center max-w-2xl">
              <Target className="w-10 h-10 text-[#A78BFA] mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-white mb-2">Metas em breve</h3>
              <p className="text-sm text-gray-400">Aqui você vai acompanhar metas com progresso real. Por enquanto, seus lembretes já ficam salvos por conta.</p>
            </div>
          )}

          {activeTab === 'estatisticas' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#121126]/85 border border-white/8 rounded-3xl p-6"><p className="text-xs text-gray-400 mb-2">Total</p><p className="text-3xl font-semibold text-white">{reminders.length}</p></div>
              <div className="bg-[#121126]/85 border border-white/8 rounded-3xl p-6"><p className="text-xs text-gray-400 mb-2">Concluídos</p><p className="text-3xl font-semibold text-emerald-300">{completedCount}</p></div>
              <div className="bg-[#121126]/85 border border-white/8 rounded-3xl p-6"><p className="text-xs text-gray-400 mb-2">Pendentes</p><p className="text-3xl font-semibold text-amber-300">{reminders.length - completedCount}</p></div>
            </div>
          )}

          {activeTab === 'configuracoes' && (
            <div className="space-y-4 max-w-3xl">
              <div className="bg-[#121126]/85 border border-white/8 rounded-3xl p-5 sm:p-6 space-y-4">
                <h3 className="text-lg font-semibold text-white">Configurações</h3>
                <div>
                  <label className="text-xs text-gray-400 font-medium block mb-1.5">URL do backend (API Lumi)</label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input type="text" value={apiUrl} onChange={(e) => { const v = e.target.value; setApiUrl(v); localStorage.setItem('lumi_api_url', normalizeApiUrl(v)); }} className="flex-1 bg-[#0d0c1d] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-[#792BFF]" />
                    <button onClick={() => void fetchReminders()} className="px-4 py-2.5 bg-[#792BFF] text-white rounded-xl text-sm font-medium hover:bg-[#6a22e6]">Testar conexão</button>
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/6 gap-4">
                  <div>
                    <h4 className="text-sm font-medium text-white">Conta</h4>
                    <p className="text-xs text-gray-400">{user.email}</p>
                  </div>
                  <button onClick={logout} className="text-sm px-3 py-2 rounded-xl bg-white/5 text-gray-200 hover:bg-white/10">Sair</button>
                </div>
                <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/6 gap-4">
                  <div>
                    <h4 className="text-sm font-medium text-white">Sincronização Notion</h4>
                    <p className="text-xs text-gray-400">{notionStatus?.message || 'Requer NOTION_API_TOKEN e NOTION_DATABASE_ID no backend.'}</p>
                  </div>
                  <span className={`text-xs px-2.5 py-1.5 rounded-lg font-medium ${notionStatus?.configured ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>{notionStatus?.configured ? 'Configurado' : 'Pendente'}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <button onClick={() => openNewReminder(selectedDate)} className="sm:hidden fixed right-4 bottom-5 z-40 w-14 h-14 rounded-2xl bg-[#792BFF] text-white shadow-[0_14px_30px_rgba(121,43,255,0.35)] flex items-center justify-center">
        <Plus className="w-6 h-6" />
      </button>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-[#121126] border border-white/10 p-5 sm:p-6 rounded-t-3xl sm:rounded-3xl w-full sm:max-w-[460px] shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-purple-300/70 mb-1">Novo</p>
                <h3 className="text-lg font-semibold text-white flex items-center gap-2"><Sparkles className="w-4 h-4 text-[#A78BFA]" /> Criar lembrete</h3>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white p-2 rounded-xl hover:bg-white/5"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateReminder} className="space-y-4">
              <div>
                <label className="text-[11px] text-gray-400 font-medium block mb-1.5">Título</label>
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Ex: Estudar para a prova" className="w-full bg-[#0d0c1d] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-gray-400 font-medium block mb-1.5">Data</label>
                  <input type="date" value={reminderDate} onChange={(e) => setReminderDate(e.target.value)} className="w-full bg-[#0d0c1d] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" />
                </div>
                <div>
                  <label className="text-[11px] text-gray-400 font-medium block mb-1.5">Horário</label>
                  <input type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} className="w-full bg-[#0d0c1d] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" />
                </div>
              </div>
              <div>
                <label className="text-[11px] text-gray-400 font-medium block mb-1.5 flex items-center gap-1"><Palette className="w-3 h-3" /> Cor do evento</label>
                <div className="flex items-center gap-2 flex-wrap">
                  {COLOR_OPTIONS.map((c) => (
                    <button key={c} type="button" onClick={() => setReminderColor(c)} className={`w-7 h-7 rounded-full border-2 transition ${reminderColor === c ? 'border-white scale-110' : 'border-transparent opacity-80 hover:opacity-100'}`} style={{ backgroundColor: c }} aria-label={`Cor ${c}`} />
                  ))}
                </div>
              </div>
              <div>
                <label className="text-[11px] text-gray-400 font-medium block mb-1.5">Descrição</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Detalhes..." className="w-full bg-[#0d0c1d] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF] resize-none" />
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 rounded-xl bg-white/[0.04] text-gray-300 font-medium text-sm hover:bg-white/[0.07]">Cancelar</button>
                <button type="submit" disabled={isSaving} className="flex-1 py-3 rounded-xl bg-[#792BFF] text-white font-medium text-sm hover:bg-[#6a22e6] shadow-[0_10px_24px_rgba(121,43,255,0.25)] disabled:opacity-60">{isSaving ? 'Salvando...' : 'Salvar lembrete'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
