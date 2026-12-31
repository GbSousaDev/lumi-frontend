import React, { useState, useEffect } from 'react';
import { 
  Calendar as CalendarIcon, 
  CheckSquare, 
  FolderKanban, 
  Target, 
  BarChart3, 
  Settings, 
  Search, 
  Bell, 
  Plus, 
  Sparkles, 
  ChevronLeft, 
  ChevronRight, 
  Trash2, 
  Award,
  X,
  Cloud,
  Smartphone,
  Monitor
} from 'lucide-react';

interface Reminder {
  id?: number;
  title: string;
  description: string;
  reminderTime: string;
  completed: boolean;
  createdBy: string;
}

interface Project {
  id: number;
  name: string;
  tasksCount: number;
  completedCount: number;
  progress: number;
  color: string;
}

export default function App() {
  const [loading, setLoading] = useState(true);
  
  // Lê a aba inicial pela URL (Hash/Path) para que mude ao navegar
  const getTabFromHash = () => {
    const hash = window.location.hash.replace('#', '');
    const validTabs = ['inicio', 'calendario', 'tarefas', 'projetos', 'metas', 'estatisticas', 'configuracoes'];
    return validTabs.includes(hash) ? hash : 'inicio';
  };

  const [activeTab, setActiveTab] = useState<string>(getTabFromHash());
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const normalizeApiUrl = (value: string) => value.trim().replace(/\/+$/, '');
  const defaultApiUrl = () => {
    const envUrl = import.meta.env.VITE_API_URL;
    if (envUrl) return normalizeApiUrl(envUrl);
    if (typeof window !== 'undefined' && !window.location.hostname.includes('localhost')) {
      return 'https://lumi-backend-gd4y.onrender.com';
    }
    return 'http://localhost:8080';
  };
  const [apiUrl, setApiUrl] = useState(
    normalizeApiUrl(localStorage.getItem('lumi_api_url') || defaultApiUrl())
  );
  const [isCloudConnected, setIsCloudConnected] = useState(false);
  const [isLoadingReminders, setIsLoadingReminders] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusKind, setStatusKind] = useState<'ok' | 'error' | 'info'>('info');

  const [notionStatus, setNotionStatus] = useState<{ configured: boolean; message: string } | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [reminderDate, setReminderDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reminderTime, setReminderTime] = useState('09:00');
  const [category, setCategory] = useState('Estudos');

  const [projects] = useState<Project[]>([
    { id: 1, name: 'Estudos', tasksCount: 12, completedCount: 9, progress: 75, color: 'bg-[#792BFF]' },
    { id: 2, name: 'Treinos', tasksCount: 8, completedCount: 5, progress: 63, color: 'bg-emerald-500' },
    { id: 3, name: 'Trabalho', tasksCount: 10, completedCount: 2, progress: 20, color: 'bg-blue-500' },
    { id: 4, name: 'Vida Pessoal', tasksCount: 6, completedCount: 1, progress: 17, color: 'bg-amber-500' }
  ]);

  // Atualiza a aba quando o usuário clica em voltar/avançar no navegador
  useEffect(() => {
    const handleHashChange = () => {
      setActiveTab(getTabFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const changeTab = (tabId: string) => {
    setActiveTab(tabId);
    window.location.hash = tabId; // Atualiza a URL (ex: localhost:3001/#calendario)
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

﻿  const fetchNotionStatus = async () => {
    try {
      const response = await fetch(`${apiUrl}/api/integrations/notion/status`);
      if (!response.ok) return;
      const data = await response.json();
      setNotionStatus({ configured: !!data.configured, message: String(data.message || '') });
    } catch {
      // endpoint opcional (compatibilidade com backend antigo)
    }
  };

  const fetchReminders = async (silent = false) => {
    if (!silent) setIsLoadingReminders(true);
    try {
      const response = await fetch(`${apiUrl}/api/reminders`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      setReminders(Array.isArray(data) ? data : []);
      setIsCloudConnected(true);
      setStatusKind('ok');
      setStatusMessage(silent ? null : 'Sincronizado com o servidor.');
      void fetchNotionStatus();
    } catch (error) {
      console.error('Erro ao buscar lembretes:', error);
      setIsCloudConnected(false);
      setStatusKind('error');
      setStatusMessage('Não foi possível conectar ao servidor. Verifique a URL da API.');
    } finally {
      if (!silent) setIsLoadingReminders(false);
    }
  };

  useEffect(() => {
    fetchReminders();
    const interval = setInterval(() => fetchReminders(true), 15000);
    return () => clearInterval(interval);
  }, [apiUrl]);

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setStatusKind('error');
      setStatusMessage('O título é obrigatório.');
      return;
    }
    if (!reminderDate || !reminderTime) {
      setStatusKind('error');
      setStatusMessage('Data e horário são obrigatórios.');
      return;
    }

    const reminderDateTime = `${reminderDate}T${reminderTime}:00`;
    const newReminder = {
      title: trimmedTitle,
      description: description.trim(),
      reminderTime: reminderDateTime,
      completed: false,
      createdBy: 'lumi-web'
    };

    setIsSaving(true);
    try {
      const response = await fetch(`${apiUrl}/api/reminders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newReminder)
      });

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
      setStatusKind('ok');
      setStatusMessage('Lembrete salvo no servidor.');
      await fetchReminders(true);
    } catch (error) {
      console.error('Erro ao criar lembrete:', error);
      setStatusKind('error');
      setStatusMessage('Falha ao salvar no servidor. Nada foi marcado como salvo.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id?: number) => {
    if (!id) return;
    const previous = reminders;
    setReminders(prev => prev.filter(r => r.id !== id));
    try {
      const response = await fetch(`${apiUrl}/api/reminders/${id}`, { method: 'DELETE' });
      if (!response.ok && response.status !== 204) {
        throw new Error(`HTTP ${response.status}`);
      }
      setStatusKind('ok');
      setStatusMessage('Lembrete removido.');
    } catch (error) {
      console.error('Erro ao deletar:', error);
      setReminders(previous);
      setStatusKind('error');
      setStatusMessage('Não foi possível remover no servidor. A lista foi restaurada.');
    }
  };

  const toggleComplete = async (id?: number) => {
    if (!id) return;
    const current = reminders.find(r => r.id === id);
    if (!current) return;
    const nextCompleted = !current.completed;

    setReminders(prev => prev.map(r => r.id === id ? { ...r, completed: nextCompleted } : r));
    try {
      const response = await fetch(`${apiUrl}/api/reminders/${id}/complete`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: nextCompleted })
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const updated = await response.json();
      setReminders(prev => prev.map(r => r.id === id ? { ...r, ...updated } : r));
    } catch (error) {
      console.error('Erro ao atualizar lembrete:', error);
      setReminders(prev => prev.map(r => r.id === id ? { ...r, completed: !nextCompleted } : r));
      setStatusKind('error');
      setStatusMessage('Não foi possível atualizar no servidor.');
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-[#080817] flex flex-col items-center justify-center z-50 select-none animate-fadeIn">
        <div className="relative flex items-center justify-center">
          <div className="absolute w-24 h-24 bg-[#792BFF]/20 rounded-full blur-2xl animate-pulse" />
          <div className="w-[45px] h-[45px] rounded-2xl bg-[#080817] border-2 border-[#792BFF] shadow-2xl shadow-[#792BFF]/50 flex items-center justify-center transform animate-bounce duration-1000">
            <svg className="w-6 h-6 text-[#792BFF] drop-shadow-[0_0_8px_rgba(121,43,255,0.8)]" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
            </svg>
          </div>
        </div>
        <h1 className="text-white font-semibold text-base tracking-widest mt-6 opacity-90 animate-pulse">LUMI</h1>
        <p className="text-xs text-purple-400 font-medium mt-1">Carregando navegação...</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#080817] text-gray-100 font-sans overflow-hidden select-none antialiased animate-fadeIn">
      
      {/* SIDEBAR */}
      <aside className="w-64 border-r border-white/[0.06] bg-[#0b0b1a] flex flex-col justify-between p-5 z-20">
        <div>
          <div className="flex items-center gap-3.5 px-2 py-3 mb-8">
            <div className="w-[45px] h-[45px] rounded-2xl bg-[#080817] border-2 border-[#792BFF] shadow-lg shadow-[#792BFF]/30 flex items-center justify-center transform transition-transform hover:scale-105">
              <svg className="w-6 h-6 text-[#792BFF] drop-shadow-[0_0_8px_rgba(121,43,255,0.8)]" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
              </svg>
            </div>
            <div>
              <h1 className="font-semibold text-base tracking-tight text-white">Lumi</h1>
              <p className="text-[10px] text-gray-400 font-medium">Cloud & Notion Sync</p>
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
            ].map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => changeTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-xs transition-all transform active:scale-98 ${
                    isActive 
                      ? 'bg-[#792BFF] text-white font-semibold shadow-md shadow-[#792BFF]/25' 
                      : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.03]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-gray-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Status da nuvem */}
        <div className="border-t border-white/[0.06] pt-4 space-y-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.02] border border-white/[0.04] text-[11px]">
            <Cloud className={`w-3.5 h-3.5 ${isCloudConnected ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`} />
            <span className="text-gray-300 font-medium truncate">
              {isCloudConnected ? 'Servidor sincronizado' : 'Offline / verifique a URL'}
            </span>
          </div>

          <div className="flex items-center gap-3 p-2 rounded-xl bg-white/[0.02] border border-white/[0.04]">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#792BFF] to-indigo-600 flex items-center justify-center font-bold text-xs text-white shadow-inner">
              GB
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-gray-200 truncate">Gabriel</p>
              <p className="text-[10px] text-[#792BFF] font-medium">PC & Mobile Synced</p>
            </div>
          </div>
        </div>
      </aside>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="flex-1 flex flex-col bg-[#080817] overflow-hidden animate-slideUp">
        
        <header className="h-16 border-b border-white/[0.06] px-8 flex items-center justify-between bg-[#080817]/80 backdrop-blur-md">
          <div className="flex items-center gap-3 w-80">
            <div className="flex items-center gap-2.5 bg-[#0e0e22] px-3.5 py-2 rounded-xl border border-white/[0.06] text-gray-400 w-full focus-within:border-[#792BFF] transition-colors">
              <Search className="w-3.5 h-3.5 text-gray-400" />
              <input type="text" placeholder="Pesquisar..." className="bg-transparent border-none text-xs text-gray-200 focus:outline-none w-full" />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button className="w-9 h-9 rounded-xl bg-[#0e0e22] border border-white/[0.06] flex items-center justify-center text-gray-400 hover:text-white transition-colors relative">
              <Bell className="w-4 h-4" />
              <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#792BFF]" />
            </button>
            <button 
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#792BFF] hover:bg-[#6822df] text-white font-medium text-xs flex items-center gap-2 shadow-md shadow-[#792BFF]/20 transition-all transform active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" /> Novo lembrete
            </button>
          </div>
        </header>

        <div className="flex-1 p-8 overflow-y-auto">
          
          {activeTab === 'inicio' && (
            <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn">
              
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                
                <div className="xl:col-span-2 bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] shadow-xl">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h2 className="text-base font-semibold text-white">Setembro 2025</h2>
                      <p className="text-xs text-gray-400">Sincronizado entre PC e Celular</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex gap-1 text-gray-400 bg-[#0e0e22] p-1 rounded-lg border border-white/[0.06]">
                        <ChevronLeft className="w-3.5 h-3.5 hover:text-white cursor-pointer" />
                        <ChevronRight className="w-3.5 h-3.5 hover:text-white cursor-pointer" />
                      </div>
                      <div className="flex gap-1 bg-[#0e0e22] p-0.5 rounded-lg border border-white/[0.06] text-xs">
                        <button className="px-3 py-1 rounded-md bg-[#792BFF] text-white font-medium">Mês</button>
                        <button className="px-3 py-1 rounded-md text-gray-400 hover:text-white">Semana</button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-gray-400 mb-3">
                    <span>D</span><span>S</span><span>T</span><span>Q</span><span>Q</span><span>S</span><span>S</span>
                  </div>
                  <div className="grid grid-cols-7 gap-2 text-center text-xs">
                    {Array.from({ length: 35 }, (_, i) => {
                      const day = i - 2;
                      const isCurrent = day === 17;
                      return (
                        <div 
                          key={i} 
                          className={`py-2.5 rounded-xl transition-all ${
                            isCurrent 
                              ? 'bg-[#792BFF] text-white font-semibold shadow-md shadow-[#792BFF]/30' 
                              : day > 0 && day <= 30 
                                ? 'hover:bg-white/[0.03] text-gray-300 bg-[#0e0e22]/50 border border-white/[0.03]' 
                                : 'text-gray-700'
                          }`}
                        >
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
                      <button onClick={() => changeTab('calendario')} className="text-xs text-[#792BFF] hover:underline font-medium">Ver todos</button>
                    </div>

                    <div className="space-y-2.5">
                      {isLoadingReminders ? (
                        <p className="text-xs text-gray-500 italic py-6 text-center">Carregando lembretes...</p>
                      ) : reminders.length === 0 ? (
                        <p className="text-xs text-gray-500 italic py-6 text-center">Nenhum lembrete salvo ainda.</p>
                      ) : (
                        reminders.map(r => (
                          <div key={r.id} className="p-3 rounded-xl bg-[#792BFF]/10 border border-[#792BFF]/30 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-2 h-2 rounded-full bg-[#792BFF] animate-pulse" />
                              <div>
                                <h4 className="text-xs font-semibold text-white">{r.title}</h4>
                                <p className="text-[10px] text-purple-300">{r.description || 'Sincronizado'}{r.reminderTime ? ` · ${new Date(r.reminderTime).toLocaleString('pt-BR')}` : ''}</p>
                              </div>
                            </div>
                            <button onClick={() => handleDelete(r.id)} className="text-gray-500 hover:text-red-400">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-gray-400">
                    <span className="flex items-center gap-1"><Monitor className="w-3.5 h-3.5" /> PC ⇄ <Smartphone className="w-3.5 h-3.5" /> Celular</span>
                    <span className="text-emerald-400 font-medium">● Notion Sync</span>
                  </div>
                </div>

              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                
                <div className="bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] shadow-xl">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Projetos</h3>
                    <button onClick={() => changeTab('projetos')} className="text-xs text-[#792BFF] font-medium hover:underline">+ Novo</button>
                  </div>

                  <div className="space-y-3">
                    {projects.map(p => (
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
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Estatísticas</h3>
                    <span className="text-xs text-gray-400">Este mês ▾</span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 mb-6">
                    <div className="p-3.5 rounded-xl bg-[#0e0e22]/60 border border-white/[0.04] text-center">
                      <p className="text-[11px] text-gray-400 mb-1">Concluídas</p>
                      <p className="text-lg font-bold text-white">42</p>
                      <span className="text-[10px] text-emerald-400 font-medium">+12%</span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#0e0e22]/60 border border-white/[0.04] text-center">
                      <p className="text-[11px] text-gray-400 mb-1">Pendentes</p>
                      <p className="text-lg font-bold text-white">18</p>
                      <span className="text-[10px] text-rose-400 font-medium">-5%</span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#0e0e22]/60 border border-white/[0.04] text-center">
                      <p className="text-[11px] text-gray-400 mb-1">Total</p>
                      <p className="text-lg font-bold text-white">60</p>
                      <span className="text-[10px] text-purple-400 font-medium">+7%</span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#792BFF]/10 border border-[#792BFF]/30 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-semibold text-white">Sincronização Ativa</h4>
                      <p className="text-[10px] text-purple-300">PC, web e celular (PWA) com a mesma API.</p>
                    </div>
                    <Award className="w-6 h-6 text-amber-400" />
                  </div>
                </div>

              </div>

            </div>
          )}

          {activeTab === 'calendario' && (
            <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white">Calendário Inteligente</h2>
                  <p className="text-xs text-gray-400">Sincronizado na nuvem</p>
                </div>
                <button onClick={() => setIsModalOpen(true)} className="px-4 py-2 rounded-xl bg-[#792BFF] text-white text-xs font-medium">
                  + Novo Evento
                </button>
              </div>
              <div className="bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] h-[500px] flex items-center justify-center text-gray-500">
                Grade de horários integrada com a API online.
              </div>
            </div>
          )}

          {activeTab === 'tarefas' && (
            <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white">Lista de tarefas</h2>
                  <p className="text-xs text-gray-400">Gerencie seus lembretes sincronizados</p>
                </div>
                <button onClick={() => setIsModalOpen(true)} className="px-4 py-2 rounded-xl bg-[#792BFF] text-white text-xs font-medium">
                  + Adicionar Tarefa
                </button>
              </div>

              <div className="bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] space-y-2.5">
                {statusMessage && (
                  <div className={`text-[11px] px-3 py-2 rounded-lg border ${statusKind === 'error' ? 'bg-red-500/10 border-red-500/30 text-red-300' : statusKind === 'ok' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-white/5 border-white/10 text-gray-300'}`}>
                    {statusMessage}
                  </div>
                )}
                {isLoadingReminders ? (
                  <p className="text-xs text-gray-500 italic py-8 text-center">Carregando lembretes...</p>
                ) : reminders.length === 0 ? (
                  <p className="text-xs text-gray-500 italic py-8 text-center">Nenhum lembrete na nuvem.</p>
                ) : (
                  reminders.map(r => (
                    <div key={r.id} className="p-3.5 rounded-xl bg-[#0e0e22]/60 border border-white/[0.04] flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <input 
                          type="checkbox" 
                          checked={r.completed} 
                          onChange={() => toggleComplete(r.id)}
                          className="w-4 h-4 accent-[#792BFF] rounded cursor-pointer"
                        />
                        <div>
                          <h4 className={`text-xs font-semibold ${r.completed ? 'line-through text-gray-500' : 'text-white'}`}>{r.title}</h4>
                          <p className="text-[10px] text-gray-400">{r.description || 'Sem descrição'}</p>
                        </div>
                      </div>
                      <button onClick={() => handleDelete(r.id)} className="text-gray-500 hover:text-red-400">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'projetos' && (
            <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn">
              <h2 className="text-xl font-bold text-white">Meus projetos</h2>
              <div className="grid grid-cols-2 gap-6">
                {projects.map(p => (
                  <div key={p.id} className="bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] space-y-3">
                    <h3 className="text-sm font-bold text-white">{p.name}</h3>
                    <p className="text-xs text-gray-400">{p.tasksCount} tarefas vinculadas</p>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
                        <div className={`h-full ${p.color}`} style={{ width: `${p.progress}%` }} />
                      </div>
                      <span className="text-xs font-semibold text-gray-300">{p.progress}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'metas' && (
            <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn">
              <h2 className="text-xl font-bold text-white">Metas pessoais</h2>
              <div className="bg-[#0b0b1a] p-12 rounded-2xl border border-white/[0.06] text-center">
                <Target className="w-10 h-10 text-[#792BFF] mx-auto mb-3" />
                <h3 className="text-sm font-bold text-white">Nenhuma meta definida</h3>
                <p className="text-xs text-gray-400 mt-1">Acompanhe objetivos de longo prazo (em breve).</p>
              </div>
            </div>
          )}

          {activeTab === 'estatisticas' && (
            <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn">
              <h2 className="text-xl font-bold text-white">Estatísticas Detalhadas</h2>
              <div className="bg-[#0b0b1a] p-8 rounded-2xl border border-white/[0.06] text-center space-y-3">
                <BarChart3 className="w-12 h-12 text-[#792BFF] mx-auto" />
                <h3 className="text-base font-bold text-white">70% de Produtividade Média</h3>
                <p className="text-xs text-gray-400">Sincronização em nuvem ativa e funcionando.</p>
              </div>
            </div>
          )}

          {activeTab === 'configuracoes' && (
            <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn">
              <h2 className="text-xl font-bold text-white">Configurações de Nuvem</h2>
              <div className="bg-[#0b0b1a] p-6 rounded-2xl border border-white/[0.06] space-y-4">
                <div>
                  <label className="text-xs text-gray-400 font-medium block mb-1.5">URL do backend (API Lumi)</label>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={apiUrl}
                      onChange={e => {
                        setApiUrl(e.target.value);
                        localStorage.setItem('lumi_api_url', e.target.value);
                      }}
                      className="flex-1 bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#792BFF]"
                    />
                    <button 
                      onClick={fetchReminders}
                      className="px-4 py-2 bg-[#792BFF] text-white rounded-xl text-xs font-medium hover:bg-[#6822df]"
                    >
                      Testar
                    </button>
                  </div>
                  <p className="text-[10px] text-gray-500 mt-1">Insira a URL pública do backend (Render). Ex.: https://seu-backend.onrender.com</p>
                  {statusMessage && (
                    <p className={`text-[10px] mt-2 ${statusKind === 'error' ? 'text-red-300' : statusKind === 'ok' ? 'text-emerald-300' : 'text-gray-400'}`}>{statusMessage}</p>
                  )}
                </div>

                                <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#0e0e22]/50 border border-white/[0.04]">
                  <div>
                    <h4 className="text-xs font-semibold text-white">Sincroniza?o Notion</h4>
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

      {/* MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
          <div className="bg-[#0b0b1a] border border-white/[0.08] p-6 rounded-2xl w-[380px] shadow-2xl animate-scaleUp">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#792BFF]" /> Novo lembrete
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateReminder} className="space-y-3.5">
              {statusMessage && (
                <div className={`text-[11px] px-3 py-2 rounded-lg border ${statusKind === 'error' ? 'bg-red-500/10 border-red-500/30 text-red-300' : statusKind === 'ok' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-white/5 border-white/10 text-gray-300'}`}>
                  {statusMessage}
                </div>
              )}
              <div>
                <label className="text-[11px] text-gray-400 font-medium block mb-1">Título</label>
                <input 
                  type="text" 
                  value={title} 
                  onChange={e => setTitle(e.target.value)} 
                  required
                  placeholder="Ex: Falar com o Bugio" 
                  className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#792BFF]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] text-gray-400 font-medium block mb-1">Data</label>
                  <input 
                    type="date" 
                    value={reminderDate}
                    onChange={e => setReminderDate(e.target.value)}
                    className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#792BFF]"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400 font-medium block mb-1">Horário</label>
                  <input 
                    type="time" 
                    value={reminderTime}
                    onChange={e => setReminderTime(e.target.value)}
                    className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#792BFF]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] text-gray-400 font-medium block mb-1">Categoria</label>
                <select 
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#792BFF]"
                >
                  <option>Estudos</option>
                  <option>Treinos</option>
                  <option>Trabalho</option>
                  <option>Vida Pessoal</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] text-gray-400 font-medium block mb-1">Descrição</label>
                <textarea 
                  value={description} 
                  onChange={e => setDescription(e.target.value)} 
                  rows={2}
                  placeholder="Detalhes..." 
                  className="w-full bg-[#0e0e22] border border-white/[0.06] rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#792BFF] resize-none"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-white/[0.03] text-gray-400 font-medium text-xs hover:bg-white/[0.06]"
                >
                  Cancelar
                </button>
                <button 
                  type="submit" 
                  disabled={isSaving}
                  className="flex-1 py-2.5 rounded-xl bg-[#792BFF] text-white font-medium text-xs hover:bg-[#6822df] shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSaving ? 'Salvando...' : 'Salvar lembrete'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
