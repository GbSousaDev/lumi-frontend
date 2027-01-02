import React, { useEffect, useMemo, useRef, useState } from 'react';

async function sendTauriNotification(title: string, body: string) {
  try {
    const w = window as any;
    const isTauri = !!(w.__TAURI_INTERNALS__ || w.__TAURI__);
    if (!isTauri) return false;
    const mod = await import('@tauri-apps/plugin-notification');
    let granted = await mod.isPermissionGranted();
    if (!granted) {
      const perm = await mod.requestPermission();
      granted = perm === 'granted';
    }
    if (granted) {
      await mod.sendNotification({ title, body });
      return true;
    }
  } catch {}
  return false;
}
import {
  BarChart3, Bell, Calendar as CalendarIcon, CheckSquare, ChevronLeft, ChevronRight, Cloud,
  Flame, FolderKanban, LogOut, Menu, Palette, Play, Plus, Search, Settings, Sparkles, Square, StickyNote, Target, Timer, Trash2, X
} from 'lucide-react';

type ItemType = 'reminder' | 'event';
type RecurrenceType = 'none' | 'weekly';
interface Reminder { id?: number; title: string; description: string; reminderTime: string; endTime?: string | null; completed: boolean; createdBy?: string; color?: string; type?: ItemType; category?: string; recurrenceType?: RecurrenceType; recurrenceDays?: string | null; recurrenceUntil?: string | null; excludedDates?: string | null; }
type DisplayItem = Reminder & { occurrenceDate?: string; isOccurrence?: boolean; seriesId?: number; };
interface Project { id?: number; name: string; description?: string | null; color?: string | null; status?: string; tasksCount?: number; completedCount?: number; progress?: number; }
interface TaskItem { id?: number; title: string; description?: string; completed: boolean; dueDate?: string | null; priority?: 'low'|'medium'|'high'; category?: string | null; color?: string | null; projectId?: number | null; }
interface GoalItem { id?: number; title: string; description?: string; targetValue?: number | null; currentValue?: number; unit?: string | null; deadline?: string | null; color?: string | null; completed: boolean; }
interface NoteItem { id?: number; title: string; content?: string; color?: string | null; pinned?: boolean; updatedAt?: string; createdAt?: string; }
interface FocusSessionItem { id?: number; title?: string; plannedMinutes: number; actualMinutes: number; startedAt?: string | null; endedAt?: string | null; completed: boolean; notes?: string | null; createdAt?: string; }
interface AuthUser { id: string; email: string; name: string; }
interface AuthResponse { token: string; user: AuthUser; }

const VALID_TABS = ['inicio','calendario','tarefas','projetos','metas','notas','habitos','foco','estatisticas','configuracoes'] as const;
type TabId = (typeof VALID_TABS)[number];
const COLOR_OPTIONS = ['#3B82F6','#792BFF','#22C55E','#F97316','#EC4899','#EAB308','#14B8A6','#EF4444'];
const CATEGORIES = ['Estudos','Treino','Trabalho','Vida Pessoal','Saúde','Igreja','Outro'];
const CATEGORY_COLORS: Record<string,string> = { 'Estudos':'#3B82F6','Treino':'#22C55E','Trabalho':'#6366F1','Vida Pessoal':'#F59E0B','Saúde':'#14B8A6','Igreja':'#EC4899','Outro':'#792BFF' };
const WEEK_DAYS = [
  { iso: 1, label: 'S', name: 'Seg' },
  { iso: 2, label: 'T', name: 'Ter' },
  { iso: 3, label: 'Q', name: 'Qua' },
  { iso: 4, label: 'Q', name: 'Qui' },
  { iso: 5, label: 'S', name: 'Sex' },
  { iso: 6, label: 'S', name: 'Sáb' },
  { iso: 7, label: 'D', name: 'Dom' },
];

function getTabFromHash(): TabId { const h = window.location.hash.replace('#',''); return (VALID_TABS.includes(h as TabId) ? h : 'inicio') as TabId; }
function normalizeApiUrl(v: string) { return v.trim().replace(/\/+$/, ''); }
function defaultApiUrl() {
  const envUrl = import.meta.env.VITE_API_URL as string | undefined;
  if (envUrl) return normalizeApiUrl(envUrl);
  if (typeof window !== 'undefined' && !window.location.hostname.includes('localhost')) return 'https://lumi-backend-gd4y.onrender.com';
  return 'http://localhost:8080';
}
function readStoredJson<T>(key: string): T | null { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : null; } catch { return null; } }
function pad(n:number){ return String(n).padStart(2,'0'); }
function toDateInputValue(d:Date){ return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function startOfWeek(date:Date){ const d=new Date(date); const day=d.getDay(); const diff=(day===0?-6:1)-day; d.setDate(d.getDate()+diff); d.setHours(0,0,0,0); return d; }
function addDays(date:Date,days:number){ const d=new Date(date); d.setDate(d.getDate()+days); return d; }
function sameDay(a:Date,b:Date){ return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate(); }
function monthLabel(date:Date){ return date.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}); }
function shortDay(date:Date){ return date.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.','').replace('-feira',''); }
function formatDateTime(v:string){ const d=new Date(v); if(Number.isNaN(d.getTime())) return v; return d.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}); }
function formatTime(v:string){ const d=new Date(v); if(Number.isNaN(d.getTime())) return ''; return d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}); }
function formatRange(start:string, end?:string|null){ const st=formatTime(start); if(!end) return st; const et=formatTime(end); return et ? `${st} - ${et}` : st; }
function hourOf(v:string){ const d=new Date(v); return Number.isNaN(d.getTime()) ? -1 : d.getHours(); }
function isoDayOf(date:Date){ const js = date.getDay(); return js === 0 ? 7 : js; }
function parseIsoDays(v?:string|null){ return (v||'').split(',').map(s=>Number(s.trim())).filter(n=>n>=1&&n<=7); }
function hasExcludedDate(r:Reminder, date:Date){ const key = toDateInputValue(date); return (r.excludedDates||'').split(',').map(s=>s.trim()).filter(Boolean).includes(key); }
function occursOnDate(r:Reminder, date:Date){
  const start = new Date(r.reminderTime); if (Number.isNaN(start.getTime())) return false;
  const dayStart = new Date(date.getFullYear(),date.getMonth(),date.getDate());
  const baseStart = new Date(start.getFullYear(),start.getMonth(),start.getDate());
  if (dayStart < baseStart) return false;
  if (hasExcludedDate(r, date)) return false;
  if (r.recurrenceUntil) { const until = new Date(r.recurrenceUntil + 'T23:59:59'); if (dayStart > until) return false; }
  if ((r.recurrenceType || 'none') === 'weekly') {
    const days = parseIsoDays(r.recurrenceDays);
    return (days.length ? days : [isoDayOf(start)]).includes(isoDayOf(date));
  }
  return sameDay(start, date);
}
function materializeForDate(r:Reminder, date:Date): DisplayItem {
  const start = new Date(r.reminderTime);
  const out: DisplayItem = { ...r };
  if (Number.isNaN(start.getTime())) return out;
  if ((r.recurrenceType || 'none') === 'weekly' && !sameDay(start, date)) {
    const occ = new Date(date.getFullYear(),date.getMonth(),date.getDate(),start.getHours(),start.getMinutes(),0,0);
    out.reminderTime = `${toDateInputValue(occ)}T${pad(occ.getHours())}:${pad(occ.getMinutes())}:00`;
    if (r.endTime) {
      const end = new Date(r.endTime);
      if (!Number.isNaN(end.getTime())) {
        const occEnd = new Date(date.getFullYear(),date.getMonth(),date.getDate(),end.getHours(),end.getMinutes(),0,0);
        out.endTime = `${toDateInputValue(occEnd)}T${pad(occEnd.getHours())}:${pad(occEnd.getMinutes())}:00`;
      }
    }
    out.occurrenceDate = toDateInputValue(date);
    out.isOccurrence = true;
    out.seriesId = r.id;
    out.completed = false;
  }
  return out;
}
function remindersForDate(list:Reminder[], date:Date): DisplayItem[] {
  return list.filter(r => occursOnDate(r, date)).map(r => materializeForDate(r, date)).sort((a,b)=>new Date(a.reminderTime).getTime()-new Date(b.reminderTime).getTime());
}
function hexToRgba(hex:string, alpha:number){ const m=/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex||''); if(!m) return `rgba(121,43,255,${alpha})`; return `rgba(${parseInt(m[1],16)},${parseInt(m[2],16)},${parseInt(m[3],16)},${alpha})`; }

export default function App(){
  const [loading,setLoading]=useState(true);
  const [activeTab,setActiveTab]=useState<TabId>(getTabFromHash());
  const [reminders,setReminders]=useState<Reminder[]>([]);
  const [isModalOpen,setIsModalOpen]=useState(false);
  const [mobileNavOpen,setMobileNavOpen]=useState(false);
  const [apiUrl,setApiUrl]=useState(normalizeApiUrl(localStorage.getItem('lumi_api_url') || defaultApiUrl()));
  const [token,setToken]=useState<string|null>(localStorage.getItem('lumi_token'));
  const [user,setUser]=useState<AuthUser|null>(readStoredJson<AuthUser>('lumi_user'));
  const [isCloudConnected,setIsCloudConnected]=useState(false);
  const [isLoadingReminders,setIsLoadingReminders]=useState(false);
  const [isSaving,setIsSaving]=useState(false);
  const [statusMessage,setStatusMessage]=useState<string|null>(null);
  const [statusKind,setStatusKind]=useState<'ok'|'error'|'info'>('info');
  const [notionStatus,setNotionStatus]=useState<{configured:boolean;message:string}|null>(null);
  const [isNotionSyncing,setIsNotionSyncing]=useState(false);
  const [authMode,setAuthMode]=useState<'login'|'register'>('login');
  const [authName,setAuthName]=useState(''); const [authEmail,setAuthEmail]=useState(''); const [authPassword,setAuthPassword]=useState('');
  const [isAuthLoading,setIsAuthLoading]=useState(false); const [authError,setAuthError]=useState<string|null>(null);
  const [title,setTitle]=useState(''); const [description,setDescription]=useState('');
  const [reminderDate,setReminderDate]=useState(()=>toDateInputValue(new Date()));
  const [reminderTime,setReminderTime]=useState('09:00');
  const [reminderEndTime,setReminderEndTime]=useState('10:00');
  const [editingId,setEditingId]=useState<number|null>(null);
  const [reminderColor,setReminderColor]=useState(COLOR_OPTIONS[0]);
  const [itemType,setItemType]=useState<ItemType>('reminder');
  const [category,setCategory]=useState('Vida Pessoal');
  const [isRecurring,setIsRecurring]=useState(false);
  const [recurrenceDays,setRecurrenceDays]=useState<number[]>([]);
  const [recurrenceUntil,setRecurrenceUntil]=useState('');
  const [editingOccurrenceDate,setEditingOccurrenceDate]=useState<string|null>(null);
  const [calendarMonth,setCalendarMonth]=useState(()=>{const d=new Date(); d.setDate(1); d.setHours(0,0,0,0); return d;});
  const [weekAnchor,setWeekAnchor]=useState(()=>new Date());
  const [selectedDate,setSelectedDate]=useState(()=>new Date());
  const [calendarView,setCalendarView]=useState<'month'|'week'|'day'>('week');
  const [searchQuery,setSearchQuery]=useState(''); const [showSearch,setShowSearch]=useState(false); const [showNotifications,setShowNotifications]=useState(false);
  const isTauri = typeof window !== 'undefined' && !!((window as any).__TAURI_INTERNALS__ || (window as any).__TAURI__);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : (isTauri ? 'granted' : 'unsupported'));
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() => localStorage.getItem('lumi_notifications_enabled') === '1');
  const [selectionMode,setSelectionMode]=useState(false);
  const [selectedIds,setSelectedIds]=useState<Set<number>>(new Set());
  const [bulkEditQueue,setBulkEditQueue]=useState<number[]>([]);

  // Tasks (CRUD real)
  const [tasks,setTasks]=useState<TaskItem[]>([]);
  const [isLoadingTasks,setIsLoadingTasks]=useState(false);
  const [taskTitle,setTaskTitle]=useState('');
  const [taskDescription,setTaskDescription]=useState('');
  const [taskDueDate,setTaskDueDate]=useState('');
  const [taskPriority,setTaskPriority]=useState<'low'|'medium'|'high'>('medium');
  const [taskCategory,setTaskCategory]=useState('Pessoal');
  const [taskColor,setTaskColor]=useState(COLOR_OPTIONS[1]);
  const [taskProjectId,setTaskProjectId]=useState<number | ''>('');
  const [editingTaskId,setEditingTaskId]=useState<number|null>(null);
  const [taskFilter,setTaskFilter]=useState<'all'|'open'|'done'>('all');

  // Projects (CRUD real)
  const [projects,setProjects]=useState<Project[]>([]);
  const [isLoadingProjects,setIsLoadingProjects]=useState(false);
  const [projectName,setProjectName]=useState('');
  const [projectDescription,setProjectDescription]=useState('');
  const [projectColor,setProjectColor]=useState(COLOR_OPTIONS[1]);
  const [editingProjectId,setEditingProjectId]=useState<number|null>(null);

  // Goals (CRUD real)
  const [goals,setGoals]=useState<GoalItem[]>([]);
  const [isLoadingGoals,setIsLoadingGoals]=useState(false);
  const [goalTitle,setGoalTitle]=useState('');
  const [goalDescription,setGoalDescription]=useState('');
  const [goalTargetValue,setGoalTargetValue]=useState('');
  const [goalCurrentValue,setGoalCurrentValue]=useState('0');
  const [goalUnit,setGoalUnit]=useState('');
  const [goalDeadline,setGoalDeadline]=useState('');
  const [goalColor,setGoalColor]=useState(COLOR_OPTIONS[2]);
  const [editingGoalId,setEditingGoalId]=useState<number|null>(null);

  // Notes (CRUD real)
  const [notes,setNotes]=useState<NoteItem[]>([]);
  const [isLoadingNotes,setIsLoadingNotes]=useState(false);
  const [noteTitle,setNoteTitle]=useState('');
  const [noteContent,setNoteContent]=useState('');
  const [noteColor,setNoteColor]=useState(COLOR_OPTIONS[0]);
  const [notePinned,setNotePinned]=useState(false);
  const [editingNoteId,setEditingNoteId]=useState<number|null>(null);
  const [noteSearch,setNoteSearch]=useState('');

  // Habits (CRUD real)
  const [habits,setHabits]=useState<HabitItem[]>([]);
  const [isLoadingHabits,setIsLoadingHabits]=useState(false);
  const [habitName,setHabitName]=useState('');
  const [habitDescription,setHabitDescription]=useState('');
  const [habitColor,setHabitColor]=useState('#22C55E');
  const [editingHabitId,setEditingHabitId]=useState<number|null>(null);

  // Focus (CRUD real)
  const [focusSessions,setFocusSessions]=useState<FocusSessionItem[]>([]);
  const [isLoadingFocus,setIsLoadingFocus]=useState(false);
  const [focusTitle,setFocusTitle]=useState('');
  const [focusMinutes,setFocusMinutes]=useState('25');
  const [focusNotes,setFocusNotes]=useState('');
  const [activeFocusId,setActiveFocusId]=useState<number|null>(null);
  const [focusSecondsLeft,setFocusSecondsLeft]=useState(25*60);
  const [focusRunning,setFocusRunning]=useState(false);

  const focusSecondsLeftRef = useRef(25*60);
  useEffect(() => { focusSecondsLeftRef.current = focusSecondsLeft; }, [focusSecondsLeft]);

  // projects loaded from API

  const api = async (path:string, init:RequestInit={}) => {
    const headers = new Headers(init.headers || {});
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type','application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const res = await fetch(`${normalizeApiUrl(apiUrl)}${path}`, { ...init, headers });
    if (res.status === 401) {
      localStorage.removeItem('lumi_token'); localStorage.removeItem('lumi_user');
      setToken(null); setUser(null); setReminders([]);
      throw new Error('Sessão expirada. Faça login novamente.');
    }
    return res;
  };

  useEffect(()=>{ const onHash=()=>{ setActiveTab(getTabFromHash()); setMobileNavOpen(false); }; window.addEventListener('hashchange',onHash); return ()=>window.removeEventListener('hashchange',onHash); },[]);
  useEffect(()=>{ const t=setTimeout(()=>setLoading(false),700); return ()=>clearTimeout(t); },[]);
  useEffect(()=>{ const onDoc=(e:MouseEvent)=>{ const t=e.target as HTMLElement; if(!t.closest('[data-search-root]')) setShowSearch(false); if(!t.closest('[data-notif-root]')) setShowNotifications(false); }; document.addEventListener('mousedown',onDoc); return ()=>document.removeEventListener('mousedown',onDoc); },[]);

  const changeTab = (tabId:TabId)=>{ setActiveTab(tabId); window.location.hash = tabId; setMobileNavOpen(false); };
  const setStatus = (kind:'ok'|'error'|'info', message:string|null)=>{ setStatusKind(kind); setStatusMessage(message); };
  const saveSession = (nextToken:string,nextUser:AuthUser)=>{ localStorage.setItem('lumi_token',nextToken); localStorage.setItem('lumi_user',JSON.stringify(nextUser)); setToken(nextToken); setUser(nextUser); };
  const logout = ()=>{ localStorage.removeItem('lumi_token'); localStorage.removeItem('lumi_user'); setToken(null); setUser(null); setReminders([]); setTasks([]); setProjects([]); setGoals([]); setNotes([]); setHabits([]); setFocusSessions([]); setActiveFocusId(null); setFocusRunning(false); setIsCloudConnected(false); setStatus('info','Você saiu da conta.'); };

  const fetchNotionStatus = async ()=>{ try{ const r=await fetch(`${normalizeApiUrl(apiUrl)}/api/integrations/notion/status`); if(!r.ok) return; const d=await r.json(); setNotionStatus({configured: !!d.configured, message:String(d.message||'')}); } catch { /* optional */ } };

  const fetchTasks = async (silent=false)=>{
    if(!token){ setTasks([]); setIsLoadingTasks(false); return; }
    if(!silent) setIsLoadingTasks(true);
    try{
      const r = await api('/api/tasks');
      if(!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      setTasks(Array.isArray(data)?data:[]);
    } catch(error){
      if(!silent) { const msg = error instanceof Error ? error.message : 'Erro ao carregar tarefas.'; setStatus('error', msg); }
    } finally { if(!silent) setIsLoadingTasks(false); }
  };

  const fetchProjects = async (silent=false)=>{
    if(!token){ setProjects([]); setIsLoadingProjects(false); return; }
    if(!silent) setIsLoadingProjects(true);
    try{
      const r = await api('/api/projects');
      if(!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      setProjects(Array.isArray(data)?data:[]);
    } catch(error){
      if(!silent) { const msg = error instanceof Error ? error.message : 'Erro ao carregar projetos.'; setStatus('error', msg); }
    } finally { if(!silent) setIsLoadingProjects(false); }
  };

  const fetchGoals = async (silent=false)=>{
    if(!token){ setGoals([]); setIsLoadingGoals(false); return; }
    if(!silent) setIsLoadingGoals(true);
    try{
      const r = await api('/api/goals');
      if(!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      setGoals(Array.isArray(data)?data:[]);
    } catch(error){
      if(!silent) { const msg = error instanceof Error ? error.message : 'Erro ao carregar metas.'; setStatus('error', msg); }
    } finally { if(!silent) setIsLoadingGoals(false); }
  };

  const fetchNotes = async (silent=false)=>{
    if(!token){ setNotes([]); setIsLoadingNotes(false); return; }
    if(!silent) setIsLoadingNotes(true);
    try{
      const r = await api('/api/notes');
      if(!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      setNotes(Array.isArray(data)?data:[]);
    } catch(error){
      if(!silent) { const msg = error instanceof Error ? error.message : 'Erro ao carregar notas.'; setStatus('error', msg); }
    } finally { if(!silent) setIsLoadingNotes(false); }
  };

  const fetchHabits = async (silent=false)=>{
    if(!token){ setHabits([]); setIsLoadingHabits(false); return; }
    if(!silent) setIsLoadingHabits(true);
    try{
      const r = await api('/api/habits');
      if(!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      setHabits(Array.isArray(data)?data:[]);
    } catch(error){
      if(!silent) { const msg = error instanceof Error ? error.message : 'Erro ao carregar hábitos.'; setStatus('error', msg); }
    } finally { if(!silent) setIsLoadingHabits(false); }
  };

  const fetchFocusSessions = async (silent=false)=>{
    if(!token){ setFocusSessions([]); setIsLoadingFocus(false); return; }
    if(!silent) setIsLoadingFocus(true);
    try{
      const r = await api('/api/focus-sessions');
      if(!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      setFocusSessions(Array.isArray(data)?data:[]);
    } catch(error){
      if(!silent) { const msg = error instanceof Error ? error.message : 'Erro ao carregar sessões de foco.'; setStatus('error', msg); }
    } finally { if(!silent) setIsLoadingFocus(false); }
  };
  const syncNotionNow = async ()=>{
    if(!token){ setStatus('error','Faça login para sincronizar com o Notion.'); return; }
    setIsNotionSyncing(true);
    try {
      const r = await api('/api/integrations/notion/sync', { method:'POST' });
      const d = await r.json().catch(()=>({}));
      if(!r.ok) throw new Error(String(d?.message || `HTTP ${r.status}`));
      setNotionStatus(prev => ({ configured: !!d.configured, message: String(d.message || prev?.message || '') }));
      setStatus(d.failed ? 'error' : 'ok', String(d.message || 'Sincronização concluída.'));
      await fetchNotionStatus();
    } catch(e) {
      const msg = e instanceof Error ? e.message : 'Falha ao sincronizar com Notion.';
      setStatus('error', msg);
    } finally { setIsNotionSyncing(false); }
  };
  const fetchReminders = async (silent=false)=>{
    if(!token){ setReminders([]); setIsCloudConnected(false); setIsLoadingReminders(false); return; }
    if(!silent) setIsLoadingReminders(true);
    try{
      const r = await api('/api/reminders');
      if(!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      setReminders(Array.isArray(data)?data:[]);
      setIsCloudConnected(true);
      if(!silent) setStatus('ok','Sincronizado com o servidor.');
      void fetchNotionStatus();
      void fetchTasks(true);
      void fetchProjects(true);
      void fetchGoals(true);
      void fetchNotes(true);
      void fetchHabits(true);
      void fetchFocusSessions(true);
    } catch(error){
      const msg = error instanceof Error ? error.message : 'Erro ao conectar.';
      setIsCloudConnected(false);
      if(msg.includes('Sessão expirada')) setAuthError(msg);
      else if(!silent) setStatus('error','Não foi possível conectar ao servidor. Verifique a URL da API e seu login.');
    } finally { if(!silent) setIsLoadingReminders(false); }
  };

  useEffect(()=>{ void fetchNotionStatus(); },[apiUrl]);
  useEffect(()=>{ if(!token) { setTasks([]); setProjects([]); setGoals([]); setNotes([]); setHabits([]); setFocusSessions([]); return; } void fetchReminders(); void fetchTasks(); void fetchProjects(); void fetchGoals(); void fetchNotes(); void fetchHabits(); void fetchFocusSessions(); const i=setInterval(()=>{ void fetchReminders(true); },15000); return ()=>clearInterval(i); /* eslint-disable-next-line react-hooks/exhaustive-deps */ },[apiUrl,token]);
  useEffect(()=>{ const validate=async()=>{ if(!token) return; try{ const r=await api('/api/auth/me'); if(!r.ok) throw new Error('unauthorized'); const me=(await r.json()) as AuthUser; setUser(me); localStorage.setItem('lumi_user', JSON.stringify(me)); } catch { /* api() handles 401 */ } }; void validate(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ },[]);

  const notifyNow = async (titleText: string, body: string) => {
    try {
      // Desktop (Tauri): native notification
      const sentNative = await sendTauriNotification(titleText, body);
      if (sentNative) return;
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      // Prefer service worker notification (works better for PWA)
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (reg) {
        await reg.showNotification(titleText, { body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: titleText + body, renotify: false });
      } else {
        new Notification(titleText, { body, icon: '/icons/icon-192.png' });
      }
    } catch (e) { console.warn('Notification failed', e); }
  };

  const requestNotificationPermission = async () => {
    if (isTauri) {
      localStorage.setItem('lumi_notifications_enabled', '1');
      setNotificationsEnabled(true);
      setNotificationPermission('granted');
      setStatus('ok', 'Notificações ativadas (desktop).');
      await notifyNow('Lumi', 'Notificações ativadas com sucesso.');
      return;
    }
    if (!('Notification' in window)) { setNotificationPermission('unsupported'); setStatus('error', 'Notificações não são suportadas neste dispositivo/navegador.'); return; }
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      localStorage.setItem('lumi_notifications_enabled', '1');
      setNotificationsEnabled(true);
      setStatus('ok', 'Notificações ativadas.');
      await notifyNow('Lumi', 'Notificações ativadas com sucesso.');
    } else {
      localStorage.setItem('lumi_notifications_enabled', '0');
      setNotificationsEnabled(false);
      setStatus('error', 'Permissão de notificação não concedida.');
    }
  };

  const testNotification = async () => {
    if (isTauri) {
      await notifyNow('Lumi', 'Teste de notificação funcionando ✅');
      setStatus('ok', 'Notificação de teste enviada (desktop).');
      return;
    }
    if (!('Notification' in window)) { setStatus('error', 'Notificações não suportadas neste navegador.'); return; }
    if (Notification.permission !== 'granted') { await requestNotificationPermission(); return; }
    await notifyNow('Lumi', 'Teste de notificação funcionando ✅');
    setStatus('ok', 'Notificação de teste enviada.');
  };

  useEffect(() => {
    if (!notificationsEnabled || notificationPermission !== 'granted') return;
    const seenKey = 'lumi_notified_keys';
    const readSeen = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(seenKey) || '{}'); } catch { return {}; } };
    const writeSeen = (v: Record<string, number>) => localStorage.setItem(seenKey, JSON.stringify(v));
    const check = () => {
      const now = Date.now();
      const seen = readSeen();
      // cleanup old keys
      for (const k of Object.keys(seen)) { if (now - seen[k] > 7*24*60*60*1000) delete seen[k]; }
      const windowMs = 2 * 60 * 1000; // notify when within 2 minutes
      for (let i=0;i<14;i++) {
        const d = addDays(new Date(), i);
        for (const item of remindersForDate(reminders, d)) {
          if (item.completed) continue;
          const t = new Date(item.reminderTime).getTime();
          if (Number.isNaN(t)) continue;
          const diff = t - now;
          if (diff <= windowMs && diff >= -60000) { // due now or within 2 min, or just passed 1 min
            const key = `${item.seriesId ?? item.id ?? item.title}|${item.reminderTime}`;
            if (seen[key]) continue;
            const label = item.type === 'event' ? 'Evento' : 'Lembrete';
            const when = formatTime(item.reminderTime);
            void notifyNow(`${label}: ${item.title}`, `${when}${item.category ? ' • ' + item.category : ''}${item.description ? ' — ' + item.description : ''}`);
            seen[key] = now;
          }
        }
      }
      writeSeen(seen);
    };
    check();
    const id = setInterval(check, 30000);
    return () => clearInterval(id);
  }, [notificationsEnabled, notificationPermission, reminders]);


  const resetTaskForm = () => { setEditingTaskId(null); setTaskTitle(''); setTaskDescription(''); setTaskDueDate(''); setTaskPriority('medium'); setTaskCategory('Pessoal'); setTaskColor(COLOR_OPTIONS[1]); setTaskProjectId(''); };
  const openEditTask = (t: TaskItem) => { setEditingTaskId(t.id ?? null); setTaskTitle(t.title || ''); setTaskDescription(t.description || ''); setTaskDueDate(t.dueDate || ''); setTaskPriority((t.priority as any) || 'medium'); setTaskCategory(t.category || 'Pessoal'); setTaskColor(t.color || COLOR_OPTIONS[1]); setTaskProjectId((t.projectId as any) ?? ''); };
  const saveTask = async () => {
    if (!taskTitle.trim()) { setStatus('error','Informe o título da tarefa.'); return; }
    if (!token) { setStatus('error','Faça login para salvar tarefas.'); return; }
    const payload = {
      title: taskTitle.trim(),
      description: taskDescription.trim() || null,
      completed: editingTaskId ? (tasks.find(x=>x.id===editingTaskId)?.completed ?? false) : false,
      dueDate: taskDueDate || null,
      priority: taskPriority,
      category: taskCategory || null,
      color: taskColor || null,
      projectId: taskProjectId === '' ? null : Number(taskProjectId),
    };
    try {
      const isEdit = !!editingTaskId;
      const r = await api(isEdit ? `/api/tasks/${editingTaskId}` : '/api/tasks', { method: isEdit ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      const d = await r.json().catch(()=> ({}));
      if (!r.ok) throw new Error(String((d && d.message) || `HTTP ${r.status}`));
      setStatus('ok', isEdit ? 'Tarefa atualizada.' : 'Tarefa criada.');
      resetTaskForm();
      await fetchTasks(true);
      await fetchProjects(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao salvar tarefa.'); }
  };
  const toggleTaskComplete = async (t: TaskItem) => {
    if (!t.id) return;
    try {
      const r = await api(`/api/tasks/${t.id}/complete`, { method:'PATCH', body: JSON.stringify({ completed: !t.completed }) });
      const d = await r.json().catch(()=> ({}));
      if (!r.ok) throw new Error(String((d && d.message) || `HTTP ${r.status}`));
      setStatus('ok', !t.completed ? 'Tarefa concluída.' : 'Tarefa reaberta.');
      await fetchTasks(true);
      await fetchProjects(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao atualizar tarefa.'); }
  };
  const deleteTask = async (t: TaskItem) => {
    if (!t.id) return;
    if (!confirm('Excluir esta tarefa?')) return;
    try {
      const r = await api(`/api/tasks/${t.id}`, { method:'DELETE' });
      if (!r.ok && r.status !== 204) throw new Error(`HTTP ${r.status}`);
      setStatus('ok','Tarefa excluída.');
      if (editingTaskId === t.id) resetTaskForm();
      await fetchTasks(true);
      await fetchProjects(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao excluir tarefa.'); }
  };

  const resetProjectForm = () => { setEditingProjectId(null); setProjectName(''); setProjectDescription(''); setProjectColor(COLOR_OPTIONS[1]); };
  const openEditProject = (p: Project) => { setEditingProjectId(p.id ?? null); setProjectName(p.name || ''); setProjectDescription(p.description || ''); setProjectColor(p.color || COLOR_OPTIONS[1]); };
  const saveProject = async () => {
    if (!projectName.trim()) { setStatus('error','Informe o nome do projeto.'); return; }
    if (!token) { setStatus('error','Faça login para salvar projetos.'); return; }
    const payload = { name: projectName.trim(), description: projectDescription.trim() || null, color: projectColor, status: 'active' };
    try {
      const isEdit = !!editingProjectId;
      const r = await api(isEdit ? `/api/projects/${editingProjectId}` : '/api/projects', { method: isEdit ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      const d = await r.json().catch(()=> ({}));
      if (!r.ok) throw new Error(String((d && d.message) || `HTTP ${r.status}`));
      setStatus('ok', isEdit ? 'Projeto atualizado.' : 'Projeto criado.');
      resetProjectForm();
      await fetchProjects(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao salvar projeto.'); }
  };
  const deleteProject = async (p: Project) => {
    if (!p.id) return;
    if (!confirm('Excluir este projeto? As tarefas vinculadas vão continuar existindo (sem projeto).')) return;
    try {
      const r = await api(`/api/projects/${p.id}`, { method:'DELETE' });
      if (!r.ok && r.status !== 204) throw new Error(`HTTP ${r.status}`);
      setStatus('ok','Projeto excluído.');
      if (editingProjectId === p.id) resetProjectForm();
      await fetchProjects(true); await fetchTasks(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao excluir projeto.'); }
  };

  const resetGoalForm = () => { setEditingGoalId(null); setGoalTitle(''); setGoalDescription(''); setGoalTargetValue(''); setGoalCurrentValue('0'); setGoalUnit(''); setGoalDeadline(''); setGoalColor(COLOR_OPTIONS[2]); };
  const openEditGoal = (g: GoalItem) => { setEditingGoalId(g.id ?? null); setGoalTitle(g.title || ''); setGoalDescription(g.description || ''); setGoalTargetValue(g.targetValue != null ? String(g.targetValue) : ''); setGoalCurrentValue(String(g.currentValue ?? 0)); setGoalUnit(g.unit || ''); setGoalDeadline(g.deadline || ''); setGoalColor(g.color || COLOR_OPTIONS[2]); };
  const saveGoal = async () => {
    if (!goalTitle.trim()) { setStatus('error','Informe o título da meta.'); return; }
    if (!token) { setStatus('error','Faça login para salvar metas.'); return; }
    const targetValue = goalTargetValue.trim() === '' ? null : Number(goalTargetValue);
    const currentValue = goalCurrentValue.trim() === '' ? 0 : Number(goalCurrentValue);
    if ((targetValue != null && Number.isNaN(targetValue)) || Number.isNaN(currentValue)) { setStatus('error','Valores numéricos inválidos na meta.'); return; }
    const payload = { title: goalTitle.trim(), description: goalDescription.trim() || null, targetValue, currentValue, unit: goalUnit.trim() || null, deadline: goalDeadline || null, color: goalColor, completed: editingGoalId ? (goals.find(x=>x.id===editingGoalId)?.completed ?? false) : false };
    try {
      const isEdit = !!editingGoalId;
      const r = await api(isEdit ? `/api/goals/${editingGoalId}` : '/api/goals', { method: isEdit ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      const d = await r.json().catch(()=> ({}));
      if (!r.ok) throw new Error(String((d && d.message) || `HTTP ${r.status}`));
      setStatus('ok', isEdit ? 'Meta atualizada.' : 'Meta criada.');
      resetGoalForm();
      await fetchGoals(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao salvar meta.'); }
  };
  const toggleGoalComplete = async (g: GoalItem) => {
    if (!g.id) return;
    try {
      const r = await api(`/api/goals/${g.id}/complete`, { method:'PATCH', body: JSON.stringify({ completed: !g.completed }) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await fetchGoals(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao atualizar meta.'); }
  };
  const deleteGoal = async (g: GoalItem) => {
    if (!g.id) return;
    if (!confirm('Excluir esta meta?')) return;
    try {
      const r = await api(`/api/goals/${g.id}`, { method:'DELETE' });
      if (!r.ok && r.status !== 204) throw new Error(`HTTP ${r.status}`);
      setStatus('ok','Meta excluída.');
      if (editingGoalId === g.id) resetGoalForm();
      await fetchGoals(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao excluir meta.'); }
  };

  const resetNoteForm = () => { setEditingNoteId(null); setNoteTitle(''); setNoteContent(''); setNoteColor(COLOR_OPTIONS[0]); setNotePinned(false); };
  const openEditNote = (n: NoteItem) => { setEditingNoteId(n.id ?? null); setNoteTitle(n.title || ''); setNoteContent(n.content || ''); setNoteColor(n.color || COLOR_OPTIONS[0]); setNotePinned(!!n.pinned); };
  const saveNote = async () => {
    if (!noteTitle.trim()) { setStatus('error','Informe o título da nota.'); return; }
    if (!token) { setStatus('error','Faça login para salvar notas.'); return; }
    const payload = { title: noteTitle.trim(), content: noteContent.trim() || null, color: noteColor, pinned: notePinned };
    try {
      const isEdit = !!editingNoteId;
      const r = await api(isEdit ? `/api/notes/${editingNoteId}` : '/api/notes', { method: isEdit ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      const d = await r.json().catch(()=> ({}));
      if (!r.ok) throw new Error(String((d && d.message) || `HTTP ${r.status}`));
      setStatus('ok', isEdit ? 'Nota atualizada.' : 'Nota criada.');
      resetNoteForm();
      await fetchNotes(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao salvar nota.'); }
  };
  const deleteNote = async (n: NoteItem) => {
    if (!n.id) return;
    if (!confirm('Excluir esta nota?')) return;
    try {
      const r = await api(`/api/notes/${n.id}`, { method:'DELETE' });
      if (!r.ok && r.status !== 204) throw new Error(`HTTP ${r.status}`);
      setStatus('ok','Nota excluída.');
      if (editingNoteId === n.id) resetNoteForm();
      await fetchNotes(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao excluir nota.'); }
  };
  const toggleNotePinned = async (n: NoteItem) => {
    if (!n.id) return;
    try {
      const r = await api(`/api/notes/${n.id}`, { method:'PUT', body: JSON.stringify({ title: n.title, content: n.content ?? null, color: n.color ?? '#792BFF', pinned: !n.pinned }) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await fetchNotes(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao atualizar nota.'); }
  };

  const resetHabitForm = () => { setEditingHabitId(null); setHabitName(''); setHabitDescription(''); setHabitColor('#22C55E'); };
  const openEditHabit = (h: HabitItem) => { setEditingHabitId(h.id ?? null); setHabitName(h.name || ''); setHabitDescription(h.description || ''); setHabitColor(h.color || '#22C55E'); };
  const saveHabit = async () => {
    if (!habitName.trim()) { setStatus('error','Informe o nome do hábito.'); return; }
    if (!token) { setStatus('error','Faça login para salvar hábitos.'); return; }
    const payload = { name: habitName.trim(), description: habitDescription.trim() || null, color: habitColor, active: true };
    try {
      const isEdit = !!editingHabitId;
      const r = await api(isEdit ? `/api/habits/${editingHabitId}` : '/api/habits', { method: isEdit ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      const d = await r.json().catch(()=> ({}));
      if (!r.ok) throw new Error(String((d && d.message) || `HTTP ${r.status}`));
      setStatus('ok', isEdit ? 'Hábito atualizado.' : 'Hábito criado.');
      resetHabitForm();
      await fetchHabits(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao salvar hábito.'); }
  };
  const toggleHabitToday = async (h: HabitItem) => {
    if (!h.id) return;
    try {
      const r = await api(`/api/habits/${h.id}/toggle?date=${toDateInputValue(new Date())}`, { method:'POST' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await fetchHabits(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao marcar hábito.'); }
  };
  const deleteHabit = async (h: HabitItem) => {
    if (!h.id) return;
    if (!confirm('Excluir este hábito? O histórico também será removido.')) return;
    try {
      const r = await api(`/api/habits/${h.id}`, { method:'DELETE' });
      if (!r.ok && r.status !== 204) throw new Error(`HTTP ${r.status}`);
      setStatus('ok','Hábito excluído.');
      if (editingHabitId === h.id) resetHabitForm();
      await fetchHabits(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao excluir hábito.'); }
  };

  const startFocusSession = async () => {
    if (!token) { setStatus('error','Faça login para iniciar foco.'); return; }
    const planned = Math.max(1, parseInt(focusMinutes || '25', 10) || 25);
    const now = new Date().toISOString();
    const payload = { title: focusTitle.trim() || null, plannedMinutes: planned, actualMinutes: 0, startedAt: now, endedAt: null, completed: false, notes: focusNotes.trim() || null };
    try {
      const r = await api('/api/focus-sessions', { method:'POST', body: JSON.stringify(payload) });
      const d = await r.json().catch(()=> ({}));
      if (!r.ok) throw new Error(String((d && d.message) || `HTTP ${r.status}`));
      setActiveFocusId(d.id ?? null);
      setFocusSecondsLeft(planned * 60);
      setFocusRunning(true);
      setStatus('ok','Sessão de foco iniciada.');
      await fetchFocusSessions(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao iniciar foco.'); }
  };

  const finishFocusSession = async (completed:boolean, sessionIdOverride?: number, secondsLeftOverride?: number) => {
    const sessionId = sessionIdOverride ?? activeFocusId;
    if (!sessionId) return;
    const current = focusSessions.find(s => s.id === sessionId);
    const planned = current?.plannedMinutes ?? (Math.max(1, parseInt(focusMinutes || '25', 10) || 25));
    const secondsLeft = secondsLeftOverride ?? focusSecondsLeftRef.current;
    const elapsed = Math.max(0, Math.round((planned * 60 - secondsLeft) / 60));
    const payload = {
      title: current?.title ?? (focusTitle.trim() || null),
      plannedMinutes: planned,
      actualMinutes: completed ? planned : Math.min(planned, elapsed),
      startedAt: current?.startedAt ?? null,
      endedAt: new Date().toISOString(),
      completed,
      notes: current?.notes ?? (focusNotes.trim() || null),
    };
    try {
      const r = await api(`/api/focus-sessions/${sessionId}`, { method:'PUT', body: JSON.stringify(payload) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setFocusRunning(false);
      setActiveFocusId(null);
      setFocusSecondsLeft((Math.max(1, parseInt(focusMinutes || '25', 10) || 25)) * 60);
      setStatus('ok', completed ? 'Sessão de foco concluída.' : 'Sessão de foco encerrada.');
      await fetchFocusSessions(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao salvar sessão de foco.'); }
  };

  const deleteFocusSession = async (s: FocusSessionItem) => {
    if (!s.id) return;
    if (!confirm('Excluir esta sessão de foco?')) return;
    try {
      const r = await api(`/api/focus-sessions/${s.id}`, { method:'DELETE' });
      if (!r.ok && r.status !== 204) throw new Error(`HTTP ${r.status}`);
      if (activeFocusId === s.id) { setActiveFocusId(null); setFocusRunning(false); }
      await fetchFocusSessions(true);
    } catch (e) { setStatus('error', e instanceof Error ? e.message : 'Erro ao excluir sessão.'); }
  };

  useEffect(() => {
    if (!focusRunning || !activeFocusId) return;
    const sessionId = activeFocusId;
    const id = window.setInterval(() => {
      setFocusSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setFocusRunning(false);
          void finishFocusSession(true, sessionId, 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRunning, activeFocusId]);
  const handleAuth = async (e:React.FormEvent)=>{
    e.preventDefault(); setAuthError(null); setIsAuthLoading(true);
    try{
      const endpoint = authMode==='register' ? '/api/auth/register' : '/api/auth/login';
      const payload = authMode==='register' ? {name:authName.trim(), email:authEmail.trim(), password:authPassword} : {email:authEmail.trim(), password:authPassword};
      const res = await fetch(`${normalizeApiUrl(apiUrl)}${endpoint}`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      const data = await res.json().catch(()=>({}));
      if(!res.ok) throw new Error(String((data && (data.message || data.error)) || 'Falha na autenticação.'));
      const auth = data as AuthResponse;
      saveSession(auth.token, auth.user); setAuthPassword(''); setStatus('ok', authMode==='register' ? 'Conta criada com sucesso.' : 'Login realizado com sucesso.');
    } catch(error){
      const msg = error instanceof Error ? error.message : 'Falha na autenticação.';
      if (msg.toLowerCase().includes('failed to fetch')) {
        setAuthError('Não foi possível conectar à API. Verifique se o backend está online e se a URL da API/CORS está correta.');
      } else {
        setAuthError(msg);
      }
    }
    finally { setIsAuthLoading(false); }
  };

  const openNewReminder = (date?:Date, presetType:ItemType='reminder')=>{
    const d = date || selectedDate || new Date();
    setReminderDate(toDateInputValue(d)); setReminderTime('09:00'); setReminderEndTime('10:00'); setTitle(''); setDescription('');
    setItemType(presetType); setCategory('Vida Pessoal'); setReminderColor(CATEGORY_COLORS['Vida Pessoal'] || COLOR_OPTIONS[0]);
    setEditingId(null); setEditingOccurrenceDate(null);
    setIsRecurring(false); setRecurrenceDays([isoDayOf(d)]); setRecurrenceUntil('');
    setIsModalOpen(true);
  };

  const openEditItem = (r: DisplayItem) => {
    const base = r.isOccurrence ? reminders.find(x => x.id === (r.seriesId ?? r.id)) || r : r;
    const d = new Date(r.reminderTime);
    setEditingId(base.id ?? null);
    setEditingOccurrenceDate(r.isOccurrence ? (r.occurrenceDate || toDateInputValue(d)) : null);
    setTitle(base.title || '');
    setDescription(base.description || '');
    setItemType((base.type as ItemType) || 'reminder');
    setCategory(base.category || 'Vida Pessoal');
    setReminderColor(base.color || CATEGORY_COLORS[base.category || 'Vida Pessoal'] || COLOR_OPTIONS[0]);
    if (!Number.isNaN(d.getTime())) {
      setReminderDate(toDateInputValue(d));
      setReminderTime(`${pad(d.getHours())}:${pad(d.getMinutes())}`);
    }
    const endSource = r.endTime || base.endTime;
    if (endSource) {
      const ed = new Date(endSource);
      if (!Number.isNaN(ed.getTime())) setReminderEndTime(`${pad(ed.getHours())}:${pad(ed.getMinutes())}`);
      else setReminderEndTime('');
    } else {
      const end = new Date(d.getTime() + 60*60*1000);
      if (!Number.isNaN(end.getTime())) setReminderEndTime(`${pad(end.getHours())}:${pad(end.getMinutes())}`);
      else setReminderEndTime('');
    }
    const recType = (base.recurrenceType as RecurrenceType) || 'none';
    setIsRecurring(recType === 'weekly');
    const days = parseIsoDays(base.recurrenceDays);
    setRecurrenceDays(days.length ? days : [isoDayOf(new Date(base.reminderTime))]);
    setRecurrenceUntil(base.recurrenceUntil || '');
    setIsModalOpen(true);
  };

  const handleCreateReminder = async (e:React.FormEvent)=>{
    e.preventDefault(); setStatusMessage(null);
    const trimmedTitle = title.trim();
    if(!trimmedTitle){ setStatus('error','O título é obrigatório.'); return; }
    if(!reminderDate || !reminderTime){ setStatus('error','Data e horário são obrigatórios.'); return; }
    const selectedDays = (recurrenceDays.length ? recurrenceDays : [isoDayOf(new Date(reminderDate + 'T00:00:00'))]).sort((a,b)=>a-b);
    const payload: any = {
      title: trimmedTitle,
      description: description.trim(),
      reminderTime: `${reminderDate}T${reminderTime}:00`,
      endTime: reminderEndTime ? `${reminderDate}T${reminderEndTime}:00` : null,
      completed: editingId ? (reminders.find(r=>r.id===editingId)?.completed ?? false) : false,
      color: reminderColor,
      type: itemType,
      category,
      recurrenceType: isRecurring ? 'weekly' : 'none',
      recurrenceDays: isRecurring ? selectedDays.join(',') : null,
      recurrenceUntil: isRecurring && recurrenceUntil ? recurrenceUntil : null,
      excludedDates: editingId ? (reminders.find(r=>r.id===editingId)?.excludedDates ?? null) : null,
    };
    setIsSaving(true);
    try{
      const isEdit = !!editingId;
      const response = await api(isEdit ? `/api/reminders/${editingId}` : '/api/reminders', { method: isEdit ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      if(!response.ok){ const msg = await response.text(); throw new Error(msg || `HTTP ${response.status}`); }
      await response.json();
      setTitle(''); setDescription(''); setIsModalOpen(false); setEditingId(null); setEditingOccurrenceDate(null);
      setStatus('ok', isEdit ? 'Item atualizado.' : (itemType==='event' ? 'Evento salvo no servidor.' : 'Lembrete salvo no servidor.'));
      await fetchReminders(true);
      if (bulkEditQueue.length > 0) {
        const [nextId, ...rest] = bulkEditQueue;
        setBulkEditQueue(rest);
        const next = (await (async()=>{ try{ const rr=await api('/api/reminders'); if(rr.ok) return await rr.json(); }catch{} return null; })()) as Reminder[] | null;
        const list = Array.isArray(next) ? next : reminders;
        const item = list.find((r:any)=>r.id===nextId);
        if (item) { setTimeout(()=>openEditItem(item as DisplayItem), 150); }
      }
    } catch(error){ const msg = error instanceof Error ? error.message : 'Falha ao salvar.'; setStatus('error', msg.includes('Sessão expirada') ? msg : 'Falha ao salvar no servidor. Nada foi marcado como salvo.'); }
    finally { setIsSaving(false); }
  };

  const skipOccurrence = async (r: DisplayItem) => {
    const seriesId = r.seriesId ?? r.id;
    const occDate = r.occurrenceDate || toDateInputValue(new Date(r.reminderTime));
    if (!seriesId || !occDate) return;
    const base = reminders.find(x => x.id === seriesId);
    if (!base) return;
    const set = new Set((base.excludedDates || '').split(',').map(s=>s.trim()).filter(Boolean));
    set.add(occDate);
    try {
      const response = await api(`/api/reminders/${seriesId}`, { method:'PUT', body: JSON.stringify({ ...base, excludedDates: Array.from(set).sort().join(',') }) });
      if (!response.ok) throw new Error(await response.text() || `HTTP ${response.status}`);
      await fetchReminders(true);
      setIsModalOpen(false); setEditingId(null); setEditingOccurrenceDate(null);
      setStatus('ok', 'Este dia foi removido da recorrência.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Falha ao atualizar recorrência.';
      setStatus('error', msg);
    }
  };

  const toggleSelection = (id?:number) => {
    if(!id) return;
    setSelectedIds(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };
  const clearSelection = () => { setSelectedIds(new Set()); setSelectionMode(false); setBulkEditQueue([]); };
  const selectAllVisible = (items: DisplayItem[]) => {
    const ids = items.map(i=>i.id).filter((v):v is number => typeof v === 'number');
    setSelectedIds(new Set(ids));
  };
  const bulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if(ids.length===0) return;
    if(!confirm(`Excluir ${ids.length} item(ns)? Essa ação não pode ser desfeita.`)) return;
    const before = reminders;
    setReminders(prev => prev.filter(r => !r.id || !selectedIds.has(r.id)));
    let ok = 0; let fail = 0;
    for (const id of ids) {
      try { const r = await api(`/api/reminders/${id}`, { method:'DELETE' }); if(!r.ok && r.status!==204) throw new Error(); ok++; }
      catch { fail++; }
    }
    if (fail>0) { setStatus('error', `${ok} excluído(s), ${fail} falharam. Recarregando lista.`); await fetchReminders(true); }
    else { setStatus('ok', `${ok} item(ns) excluído(s).`); }
    clearSelection();
  };
  const startBulkEdit = () => {
    const ids = Array.from(selectedIds);
    if(ids.length===0) return;
    setBulkEditQueue(ids.slice(1));
    const first = reminders.find(r=>r.id===ids[0]);
    if (first) { setSelectionMode(false); openEditItem(first as DisplayItem); }
  };

  const handleDelete = async (item?: DisplayItem | number)=>{
    if(item === undefined || item === null) return;
    if (typeof item === 'object') {
      if (item.isOccurrence && (item.seriesId ?? item.id)) { await skipOccurrence(item); return; }
      const id = item.id; if(!id) return;
      const previous = reminders; setReminders(prev=>prev.filter(r=>r.id!==id));
      try{ const r = await api(`/api/reminders/${id}`, { method:'DELETE' }); if(!r.ok && r.status!==204) throw new Error(`HTTP ${r.status}`); setStatus('ok','Item removido.'); }
      catch(error){ setReminders(previous); const msg = error instanceof Error ? error.message : ''; setStatus('error', msg.includes('Sessão expirada') ? msg : 'Não foi possível remover no servidor. A lista foi restaurada.'); }
      return;
    }
    const id = item;
    const previous = reminders; setReminders(prev=>prev.filter(r=>r.id!==id));
    try{ const r = await api(`/api/reminders/${id}`, { method:'DELETE' }); if(!r.ok && r.status!==204) throw new Error(`HTTP ${r.status}`); setStatus('ok','Item removido.'); }
    catch(error){ setReminders(previous); const msg = error instanceof Error ? error.message : ''; setStatus('error', msg.includes('Sessão expirada') ? msg : 'Não foi possível remover no servidor. A lista foi restaurada.'); }
  };

  const toggleComplete = async (item?: DisplayItem | number)=>{
    if(item === undefined || item === null) return;
    const obj = typeof item === 'object' ? item : reminders.find(r=>r.id===item);
    const id = typeof item === 'object' ? (item.seriesId ?? item.id) : item;
    if(!id) return;
    const current = reminders.find(r=>r.id===id); if(!current) return;
    // recurring occurrence: "concluir" hides only this day
    if (typeof item === 'object' && item.isOccurrence && item.occurrenceDate) {
      await skipOccurrence({ ...current, seriesId: id, occurrenceDate: item.occurrenceDate, isOccurrence: true });
      return;
    }
    const nextCompleted = !current.completed;
    setReminders(prev=>prev.map(r=>r.id===id?{...r,completed:nextCompleted}:r));
    try{
      const r = await api(`/api/reminders/${id}/complete`, { method:'PATCH', body: JSON.stringify({completed: nextCompleted}) });
      if(!r.ok) throw new Error(`HTTP ${r.status}`); const updated = await r.json();
      setReminders(prev=>prev.map(x=>x.id===id?{...x,...updated}:x));
    } catch(error){ setReminders(prev=>prev.map(r=>r.id===id?{...r,completed:!nextCompleted}:r)); const msg = error instanceof Error ? error.message : ''; setStatus('error', msg.includes('Sessão expirada') ? msg : 'Não foi possível atualizar no servidor.'); }
  };

  const remindersForDay = (date:Date): DisplayItem[] => remindersForDate(reminders, date);
  const selectedDayReminders = useMemo(()=>remindersForDay(selectedDate), [reminders,selectedDate]);
  const weekDays = useMemo(()=>{ const start=startOfWeek(weekAnchor); return Array.from({length:7},(_,i)=>addDays(start,i)); },[weekAnchor]);
  const monthGrid = useMemo(()=>{ const first=new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(),1); const start=startOfWeek(first); return Array.from({length:42},(_,i)=>addDays(start,i)); },[calendarMonth]);
  const upcoming = useMemo(() => {
    const out: DisplayItem[] = [];
    const now = new Date(); now.setHours(0,0,0,0);
    for (let i=0;i<30;i++){ const d=addDays(now,i); for(const r of remindersForDate(reminders,d)){ if(!r.completed) out.push(r); } }
    const seen = new Set<string>();
    return out.filter(r=>{ const k=(r.seriesId??r.id)+'|'+r.reminderTime; if(seen.has(k)) return false; seen.add(k); return true; })
      .sort((a,b)=>new Date(a.reminderTime).getTime()-new Date(b.reminderTime).getTime()).slice(0,8);
  }, [reminders]);
  const completedCount = reminders.filter(r=>r.completed).length;
  const searchResults = useMemo(()=>{ const q=searchQuery.trim().toLowerCase(); if(!q) return []; return reminders.filter(r => (r.title||'').toLowerCase().includes(q) || (r.description||'').toLowerCase().includes(q) || (r.category||'').toLowerCase().includes(q) || (r.type||'').toLowerCase().includes(q)).slice(0,8); },[searchQuery,reminders]);
  const notificationItems = useMemo(()=>{ const now=new Date(); return upcoming.filter(r=> new Date(r.reminderTime).getTime() >= now.getTime() - 24*60*60*1000).slice(0,8); },[upcoming]);
  const hours = Array.from({length:20},(_,i)=>i+4); // 04:00 até 23:00 (meia-noite)
  const calendarScrollRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (calendarView === 'week' || calendarView === 'day') {
      const el = calendarScrollRef.current;
      if (el) el.scrollTop = Math.max(0, (7 - 4) * 42); // posiciona perto de 07:00
    }
  }, [calendarView]);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-[#0B1020] flex flex-col items-center justify-center z-50">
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
      <div className="min-h-screen bg-[#0B1020] text-gray-100 flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(121,43,255,0.28),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.18),transparent_30%)]" />
        <div className="w-full max-w-md bg-[#121A2B]/95 backdrop-blur-xl border border-white/10 rounded-3xl p-6 sm:p-7 shadow-2xl relative">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-[#1a1630] border border-[#792BFF]/50 flex items-center justify-center shadow-[0_0_20px_rgba(121,43,255,0.25)]">
              <Sparkles className="w-5 h-5 text-[#A78BFA]" />
            </div>
            <div>
              <h1 className="text-white font-semibold text-xl">Lumi</h1>
              <p className="text-xs text-gray-400">Organize sua vida com calma e clareza.</p>
            </div>
          </div>
          <div className="flex gap-2 mb-4 bg-[#0D1526] p-1 rounded-xl border border-white/5">
            <button onClick={() => setAuthMode('login')} className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition ${authMode === 'login' ? 'bg-[#792BFF] text-white' : 'text-gray-400 hover:text-white'}`}>Entrar</button>
            <button onClick={() => setAuthMode('register')} className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition ${authMode === 'register' ? 'bg-[#792BFF] text-white' : 'text-gray-400 hover:text-white'}`}>Criar conta</button>
          </div>
          <form onSubmit={handleAuth} className="space-y-3">
            {authMode === 'register' && (
              <div>
                <label className="text-[11px] text-gray-400 block mb-1.5">Nome</label>
                <input value={authName} onChange={(e) => setAuthName(e.target.value)} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" placeholder="Seu nome" />
              </div>
            )}
            <div>
              <label className="text-[11px] text-gray-400 block mb-1.5">Email</label>
              <input type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} required className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" placeholder="voce@exemplo.com" />
            </div>
            <div>
              <label className="text-[11px] text-gray-400 block mb-1.5">Senha</label>
              <input type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} required minLength={6} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" placeholder="M?nimo 6 caracteres" />
            </div>
            {authError && <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2.5">{authError}</div>}
            <button type="submit" disabled={isAuthLoading} className="w-full py-3 rounded-xl bg-[#792BFF] hover:bg-[#6a22e6] text-white text-sm font-semibold disabled:opacity-60 transition shadow-[0_10px_30px_rgba(121,43,255,0.25)]">
              {isAuthLoading ? 'Aguarde...' : authMode === 'register' ? 'Criar conta' : 'Entrar'}
            </button>
          </form>
          <div className="mt-5 pt-4 border-t border-white/10">
            <label className="text-[11px] text-gray-400 block mb-1.5">URL da API (avan?ado)</label>
            <input value={apiUrl} onChange={(e) => { const v = e.target.value; setApiUrl(v); localStorage.setItem('lumi_api_url', normalizeApiUrl(v)); }} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-gray-300 focus:outline-none focus:border-[#792BFF]" placeholder="https://lumi-backend-gd4y.onrender.com" />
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
    { id: 'notas', label: 'Notas', icon: StickyNote },
    { id: 'habitos', label: 'Hábitos', icon: Flame },
    { id: 'foco', label: 'Foco', icon: Timer },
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
    <div className="min-h-screen bg-[#0B1020] text-gray-100 overflow-x-hidden">
      <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(circle_at_15%_15%,rgba(121,43,255,0.20),transparent_28%),radial-gradient(circle_at_80%_10%,rgba(59,130,246,0.12),transparent_25%)]" />
      {mobileNavOpen && <button aria-label="Fechar menu" onClick={() => setMobileNavOpen(false)} className="fixed inset-0 bg-black/50 z-40 lg:hidden" />}
      <aside className={`fixed top-0 left-0 h-full w-[260px] bg-[#121A2B]/95 backdrop-blur-xl border-r border-white/8 p-5 z-50 transform transition-transform duration-200 lg:translate-x-0 ${mobileNavOpen ? 'translate-x-0' : '-translate-x-full'} flex flex-col justify-between`}>
        <div className="flex items-center justify-between lg:hidden mb-2">
          <span className="text-sm text-gray-400">Menu</span>
          <button onClick={() => setMobileNavOpen(false)} className="p-2 rounded-xl hover:bg-white/5 text-gray-400"><X className="w-4 h-4" /></button>
        </div>
        <SidebarContent />
      </aside>

      <main className="lg:pl-[260px] relative z-10">
        <header className="sticky top-0 z-30 border-b border-white/8 bg-[#0B1020]/80 backdrop-blur-xl">
          <div className="px-4 sm:px-6 lg:px-8 py-4 flex items-center gap-3 justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <button onClick={() => setMobileNavOpen(true)} className="lg:hidden w-10 h-10 rounded-xl border border-white/10 bg-white/[0.03] flex items-center justify-center text-gray-300"><Menu className="w-4 h-4" /></button>
              <div className="hidden sm:block min-w-0">
                <p className="text-xs text-purple-300/80 font-medium">Lumi</p>
                <h2 className="text-base sm:text-lg font-semibold text-white truncate">{activeTab === 'inicio' ? 'Visão geral' : navItems.find(n=>n.id===activeTab)?.label}</h2>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 flex-1 justify-end">
              <div className="relative hidden md:block w-full max-w-[420px]" data-search-root>
                <div className="flex items-center gap-2 bg-[#121A2B] border border-white/10 rounded-2xl px-3 py-2.5 text-gray-400">
                  <Search className="w-4 h-4" />
                  <input value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setShowSearch(true); }} onFocus={() => setShowSearch(true)} className="bg-transparent text-sm text-gray-200 placeholder:text-gray-500 focus:outline-none w-full" placeholder="Pesquisar eventos, tarefas..." />
                </div>
                {showSearch && searchQuery.trim() && (
                  <div className="absolute top-full mt-2 left-0 right-0 bg-[#121A2B] border border-white/10 rounded-2xl shadow-2xl p-2 z-40">
                    {searchResults.length === 0 ? (
                      <p className="text-sm text-gray-400 px-3 py-3">Nenhum resultado para "{searchQuery}".</p>
                    ) : searchResults.map((r) => (
                      <button key={(r.id ?? r.title) + r.reminderTime} onClick={() => { const d = new Date(r.reminderTime); if (!Number.isNaN(d.getTime())) { setSelectedDate(d); setWeekAnchor(d); setCalendarMonth(new Date(d.getFullYear(), d.getMonth(), 1)); } changeTab('calendario'); setShowSearch(false); }} className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/[0.04] flex items-center gap-3">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: r.color || '#792BFF' }} />
                        <div className="min-w-0">
                          <p className="text-sm text-white truncate">{r.title}</p>
                          <p className="text-[11px] text-gray-400 truncate">{(r.category || 'Geral')} ? {formatDateTime(r.reminderTime)}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative" data-notif-root>
                <button onClick={() => { setShowNotifications(v => !v); setShowSearch(false); }} className="w-10 h-10 rounded-xl bg-[#121A2B] border border-white/10 flex items-center justify-center text-gray-400 hover:text-white relative">
                  <Bell className="w-4 h-4" />
                  {notificationItems.length > 0 && <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#A78BFA]" />}
                </button>
                {showNotifications && (
                  <div className="absolute top-full mt-2 right-0 w-[320px] max-w-[calc(100vw-2rem)] bg-[#121A2B] border border-white/10 rounded-2xl shadow-2xl p-3 z-40">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium text-white">Notificações</p>
                      <span className="text-[11px] text-gray-400">{notificationItems.length}</span>
                    </div>
                    <div className="space-y-1 max-h-[320px] overflow-auto">
                      {notificationItems.length === 0 ? <p className="text-sm text-gray-400 py-3">Nenhum lembrete ou evento pr?ximo.</p> : notificationItems.map((r) => (
                        <button key={(r.id ?? r.title) + r.reminderTime} onClick={() => { const d=new Date(r.reminderTime); if(!Number.isNaN(d.getTime())){ setSelectedDate(d); setWeekAnchor(d); } changeTab('calendario'); setShowNotifications(false); }} className="w-full text-left p-2.5 rounded-xl bg-white/[0.03] border border-white/5 flex gap-2.5 hover:bg-white/[0.05]">
                          <span className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ backgroundColor: r.color || '#792BFF' }} />
                          <div className="min-w-0">
                            <p className="text-sm text-white truncate">{r.title}</p>
                            <p className="text-[11px] text-gray-400">{formatDateTime(r.reminderTime)}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button onClick={() => openNewReminder(selectedDate, 'reminder')} className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#792BFF] hover:bg-[#6a22e6] text-white text-sm font-medium shadow-[0_10px_24px_rgba(121,43,255,0.25)]">
                <Plus className="w-4 h-4" /> Criar
              </button>
            </div>
          </div>
        </header>

        <div className="px-3 sm:px-6 lg:px-8 py-4 sm:py-5 pb-24 sm:pb-6 space-y-4 safe-bottom">
          {statusMessage && (
            <div className={`text-sm px-4 py-3 rounded-2xl border ${statusKind === 'error' ? 'bg-red-500/10 border-red-500/25 text-red-200' : statusKind === 'ok' ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200' : 'bg-white/5 border-white/10 text-gray-200'}`}>
              {statusMessage}
            </div>
          )}

          {(activeTab === 'inicio' || activeTab === 'calendario') && (
            <div className="space-y-5">
              <section className="grid grid-cols-1 xl:grid-cols-[260px_minmax(0,1fr)] gap-4">
                <div className="space-y-5">
                  <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-5">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-base font-semibold text-white capitalize">{monthLabel(calendarMonth)}</h3>
                      <div className="flex items-center gap-1">
                        <button onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth()-1, 1))} className="w-8 h-8 rounded-lg hover:bg-white/[0.05] text-gray-400 flex items-center justify-center"><ChevronLeft className="w-4 h-4" /></button>
                        <button onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth()+1, 1))} className="w-8 h-8 rounded-lg hover:bg-white/[0.05] text-gray-400 flex items-center justify-center"><ChevronRight className="w-4 h-4" /></button>
                      </div>
                    </div>
                    <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-gray-500 mb-2">
                      {['D','S','T','Q','Q','S','S'].map((d,i)=><div key={i} className="py-1">{d}</div>)}
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {monthGrid.map((day,i)=>{
                        const inMonth = day.getMonth()===calendarMonth.getMonth();
                        const selected = sameDay(day, selectedDate);
                        const today = sameDay(day, new Date());
                        const hasItems = remindersForDay(day).length > 0;
                        return (
                          <button key={i} onClick={()=>{ setSelectedDate(day); setWeekAnchor(day); }} className={`h-9 rounded-xl text-sm relative ${selected ? 'bg-[#792BFF] text-white' : today ? 'text-[#C4B5FD] bg-white/[0.04]' : inMonth ? 'text-gray-200 hover:bg-white/[0.04]' : 'text-gray-600'}`}>
                            {day.getDate()}
                            {hasItems && !selected && <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#A78BFA]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-semibold text-white">Eventos de hoje</h4>
                      <button onClick={()=>setSelectedDate(new Date())} className="text-xs text-[#A78BFA] hover:underline">Ver todos</button>
                    </div>
                    <div className="space-y-3">
                      {remindersForDay(selectedDate).length === 0 ? (
                        <p className="text-sm text-gray-500 py-4">Nenhum item neste dia.</p>
                      ) : remindersForDay(selectedDate).map((r)=> (
                        <button type="button" key={r.id ?? r.title+r.reminderTime} onClick={() => openEditItem(r as any)} className="w-full flex items-start gap-3 text-left hover:bg-white/[0.02] rounded-lg p-1 -m-1">
                          <span className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0" style={{backgroundColor:r.color||'#792BFF'}} />
                          <div className="min-w-0 flex-1">
                            <p className={`text-sm ${r.completed ? 'line-through text-gray-500' : 'text-white'}`}>{r.title}</p>
                            <p className="text-xs text-gray-400">{formatRange(r.reminderTime, r.endTime)} • {(r.category||'Geral')}</p>
                          </div>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full border ${r.type==='event' ? 'border-blue-400/30 text-blue-300' : 'border-purple-400/30 text-purple-300'}`}>{r.type==='event'?'Evento':'Lembrete'}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-3 sm:p-4 overflow-hidden">
                  <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 mb-5">
                    <div className="flex items-center gap-3">
                      <h3 className="text-2xl sm:text-3xl font-semibold text-white capitalize">{monthLabel(calendarView === 'month' ? calendarMonth : weekAnchor)}</h3>
                      <div className="flex items-center gap-2">
                        <button onClick={() => { const base = calendarView === 'month' ? calendarMonth : weekAnchor; const next = calendarView === 'month' ? new Date(base.getFullYear(), base.getMonth()-1, 1) : addDays(base, calendarView==='day'?-1:-7); if (calendarView==='month') { setCalendarMonth(next); } else { setWeekAnchor(next); setSelectedDate(next); if(calendarView==='day') setCalendarMonth(new Date(next.getFullYear(), next.getMonth(),1)); } }} className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/8 flex items-center justify-center text-gray-300 hover:text-white"><ChevronLeft className="w-4 h-4" /></button>
                        <button onClick={() => { const base = calendarView === 'month' ? calendarMonth : weekAnchor; const next = calendarView === 'month' ? new Date(base.getFullYear(), base.getMonth()+1, 1) : addDays(base, calendarView==='day'?1:7); if (calendarView==='month') { setCalendarMonth(next); } else { setWeekAnchor(next); setSelectedDate(next); if(calendarView==='day') setCalendarMonth(new Date(next.getFullYear(), next.getMonth(),1)); } }} className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/8 flex items-center justify-center text-gray-300 hover:text-white"><ChevronRight className="w-4 h-4" /></button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="bg-[#0D1526] border border-white/8 rounded-xl p-1 flex gap-1">
                        {(['month','week','day'] as const).map(v => (
                          <button key={v} onClick={() => setCalendarView(v)} className={`px-3 py-2 rounded-lg text-sm ${calendarView===v ? 'bg-[#792BFF] text-white' : 'text-gray-400 hover:text-white'}`}>{v==='month'?'Mês':v==='week'?'Semana':'Dia'}</button>
                        ))}
                      </div>
                      <button onClick={() => openNewReminder(selectedDate, 'event')} className="px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.03] text-sm text-gray-200 hover:bg-white/[0.06]">+ Evento</button>
                      <button onClick={() => openNewReminder(selectedDate, 'reminder')} className="px-4 py-2.5 rounded-xl bg-[#792BFF] hover:bg-[#6a22e6] text-white text-sm font-medium">+ Lembrete</button>
                    </div>
                  </div>

                  {calendarView === 'month' && (
                    <div>
                      <div className="grid grid-cols-7 gap-2 text-center text-[11px] sm:text-xs text-gray-500 mb-2">{['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(d => <div key={d} className="py-2">{d}</div>)}</div>
                      <div className="grid grid-cols-7 gap-2">
                        {monthGrid.map((day, i) => {
                          const inMonth = day.getMonth() === calendarMonth.getMonth();
                          const selected = sameDay(day, selectedDate);
                          const today = sameDay(day, new Date());
                          const dayItems = remindersForDay(day);
                          return (
                            <button key={i} onClick={() => { setSelectedDate(day); setWeekAnchor(day); }} className={`min-h-[68px] sm:min-h-[88px] rounded-xl sm:rounded-2xl border p-1.5 sm:p-2 text-left transition ${selected ? 'bg-[#792BFF]/15 border-[#792BFF]/60' : 'bg-[#0D1526]/70 border-white/[0.05] hover:border-white/15'} ${!inMonth ? 'opacity-40' : ''}`}>
                              <div className="flex items-center justify-between">
                                <span className={`text-xs sm:text-sm font-medium ${today ? 'text-[#C4B5FD]' : 'text-gray-200'}`}>{day.getDate()}</span>
                                {today && <span className="w-1.5 h-1.5 rounded-full bg-[#A78BFA]" />}
                              </div>
                              <div className="mt-2 space-y-1">
                                {dayItems.slice(0,3).map((r) => (
                                  <div key={(r.id ?? r.title) + r.reminderTime} className="text-[10px] px-1.5 py-1 rounded-md truncate border" style={{ backgroundColor: hexToRgba(r.color || '#792BFF', 0.16), borderColor: hexToRgba(r.color || '#792BFF', 0.30), color: '#F3F4F6', boxShadow: `inset 3px 0 0 ${r.color || '#792BFF'}` }}>
                                    {formatTime(r.reminderTime)} {r.title}
                                  </div>
                                ))}
                                {dayItems.length > 3 && <p className="text-[10px] text-gray-400">+{dayItems.length-3} mais</p>}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {calendarView === 'week' && (
                    <div className="overflow-x-auto">
                      <div className="min-w-[680px] lg:min-w-0">
                        <div ref={calendarScrollRef} className="max-h-[52vh] min-h-[320px] overflow-y-auto pr-1">
                        <div className="grid grid-cols-[52px_repeat(7,minmax(0,1fr))] gap-1.5 mb-2">
                          <div />
                          {weekDays.map((day) => {
                            const selected = sameDay(day, selectedDate);
                            const today = sameDay(day, new Date());
                            return (
                              <button key={day.toISOString()} onClick={() => setSelectedDate(day)} className={`rounded-xl px-2 py-2 text-left border ${selected ? 'bg-[#2A1E63]/60 border-[#792BFF]/60' : 'bg-transparent border-transparent hover:bg-white/[0.03]'}`}>
                                <p className={`text-xs uppercase ${selected ? 'text-[#C4B5FD]' : 'text-gray-400'}`}>{shortDay(day)}</p>
                                <p className={`text-lg sm:text-xl font-semibold ${today ? 'text-[#C4B5FD]' : 'text-white'}`}>{day.getDate()}</p>
                              </button>
                            );
                          })}
                        </div>
                        <div className="space-y-1">
                          {hours.map((h) => (
                            <div key={h} className="grid grid-cols-[52px_repeat(7,minmax(0,1fr))] gap-1.5 min-h-[40px]">
                              <div className="text-[11px] text-gray-500 pt-1.5 pr-1 text-right">{pad(h)}:00</div>
                              {weekDays.map((day) => {
                                const slotItems = remindersForDay(day).filter(r => hourOf(r.reminderTime) === h);
                                return (
                                  <div key={day.toISOString()+h} className="rounded-xl border border-white/[0.04] bg-[#0D1526]/35 px-1.5 py-1.5 min-h-[40px]" onDoubleClick={() => { setSelectedDate(day); setReminderTime(`${pad(h)}:00`); openNewReminder(day, 'reminder'); }}>
                                    <div className="space-y-1.5">
                                      {slotItems.map((r) => (
                                        <button type="button" onClick={() => openEditItem(r)} key={(r.id ?? r.title) + r.reminderTime} className="w-full rounded-lg px-2 py-1.5 border text-left hover:brightness-110 transition" style={{ backgroundColor: hexToRgba(r.color || '#792BFF', 0.16), borderColor: hexToRgba(r.color || '#792BFF', 0.38), boxShadow: `inset 3px 0 0 ${r.color || '#792BFF'}` }}>
                                          <p className="text-[11px] font-semibold text-white leading-tight truncate">{r.title}</p>
                                          <p className="text-[10px] text-gray-200/80 mt-0.5">{formatRange(r.reminderTime, r.endTime)}{r.category ? ` • ${r.category}` : ''}</p>
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {calendarView === 'day' && (
                    <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5">
                      <div className="rounded-2xl border border-white/8 bg-[#0D1526]/50 p-4">
                        <h4 className="text-lg font-semibold text-white mb-4 capitalize">{selectedDate.toLocaleDateString('pt-BR', { weekday:'long', day:'2-digit', month:'long' })}</h4>
                        <div ref={calendarScrollRef} className="max-h-[52vh] min-h-[320px] overflow-y-auto pr-1">
                        <div className="space-y-1">
                          {hours.map((h) => {
                            const slotItems = selectedDayReminders.filter(r => hourOf(r.reminderTime) === h);
                            return (
                              <div key={h} className="grid grid-cols-[52px_1fr] gap-1.5 min-h-[40px]">
                                <div className="text-[11px] text-gray-500 pt-1.5 pr-1 text-right">{pad(h)}:00</div>
                                <div className="rounded-xl border border-white/[0.04] bg-white/[0.01] p-1.5" onDoubleClick={() => { setReminderTime(`${pad(h)}:00`); openNewReminder(selectedDate,'reminder'); }}>
                                  {slotItems.map(r => (
                                    <button type="button" onClick={() => openEditItem(r)} key={(r.id ?? r.title)+r.reminderTime} className="w-full text-left rounded-xl px-3 py-2 border mb-1.5 last:mb-0 hover:brightness-110 transition" style={{ backgroundColor: hexToRgba(r.color || '#792BFF', 0.16), borderColor: hexToRgba(r.color || '#792BFF', 0.38), boxShadow: `inset 3px 0 0 ${r.color || '#792BFF'}` }}>
                                      <p className="text-sm font-medium text-white">{r.title}</p>
                                      <p className="text-[11px] text-gray-200/80">{formatRange(r.reminderTime, r.endTime)}{r.category ? ` • ${r.category}` : ''} • {r.type === 'event' ? 'Evento' : 'Lembrete'}</p>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        </div>
                      </div>
                      <div className="rounded-2xl border border-white/8 bg-[#0D1526]/50 p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-medium text-white">Itens do dia</h4>
                          <span className="text-xs text-gray-400">{selectedDayReminders.length}</span>
                        </div>
                        <div className="space-y-2">
                          {selectedDayReminders.length === 0 ? <p className="text-sm text-gray-500 py-6 text-center">Nada neste dia.</p> : selectedDayReminders.map(r => (
                            <div key={r.id ?? r.title+r.reminderTime} className="p-3 rounded-xl border flex items-start justify-between gap-3" style={{ borderColor: hexToRgba(r.color || '#792BFF',0.35), backgroundColor: hexToRgba(r.color || '#792BFF',0.1) }}>
                              <div className="min-w-0">
                                <p className="text-sm text-white truncate">{r.title} {r.recurrenceType==='weekly' && <span className="ml-1 text-[10px] text-purple-300/80">↻</span>}</p>
                                <p className="text-xs text-gray-400">{formatRange(r.reminderTime, r.endTime)} • {(r.category||'Geral')} • {r.type==='event'?'Evento':'Lembrete'}</p>
                              </div>
                              <div className="flex items-center gap-1"><button onClick={() => openEditItem(r as any)} className="text-gray-400 hover:text-white px-1.5 py-1 text-[11px] rounded">Editar</button><button onClick={() => { if(confirm('Excluir/pular este item?')) void handleDelete(r as any); }} className="text-gray-400 hover:text-red-300 p-1" title="Excluir"><Trash2 className="w-4 h-4" /></button></div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'tarefas' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-purple-300/70 mb-2">Tarefas</p>
                  <h3 className="text-2xl font-semibold text-white">Suas tarefas</h3>
                  <p className="text-sm text-gray-400 mt-1">CRUD real salvo na sua conta (Supabase via API).</p>
                </div>
                <button onClick={() => { resetTaskForm(); }} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.03] text-white text-sm font-medium">Nova tarefa</button>
              </div>

              <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Título *</span>
                    <input value={taskTitle} onChange={(e)=>setTaskTitle(e.target.value)} placeholder="Ex.: Estudar Java" className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40" />
                  </label>
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Data</span>
                    <input type="date" value={taskDueDate} onChange={(e)=>setTaskDueDate(e.target.value)} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40" />
                  </label>
                </div>
                <label className="block">
                  <span className="text-xs text-gray-400 mb-1 block">Descrição</span>
                  <textarea value={taskDescription} onChange={(e)=>setTaskDescription(e.target.value)} rows={2} placeholder="Detalhes (opcional)" className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40 resize-none" />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Prioridade</span>
                    <select value={taskPriority} onChange={(e)=>setTaskPriority(e.target.value as any)} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40">
                      <option value="low">Baixa</option>
                      <option value="medium">Média</option>
                      <option value="high">Alta</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Categoria</span>
                    <select value={taskCategory} onChange={(e)=>setTaskCategory(e.target.value)} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40">
                      {['Pessoal','Estudos','Treino','Trabalho','Saúde','Igreja','Outro'].map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="block sm:col-span-3 md:col-span-1">
                    <span className="text-xs text-gray-400 mb-1 block">Projeto (opcional)</span>
                    <select value={taskProjectId} onChange={(e)=>setTaskProjectId(e.target.value === '' ? '' : Number(e.target.value))} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40">
                      <option value="">Sem projeto</option>
                      {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Cor</span>
                    <div className="flex gap-2 flex-wrap pt-1">
                      {COLOR_OPTIONS.map(c => (
                        <button key={c} type="button" onClick={()=>setTaskColor(c)} className={`w-7 h-7 rounded-full border ${taskColor===c ? 'border-white scale-110' : 'border-white/10'}`} style={{backgroundColor:c}} />
                      ))}
                    </div>
                  </label>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <button onClick={()=>void saveTask()} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#792BFF] hover:bg-[#6a22e6] text-white text-sm font-medium"><Plus className="w-4 h-4" /> {editingTaskId ? 'Salvar tarefa' : 'Adicionar tarefa'}</button>
                  {editingTaskId && <button onClick={resetTaskForm} className="px-4 py-2.5 rounded-xl border border-white/10 text-sm text-gray-300 hover:text-white">Cancelar edição</button>}
                </div>
              </div>

              <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                  <div className="flex gap-2 flex-wrap">
                    {([['all','Todas'],['open','Abertas'],['done','Concluídas']] as const).map(([k,label]) => (
                      <button key={k} onClick={()=>setTaskFilter(k)} className={`px-3 py-1.5 rounded-lg text-sm ${taskFilter===k ? 'bg-purple-500/20 text-purple-200 border border-purple-400/30' : 'bg-white/5 text-gray-300 border border-transparent'}`}>{label}</button>
                    ))}
                  </div>
                  <span className="text-xs text-gray-400">{tasks.filter(t=>!t.completed).length} aberta(s) • {tasks.filter(t=>t.completed).length} concluída(s)</span>
                </div>

                {isLoadingTasks ? <p className="text-sm text-gray-500 py-8 text-center">Carregando tarefas...</p> : (
                  <div className="space-y-3">
                    {tasks
                      .filter(t => taskFilter==='all' ? true : taskFilter==='open' ? !t.completed : !!t.completed)
                      .map((t) => (
                      <div key={t.id ?? t.title} className="p-4 rounded-2xl border bg-[#0D1526]/70 border-white/6 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <input type="checkbox" checked={!!t.completed} onChange={() => void toggleTaskComplete(t)} className="mt-1 w-4 h-4 accent-[#792BFF]" />
                          <span className="w-2.5 h-2.5 rounded-full mt-1.5" style={{ backgroundColor: t.color || '#792BFF' }} />
                          <button type="button" onClick={() => openEditTask(t)} className="min-w-0 text-left">
                            <p className={`text-sm font-medium ${t.completed ? 'line-through text-gray-500' : 'text-white'}`}>{t.title}</p>
                            <p className="text-xs text-gray-400 mt-0.5">
                              {(t.category || 'Sem categoria')} • {t.priority === 'high' ? 'Alta' : t.priority === 'low' ? 'Baixa' : 'Média'}
                              {t.projectId ? ` • ${projects.find(p=>p.id===t.projectId)?.name || 'Projeto'}` : ''}
                              {t.dueDate ? ` • ${new Date(t.dueDate + 'T00:00:00').toLocaleDateString('pt-BR')}` : ''}
                            </p>
                            {t.description ? <p className="text-xs text-gray-500 mt-1 truncate">{t.description}</p> : null}
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={() => openEditTask(t)} className="text-gray-500 hover:text-white px-2 py-1 text-xs rounded-lg hover:bg-white/5">Editar</button>
                          <button onClick={() => void deleteTask(t)} className="text-gray-500 hover:text-red-300 p-1" title="Excluir"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                    ))}
                    {tasks.filter(t => taskFilter==='all' ? true : taskFilter==='open' ? !t.completed : !!t.completed).length === 0 && (
                      <p className="text-sm text-gray-500 py-8 text-center">Nenhuma tarefa aqui ainda.</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'projetos' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-purple-300/70 mb-2">Projetos</p>
                  <h3 className="text-2xl font-semibold text-white">Projetos (CRUD real)</h3>
                  <p className="text-sm text-gray-400 mt-1">Organize tarefas por projeto. Progresso calculado pelas tarefas vinculadas.</p>
                </div>
                <button onClick={resetProjectForm} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.03] text-white text-sm font-medium">Novo projeto</button>
              </div>

              <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Nome do projeto *</span>
                    <input value={projectName} onChange={(e)=>setProjectName(e.target.value)} placeholder="Ex.: Estudos Java" className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40" />
                  </label>
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Cor</span>
                    <div className="flex gap-2 flex-wrap pt-1">
                      {COLOR_OPTIONS.map(c => (
                        <button key={c} type="button" onClick={()=>setProjectColor(c)} className={`w-7 h-7 rounded-full border ${projectColor===c ? 'border-white scale-110' : 'border-white/10'}`} style={{backgroundColor:c}} />
                      ))}
                    </div>
                  </label>
                </div>
                <label className="block">
                  <span className="text-xs text-gray-400 mb-1 block">Descrição</span>
                  <textarea value={projectDescription} onChange={(e)=>setProjectDescription(e.target.value)} rows={2} placeholder="Objetivo do projeto (opcional)" className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40 resize-none" />
                </label>
                <div className="flex gap-2 flex-wrap">
                  <button onClick={()=>void saveProject()} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#792BFF] hover:bg-[#6a22e6] text-white text-sm font-medium"><Plus className="w-4 h-4" /> {editingProjectId ? 'Salvar projeto' : 'Criar projeto'}</button>
                  {editingProjectId && <button onClick={resetProjectForm} className="px-4 py-2.5 rounded-xl border border-white/10 text-sm text-gray-300 hover:text-white">Cancelar edição</button>}
                </div>
              </div>

              {isLoadingProjects ? <p className="text-sm text-gray-500 py-8 text-center">Carregando projetos...</p> : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {projects.map((p) => (
                    <div key={p.id ?? p.name} className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-5">
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-3"><span className="w-3 h-3 rounded-full" style={{ backgroundColor: p.color || '#792BFF' }} /><h4 className="font-semibold text-white truncate">{p.name}</h4></div>
                          {p.description ? <p className="text-xs text-gray-400 mt-2 line-clamp-2">{p.description}</p> : null}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button onClick={()=>openEditProject(p)} className="text-gray-500 hover:text-white px-2 py-1 text-xs rounded-lg hover:bg-white/5">Editar</button>
                          <button onClick={()=>void deleteProject(p)} className="text-gray-500 hover:text-red-300 p-1" title="Excluir"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs text-gray-400">{p.completedCount ?? 0} de {p.tasksCount ?? 0} tarefas concluídas</p>
                        <span className="text-sm text-gray-400">{p.progress ?? 0}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/6 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${p.progress ?? 0}%`, backgroundColor: p.color || '#792BFF' }} /></div>
                    </div>
                  ))}
                  {projects.length === 0 && (
                    <div className="md:col-span-2 bg-[#121A2B]/60 border border-white/8 rounded-3xl p-8 text-center text-sm text-gray-500">Nenhum projeto ainda. Crie um projeto e vincule tarefas a ele.</div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'metas' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-purple-300/70 mb-2">Metas</p>
                  <h3 className="text-2xl font-semibold text-white">Metas (CRUD real)</h3>
                  <p className="text-sm text-gray-400 mt-1">Acompanhe progresso real por meta (salvo na sua conta).</p>
                </div>
                <button onClick={resetGoalForm} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.03] text-white text-sm font-medium">Nova meta</button>
              </div>

              <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Título *</span>
                    <input value={goalTitle} onChange={(e)=>setGoalTitle(e.target.value)} placeholder="Ex.: Ler 12 livros" className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40" />
                  </label>
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Prazo</span>
                    <input type="date" value={goalDeadline} onChange={(e)=>setGoalDeadline(e.target.value)} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40" />
                  </label>
                </div>
                <label className="block">
                  <span className="text-xs text-gray-400 mb-1 block">Descrição</span>
                  <textarea value={goalDescription} onChange={(e)=>setGoalDescription(e.target.value)} rows={2} placeholder="Detalhes (opcional)" className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40 resize-none" />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Valor atual</span>
                    <input type="number" value={goalCurrentValue} onChange={(e)=>setGoalCurrentValue(e.target.value)} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40" />
                  </label>
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Meta (alvo)</span>
                    <input type="number" value={goalTargetValue} onChange={(e)=>setGoalTargetValue(e.target.value)} placeholder="Ex.: 12" className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40" />
                  </label>
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Unidade</span>
                    <input value={goalUnit} onChange={(e)=>setGoalUnit(e.target.value)} placeholder="livros, kg, %" className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40" />
                  </label>
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Cor</span>
                    <div className="flex gap-2 flex-wrap pt-1">
                      {COLOR_OPTIONS.map(c => (
                        <button key={c} type="button" onClick={()=>setGoalColor(c)} className={`w-7 h-7 rounded-full border ${goalColor===c ? 'border-white scale-110' : 'border-white/10'}`} style={{backgroundColor:c}} />
                      ))}
                    </div>
                  </label>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <button onClick={()=>void saveGoal()} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#792BFF] hover:bg-[#6a22e6] text-white text-sm font-medium"><Plus className="w-4 h-4" /> {editingGoalId ? 'Salvar meta' : 'Criar meta'}</button>
                  {editingGoalId && <button onClick={resetGoalForm} className="px-4 py-2.5 rounded-xl border border-white/10 text-sm text-gray-300 hover:text-white">Cancelar edição</button>}
                </div>
              </div>

              {isLoadingGoals ? <p className="text-sm text-gray-500 py-8 text-center">Carregando metas...</p> : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {goals.map((g) => {
                    const target = g.targetValue ?? null;
                    const current = g.currentValue ?? 0;
                    const pct = target && target > 0 ? Math.max(0, Math.min(100, Math.round((current * 100) / target))) : (g.completed ? 100 : 0);
                    return (
                      <div key={g.id ?? g.title} className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-5">
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="min-w-0 flex items-start gap-3">
                            <input type="checkbox" checked={!!g.completed} onChange={() => void toggleGoalComplete(g)} className="mt-1 w-4 h-4 accent-[#792BFF]" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: g.color || '#792BFF' }} /><h4 className={`font-semibold truncate ${g.completed ? 'line-through text-gray-500' : 'text-white'}`}>{g.title}</h4></div>
                              {g.description ? <p className="text-xs text-gray-400 mt-1 line-clamp-2">{g.description}</p> : null}
                              <p className="text-xs text-gray-500 mt-1">
                                {target != null ? `${current} / ${target}${g.unit ? ` ${g.unit}` : ''}` : `${current}${g.unit ? ` ${g.unit}` : ''}`}
                                {g.deadline ? ` • prazo ${new Date(g.deadline + 'T00:00:00').toLocaleDateString('pt-BR')}` : ''}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button onClick={()=>openEditGoal(g)} className="text-gray-500 hover:text-white px-2 py-1 text-xs rounded-lg hover:bg-white/5">Editar</button>
                            <button onClick={()=>void deleteGoal(g)} className="text-gray-500 hover:text-red-300 p-1" title="Excluir"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs text-gray-400">{g.completed ? 'Concluída' : 'Em progresso'}</span>
                          <span className="text-sm text-gray-400">{pct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-white/6 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: g.color || '#792BFF' }} /></div>
                      </div>
                    );
                  })}
                  {goals.length === 0 && (
                    <div className="md:col-span-2 bg-[#121A2B]/60 border border-white/8 rounded-3xl p-8 text-center text-sm text-gray-500">Nenhuma meta ainda. Crie sua primeira meta.</div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'notas' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-purple-300/70 mb-2">Notas</p>
                  <h3 className="text-2xl font-semibold text-white">Notas (CRUD real)</h3>
                  <p className="text-sm text-gray-400 mt-1">Anotações salvas na sua conta (Supabase via API).</p>
                </div>
                <button onClick={resetNoteForm} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.03] text-white text-sm font-medium">Nova nota</button>
              </div>

              <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Título *</span>
                    <input value={noteTitle} onChange={(e)=>setNoteTitle(e.target.value)} placeholder="Ex.: Ideias do projeto" className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40" />
                  </label>
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Cor / Fixar</span>
                    <div className="flex items-center gap-3 flex-wrap pt-1">
                      <div className="flex gap-2 flex-wrap">
                        {COLOR_OPTIONS.map(c => (
                          <button key={c} type="button" onClick={()=>setNoteColor(c)} className={`w-7 h-7 rounded-full border ${noteColor===c ? 'border-white scale-110' : 'border-white/10'}`} style={{backgroundColor:c}} />
                        ))}
                      </div>
                      <label className="inline-flex items-center gap-2 text-sm text-gray-300 ml-auto">
                        <input type="checkbox" checked={notePinned} onChange={(e)=>setNotePinned(e.target.checked)} className="w-4 h-4 accent-[#792BFF]" />
                        Fixar
                      </label>
                    </div>
                  </label>
                </div>
                <label className="block">
                  <span className="text-xs text-gray-400 mb-1 block">Conteúdo</span>
                  <textarea value={noteContent} onChange={(e)=>setNoteContent(e.target.value)} rows={5} placeholder="Escreva sua nota..." className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40 resize-y min-h-[120px]" />
                </label>
                <div className="flex gap-2 flex-wrap">
                  <button onClick={()=>void saveNote()} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#792BFF] hover:bg-[#6a22e6] text-white text-sm font-medium"><Plus className="w-4 h-4" /> {editingNoteId ? 'Salvar nota' : 'Criar nota'}</button>
                  {editingNoteId && <button onClick={resetNoteForm} className="px-4 py-2.5 rounded-xl border border-white/10 text-sm text-gray-300 hover:text-white">Cancelar edição</button>}
                </div>
              </div>

              <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                  <input value={noteSearch} onChange={(e)=>setNoteSearch(e.target.value)} placeholder="Buscar notas..." className="w-full sm:w-72 bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-purple-400/40" />
                  <span className="text-xs text-gray-400">{notes.length} nota(s)</span>
                </div>
                {isLoadingNotes ? <p className="text-sm text-gray-500 py-8 text-center">Carregando notas...</p> : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {notes.filter(n => {
                      const q = noteSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (n.title||'').toLowerCase().includes(q) || (n.content||'').toLowerCase().includes(q);
                    }).map((n) => (
                      <div key={n.id ?? n.title} className="rounded-2xl border border-white/8 bg-[#0D1526]/70 p-4 flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: n.color || '#792BFF' }} />
                              <h4 className="text-sm font-semibold text-white truncate">{n.title}</h4>
                              {n.pinned && <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-200 border border-purple-400/20">Fixada</span>}
                            </div>
                            <p className="text-[11px] text-gray-500 mt-1">{n.updatedAt ? new Date(n.updatedAt).toLocaleString('pt-BR') : ''}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button onClick={()=>void toggleNotePinned(n)} className="text-gray-500 hover:text-white px-2 py-1 text-xs rounded-lg hover:bg-white/5">{n.pinned ? 'Desfixar' : 'Fixar'}</button>
                          </div>
                        </div>
                        {n.content ? <p className="text-sm text-gray-300 whitespace-pre-wrap line-clamp-6">{n.content}</p> : <p className="text-sm text-gray-500 italic">Sem conteúdo</p>}
                        <div className="flex items-center gap-2 mt-auto pt-1">
                          <button onClick={()=>openEditNote(n)} className="text-gray-400 hover:text-white px-2 py-1 text-xs rounded-lg hover:bg-white/5">Editar</button>
                          <button onClick={()=>void deleteNote(n)} className="text-gray-500 hover:text-red-300 px-2 py-1 text-xs rounded-lg hover:bg-red-500/10">Excluir</button>
                        </div>
                      </div>
                    ))}
                    {notes.filter(n => { const q = noteSearch.trim().toLowerCase(); if (!q) return true; return (n.title||'').toLowerCase().includes(q) || (n.content||'').toLowerCase().includes(q); }).length === 0 && (
                      <div className="md:col-span-2 xl:col-span-3 text-sm text-gray-500 py-8 text-center">Nenhuma nota encontrada.</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'habitos' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-purple-300/70 mb-2">Hábitos</p>
                  <h3 className="text-2xl font-semibold text-white">Hábitos (CRUD real)</h3>
                  <p className="text-sm text-gray-400 mt-1">Marque seu check-in diário. Sequência e histórico dos últimos 7 dias.</p>
                </div>
                <button onClick={resetHabitForm} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.03] text-white text-sm font-medium">Novo hábito</button>
              </div>

              <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Nome do hábito *</span>
                    <input value={habitName} onChange={(e)=>setHabitName(e.target.value)} placeholder="Ex.: Ler 20 min" className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40" />
                  </label>
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Cor</span>
                    <div className="flex gap-2 flex-wrap pt-1">
                      {COLOR_OPTIONS.map(c => (
                        <button key={c} type="button" onClick={()=>setHabitColor(c)} className={`w-7 h-7 rounded-full border ${habitColor===c ? 'border-white scale-110' : 'border-white/10'}`} style={{backgroundColor:c}} />
                      ))}
                    </div>
                  </label>
                </div>
                <label className="block">
                  <span className="text-xs text-gray-400 mb-1 block">Descrição</span>
                  <textarea value={habitDescription} onChange={(e)=>setHabitDescription(e.target.value)} rows={2} placeholder="Opcional" className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40 resize-none" />
                </label>
                <div className="flex gap-2 flex-wrap">
                  <button onClick={()=>void saveHabit()} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#792BFF] hover:bg-[#6a22e6] text-white text-sm font-medium"><Plus className="w-4 h-4" /> {editingHabitId ? 'Salvar hábito' : 'Criar hábito'}</button>
                  {editingHabitId && <button onClick={resetHabitForm} className="px-4 py-2.5 rounded-xl border border-white/10 text-sm text-gray-300 hover:text-white">Cancelar edição</button>}
                </div>
              </div>

              {isLoadingHabits ? <p className="text-sm text-gray-500 py-8 text-center">Carregando hábitos...</p> : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {habits.map((h) => {
                    const last7 = Array.from({length:7}, (_,i)=> {
                      const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate() - (6-i));
                      const key = toDateInputValue(d);
                      const done = (h.completedDatesLast7Days || []).includes(key);
                      const label = d.toLocaleDateString('pt-BR', { weekday: 'narrow' });
                      const isToday = key === toDateInputValue(new Date());
                      return { key, done, label, isToday };
                    });
                    return (
                      <div key={h.id ?? h.name} className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-5">
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: h.color || '#22C55E' }} />
                              <h4 className="font-semibold text-white truncate">{h.name}</h4>
                            </div>
                            {h.description ? <p className="text-xs text-gray-400 mt-1 line-clamp-2">{h.description}</p> : null}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button onClick={()=>openEditHabit(h)} className="text-gray-500 hover:text-white px-2 py-1 text-xs rounded-lg hover:bg-white/5">Editar</button>
                            <button onClick={()=>void deleteHabit(h)} className="text-gray-500 hover:text-red-300 p-1" title="Excluir"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 mb-4 flex-wrap">
                          <button onClick={()=>void toggleHabitToday(h)} className={`px-3 py-2 rounded-xl text-sm font-medium border ${h.completedToday ? 'bg-green-500/15 border-green-400/30 text-green-200' : 'bg-white/5 border-white/10 text-gray-200 hover:bg-white/10'}`}>
                            {h.completedToday ? '✓ Feito hoje' : 'Marcar hoje'}
                          </button>
                          <span className="text-xs text-gray-400 inline-flex items-center gap-1"><Flame className="w-3.5 h-3.5 text-orange-300" /> Sequência: <span className="text-white">{h.streak ?? 0}</span> dia(s)</span>
                          <span className="text-xs text-gray-500">7d: {h.completedLast7Days ?? 0}/7</span>
                        </div>

                        <div className="flex items-center justify-between gap-1">
                          {last7.map(day => (
                            <div key={day.key} className="flex flex-col items-center gap-1 flex-1">
                              <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg border flex items-center justify-center text-[10px] ${day.done ? 'border-green-400/30 bg-green-500/20 text-green-200' : 'border-white/8 bg-white/[0.03] text-gray-600'} ${day.isToday ? 'ring-1 ring-purple-400/40' : ''}`}>
                                {day.done ? '✓' : ''}
                              </div>
                              <span className={`text-[10px] ${day.isToday ? 'text-purple-200' : 'text-gray-500'}`}>{day.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  {habits.length === 0 && (
                    <div className="md:col-span-2 bg-[#121A2B]/60 border border-white/8 rounded-3xl p-8 text-center text-sm text-gray-500">Nenhum hábito ainda. Crie um hábito e comece seu check-in diário.</div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'foco' && (
            <div className="space-y-4 max-w-4xl">
              <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-5 sm:p-6">
                <p className="text-xs uppercase tracking-[0.18em] text-purple-300/70 mb-2">Foco</p>
                <h3 className="text-2xl font-semibold text-white mb-1">Sessões de foco (Pomodoro)</h3>
                <p className="text-sm text-gray-400 mb-5">Cronômetro com persistência real no backend (sessões salvas por conta).</p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                  <label className="block md:col-span-2">
                    <span className="text-xs text-gray-400 mb-1 block">O que você vai focar?</span>
                    <input value={focusTitle} onChange={(e)=>setFocusTitle(e.target.value)} placeholder="Ex.: Estudar Java" className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40" />
                  </label>
                  <label className="block">
                    <span className="text-xs text-gray-400 mb-1 block">Minutos</span>
                    <input type="number" min={1} max={180} value={focusMinutes} onChange={(e)=>{ setFocusMinutes(e.target.value); if(!focusRunning && !activeFocusId){ const n=Math.max(1, parseInt(e.target.value||'25',10)||25); setFocusSecondsLeft(n*60);} }} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40" />
                  </label>
                </div>
                <label className="block mb-5">
                  <span className="text-xs text-gray-400 mb-1 block">Notas (opcional)</span>
                  <textarea value={focusNotes} onChange={(e)=>setFocusNotes(e.target.value)} rows={2} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/40 resize-none" />
                </label>

                <div className="rounded-2xl border border-white/8 bg-[#0D1526]/60 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Tempo restante</p>
                    <p className="text-4xl sm:text-5xl font-semibold text-white tabular-nums">{String(Math.floor(focusSecondsLeft/60)).padStart(2,'0')}:{String(focusSecondsLeft%60).padStart(2,'0')}</p>
                    <p className="text-xs text-gray-500 mt-2">{activeFocusId ? (focusRunning ? 'Sessão em andamento' : 'Sessão pausada') : 'Pronto para iniciar'}</p>
                  </div>
                  <div className="flex gap-2 flex-wrap justify-center">
                    {!activeFocusId ? (
                      <button onClick={()=>void startFocusSession()} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#792BFF] hover:bg-[#6a22e6] text-white text-sm font-medium"><Play className="w-4 h-4" /> Iniciar</button>
                    ) : (
                      <>
                        <button onClick={()=>setFocusRunning(v=>!v)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm font-medium hover:bg-white/10">{focusRunning ? <><Square className="w-4 h-4" /> Pausar</> : <><Play className="w-4 h-4" /> Continuar</>}</button>
                        <button onClick={()=>void finishFocusSession(false)} className="px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-200 text-sm font-medium hover:bg-amber-500/15">Encerrar</button>
                        <button onClick={()=>void finishFocusSession(true)} className="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-200 text-sm font-medium hover:bg-emerald-500/15">Concluir</button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
                  <h4 className="text-lg font-semibold text-white">Histórico de sessões</h4>
                  <span className="text-xs text-gray-400">Total: {focusSessions.length} • Minutos: {focusSessions.reduce((acc,s)=>acc + (s.actualMinutes||0),0)}</span>
                </div>
                {isLoadingFocus ? <p className="text-sm text-gray-500 py-6 text-center">Carregando sessões...</p> : (
                  <div className="space-y-3">
                    {focusSessions.map((s) => (
                      <div key={s.id ?? `${s.createdAt}-${s.title}`} className="p-4 rounded-2xl border border-white/6 bg-[#0D1526]/70 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">{s.title || 'Sessão de foco'}</p>
                          <p className="text-xs text-gray-400 mt-1">{s.actualMinutes || 0}/{s.plannedMinutes} min • {s.completed ? 'Concluída' : 'Encerrada'}{s.createdAt ? ` • ${new Date(s.createdAt).toLocaleString('pt-BR')}` : ''}</p>
                          {s.notes ? <p className="text-xs text-gray-500 mt-1 truncate">{s.notes}</p> : null}
                        </div>
                        <button onClick={()=>void deleteFocusSession(s)} className="text-gray-500 hover:text-red-300 p-1" title="Excluir"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    ))}
                    {focusSessions.length === 0 && <p className="text-sm text-gray-500 py-6 text-center">Nenhuma sessão de foco ainda.</p>}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'estatisticas' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-6"><p className="text-xs text-gray-400 mb-2">Lembretes/Eventos</p><p className="text-3xl font-semibold text-white">{reminders.length}</p><p className="text-xs text-gray-500 mt-2">{completedCount} concluídos • {reminders.length - completedCount} pendentes</p></div>
                <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-6"><p className="text-xs text-gray-400 mb-2">Tarefas</p><p className="text-3xl font-semibold text-white">{tasks.length}</p><p className="text-xs text-gray-500 mt-2">{tasks.filter(t=>t.completed).length} concluídas • {tasks.filter(t=>!t.completed).length} abertas</p></div>
                <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-6"><p className="text-xs text-gray-400 mb-2">Metas</p><p className="text-3xl font-semibold text-white">{goals.length}</p><p className="text-xs text-gray-500 mt-2">{goals.filter(g=>g.completed).length} concluídas</p></div>
                <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-6"><p className="text-xs text-gray-400 mb-2">Foco</p><p className="text-3xl font-semibold text-white">{focusSessions.reduce((acc,s)=>acc + (s.actualMinutes||0),0)} min</p><p className="text-xs text-gray-500 mt-2">{focusSessions.length} sessões • {focusSessions.filter(s=>s.completed).length} concluídas</p></div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-6">
                  <h4 className="text-sm font-semibold text-white mb-4">Resumo rápido</h4>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between"><span className="text-gray-400">Projetos</span><span className="text-white">{projects.length}</span></div>
                    <div className="flex items-center justify-between"><span className="text-gray-400">Notas</span><span className="text-white">{notes.length}</span></div>
                    <div className="flex items-center justify-between"><span className="text-gray-400">Hábitos ativos</span><span className="text-white">{habits.length}</span></div>
                    <div className="flex items-center justify-between"><span className="text-gray-400">Hábitos feitos hoje</span><span className="text-emerald-300">{habits.filter(h=>h.completedToday).length}</span></div>
                  </div>
                </div>
                <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-6">
                  <h4 className="text-sm font-semibold text-white mb-4">Próximos lembretes/eventos</h4>
                  <div className="space-y-3">
                    {upcoming.slice(0,5).map((r) => (
                      <div key={`${r.seriesId ?? r.id}-${r.reminderTime}`} className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm text-white truncate">{r.title}</p>
                          <p className="text-xs text-gray-500 truncate">{formatDateTime(r.reminderTime)}</p>
                        </div>
                        <span className="text-[10px] px-2 py-1 rounded-full bg-white/5 text-gray-300 shrink-0">{r.type === 'event' ? 'Evento' : 'Lembrete'}</span>
                      </div>
                    ))}
                    {upcoming.length === 0 && <p className="text-sm text-gray-500">Nenhum item futuro.</p>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'configuracoes' && (
            <div className="space-y-4 max-w-3xl">
              <div className="bg-[#121A2B]/85 border border-white/8 rounded-3xl p-5 sm:p-6 space-y-4">
                <h3 className="text-lg font-semibold text-white">Configurações</h3>
                <div>
                  <label className="text-xs text-gray-400 font-medium block mb-1.5">URL do backend (API Lumi)</label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input type="text" value={apiUrl} onChange={(e) => { const v = e.target.value; setApiUrl(v); localStorage.setItem('lumi_api_url', normalizeApiUrl(v)); }} className="flex-1 bg-[#0D1526] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-[#792BFF]" />
                    <button onClick={() => void fetchReminders()} className="px-4 py-2.5 bg-[#792BFF] text-white rounded-xl text-sm font-medium hover:bg-[#6a22e6]">Testar conexão</button>
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/6 gap-4">
                  <div>
                    <h4 className="text-sm font-medium text-white">Notificações (Windows/PWA)</h4>
                    <p className="text-xs text-gray-400 mt-1">Receba alertas reais dos seus lembretes/eventos quando estiverem próximos. Funciona no navegador/PWA com permissão concedida.</p>
                    <p className="text-[11px] text-gray-500 mt-1">Status: {notificationPermission === 'unsupported' ? 'não suportado neste navegador' : notificationPermission === 'granted' ? (notificationsEnabled ? 'ativo' : 'permissão concedida, desativado') : notificationPermission === 'denied' ? 'bloqueado no navegador' : 'não solicitado'}</p>
                  </div>
                  <div className="flex gap-2 flex-wrap justify-end">
                    <button onClick={() => void testNotification()} className="text-sm px-3 py-2 rounded-xl bg-white/5 text-gray-200 hover:bg-white/10">Testar</button>
                    <button onClick={() => { if (notificationPermission !== 'granted') { void requestNotificationPermission(); } else { const next = !notificationsEnabled; setNotificationsEnabled(next); localStorage.setItem('lumi_notifications_enabled', next ? '1' : '0'); setStatus('ok', next ? 'Notificações ativadas.' : 'Notificações desativadas.'); } }} className={`text-sm px-3 py-2 rounded-xl font-medium ${notificationsEnabled && notificationPermission==='granted' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[#792BFF] text-white hover:bg-[#6a22e6]'}`}>{notificationsEnabled && notificationPermission==='granted' ? 'Ativo' : 'Ativar'}</button>
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/6 gap-4">
                  <div><h4 className="text-sm font-medium text-white">Conta</h4><p className="text-xs text-gray-400">{user.email}</p></div>
                  <button onClick={logout} className="text-sm px-3 py-2 rounded-xl bg-white/5 text-gray-200 hover:bg-white/10">Sair</button>
                </div>
                <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/6 gap-4">
                  <div>
                    <h4 className="text-sm font-medium text-white">Sincronização Notion</h4>
                    <p className="text-xs text-gray-400 mt-1">{notionStatus?.message || 'Integração real via token do Notion no backend (sem OAuth simulado). Configure NOTION_API_TOKEN e NOTION_DATABASE_ID no Render.'}</p>
                    <p className="text-[11px] text-gray-500 mt-1">Como configurar (Render &gt; Environment): <span className="text-gray-300">NOTION_API_TOKEN</span> e <span className="text-gray-300">NOTION_DATABASE_ID</span>. A database do Notion precisa ter as propriedades <span className="text-gray-300">Name</span> (título), <span className="text-gray-300">Description</span> (texto) e <span className="text-gray-300">Reminder Time</span> (data). Depois clique em “Sincronizar agora”.</p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap justify-end">
                    <span className={`text-xs px-2.5 py-1.5 rounded-lg font-medium ${notionStatus?.configured ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>{notionStatus?.configured ? 'Configurado' : 'Pendente'}</span>
                    <button onClick={() => void syncNotionNow()} disabled={isNotionSyncing || !notionStatus?.configured} className="text-sm px-3 py-2 rounded-xl bg-[#792BFF] text-white hover:bg-[#6a22e6] disabled:opacity-50">{isNotionSyncing ? 'Sincronizando...' : 'Sincronizar agora'}</button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <button onClick={() => openNewReminder(selectedDate, 'reminder')} className="sm:hidden fixed right-4 z-40 w-14 h-14 rounded-2xl bg-[#792BFF] text-white shadow-[0_14px_30px_rgba(121,43,255,0.35)] flex items-center justify-center" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.25rem)' }}>
        <Plus className="w-6 h-6" />
      </button>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-[#121A2B] border border-white/10 p-5 sm:p-6 rounded-t-3xl sm:rounded-3xl w-full sm:max-w-[480px] shadow-2xl max-h-[92vh] overflow-y-auto safe-bottom">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-purple-300/70 mb-1">Novo</p>
                <h3 className="text-lg font-semibold text-white flex items-center gap-2"><Sparkles className="w-4 h-4 text-[#A78BFA]" /> {editingId ? 'Editar' : 'Criar'} {itemType === 'event' ? 'evento' : 'lembrete'}</h3>
              </div>
              <button onClick={() => { setIsModalOpen(false); setBulkEditQueue([]); setEditingOccurrenceDate(null); }} className="text-gray-400 hover:text-white p-2 rounded-xl hover:bg-white/5"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex gap-2 mb-4 bg-[#0D1526] p-1 rounded-xl border border-white/5">
              <button type="button" onClick={() => setItemType('reminder')} className={`flex-1 py-2 rounded-lg text-sm font-medium ${itemType==='reminder' ? 'bg-[#792BFF] text-white' : 'text-gray-400 hover:text-white'}`}>Lembrete</button>
              <button type="button" onClick={() => setItemType('event')} className={`flex-1 py-2 rounded-lg text-sm font-medium ${itemType==='event' ? 'bg-[#792BFF] text-white' : 'text-gray-400 hover:text-white'}`}>Evento</button>
            </div>

            <form onSubmit={handleCreateReminder} className="space-y-4">
              <div>
                <label className="text-[11px] text-gray-400 font-medium block mb-1.5">Título</label>
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder={itemType==='event' ? 'Ex: Festa na igreja' : 'Ex: Estudar para a prova'} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-gray-400 font-medium block mb-1.5">Data</label>
                  <input type="date" value={reminderDate} onChange={(e) => setReminderDate(e.target.value)} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" />
                </div>
                <div>
                  <label className="text-[11px] text-gray-400 font-medium block mb-1.5">Início</label>
                  <input type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" />
                </div>
                <div>
                  <label className="text-[11px] text-gray-400 font-medium block mb-1.5">Término</label>
                  <input type="time" value={reminderEndTime} onChange={(e) => setReminderEndTime(e.target.value)} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-gray-400 font-medium block mb-1.5">Categoria</label>
                  <select value={category} onChange={(e) => { const v = e.target.value; setCategory(v); const c = CATEGORY_COLORS[v]; if (c) setReminderColor(c); }} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]">
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-gray-400 font-medium block mb-1.5 flex items-center gap-1"><Palette className="w-3 h-3" /> Cor</label>
                  <div className="flex items-center gap-2 flex-wrap min-h-[40px]">
                    {COLOR_OPTIONS.map((c) => (
                      <button key={c} type="button" onClick={() => setReminderColor(c)} className={`w-7 h-7 rounded-full border-2 transition ${reminderColor === c ? 'border-white scale-110' : 'border-transparent opacity-80 hover:opacity-100'}`} style={{ backgroundColor: c }} aria-label={`Cor ${c}`} />
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-3">
                <label className="flex items-center gap-2 text-sm text-gray-200 cursor-pointer">
                  <input type="checkbox" checked={isRecurring} onChange={(e)=>{ const v=e.target.checked; setIsRecurring(v); if(v && recurrenceDays.length===0){ const d=new Date(reminderDate+'T00:00:00'); setRecurrenceDays([isoDayOf(isNaN(d.getTime())?new Date():d)]);} }} className="accent-[#792BFF]" />
                  Repetir toda semana
                </label>
                {isRecurring && (
                  <>
                    <div>
                      <p className="text-[11px] text-gray-400 font-medium mb-2">Dias da semana</p>
                      <div className="flex flex-wrap gap-2">
                        {WEEK_DAYS.map(d => {
                          const active = recurrenceDays.includes(d.iso);
                          return (
                            <button key={d.iso} type="button" onClick={() => setRecurrenceDays(prev => prev.includes(d.iso) ? prev.filter(x=>x!==d.iso) : [...prev, d.iso].sort((a,b)=>a-b))} className={`w-9 h-9 rounded-lg text-xs font-medium border transition ${active ? 'bg-[#792BFF] border-[#792BFF] text-white' : 'bg-[#0D1526] border-white/10 text-gray-400 hover:text-white'}`} title={d.name}>{d.label}</button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] text-gray-500 mt-2">Aparece toda semana nesses dias. Você pode pular só um dia quando quiser.</p>
                    </div>
                    <div>
                      <label className="text-[11px] text-gray-400 font-medium block mb-1.5">Repetir até (opcional)</label>
                      <input type="date" value={recurrenceUntil} onChange={(e)=>setRecurrenceUntil(e.target.value)} className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF]" />
                    </div>
                  </>
                )}
                {editingOccurrenceDate && (
                  <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-2">Você abriu uma ocorrência da série ({editingOccurrenceDate}). "Salvar alterações" atualiza a série inteira; use "Pular este dia" para remover só este dia.</p>
                )}
              </div>
              <div>
                <label className="text-[11px] text-gray-400 font-medium block mb-1.5">Descrição</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Detalhes..." className="w-full bg-[#0D1526] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-gray-100 focus:outline-none focus:border-[#792BFF] resize-none" />
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                {editingOccurrenceDate && editingId && (
                  <button type="button" onClick={() => { const base = reminders.find(r=>r.id===editingId); if (base) void skipOccurrence({ ...base, seriesId: editingId, occurrenceDate: editingOccurrenceDate, isOccurrence: true, reminderTime: base.reminderTime }); }} className="sm:flex-none px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-200 font-medium text-sm hover:bg-amber-500/15">Pular este dia</button>
                )}
                {editingId && !editingOccurrenceDate && (
                  <button type="button" onClick={() => { const base = reminders.find(r=>r.id===editingId); if (base && confirm('Excluir este item?')) { void handleDelete(base as any); setIsModalOpen(false); } }} className="sm:flex-none px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-200 font-medium text-sm hover:bg-red-500/15">Excluir</button>
                )}
                <button type="button" onClick={() => { setIsModalOpen(false); setBulkEditQueue([]); setEditingOccurrenceDate(null); }} className="flex-1 py-3 rounded-xl bg-white/[0.04] text-gray-300 font-medium text-sm hover:bg-white/[0.07]">Cancelar</button>
                <button type="submit" disabled={isSaving} className="flex-1 py-3 rounded-xl bg-[#792BFF] text-white font-medium text-sm hover:bg-[#6a22e6] shadow-[0_10px_24px_rgba(121,43,255,0.25)] disabled:opacity-60">{isSaving ? 'Salvando...' : (editingId ? 'Salvar alterações' : (itemType === 'event' ? 'Criar evento' : 'Criar lembrete'))}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
