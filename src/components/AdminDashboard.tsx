import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  Copy,
  Database,
  Download,
  Edit3,
  Gauge,
  LogOut,
  Music,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  AdminAccount,
  AdminUserRecord,
  UserPaymentStatus,
  formatPtBrDate,
  formatPtBrDateTime,
  isValidityExpired,
} from '../models/authModels';

interface AdminDashboardProps {
  admin: AdminAccount;
  token: string;
  onLogout: () => void;
}

type StatusFilter = 'all' | 'pago' | 'pendente';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  admin,
  token,
  onLogout,
}) => {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  // Create / Edit modal state
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formStatus, setFormStatus] = useState<UserPaymentStatus>('pendente');
  const [formCanUploadMp3, setFormCanUploadMp3] = useState(false);
  const [formCanUseObd2, setFormCanUseObd2] = useState(false);
  const [formCode, setFormCode] = useState('');
  const [formRenewTwelve, setFormRenewTwelve] = useState(false);
  const [formExpiresDate, setFormExpiresDate] = useState('');
  const [isSavingForm, setIsSavingForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // SQL modal state
  const [sqlModalOpen, setSqlModalOpen] = useState(false);
  const [sqlText, setSqlText] = useState('');
  const [sqlCopied, setSqlCopied] = useState(false);

  const authHeaders = useCallback(
    () => ({
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    }),
    [token]
  );

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/admin/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.status === 401) {
        onLogout();
        return;
      }
      const data = (await resp.json()) as {
        users?: AdminUserRecord[];
        error?: string;
      };
      if (!resp.ok) {
        setErrorMsg(data.error || 'Falha ao carregar usuários.');
        return;
      }
      setUsers(data.users ?? []);
    } catch {
      setErrorMsg('Erro de rede ao consultar usuários.');
    } finally {
      setIsLoading(false);
    }
  }, [onLogout, token]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const stats = useMemo(() => {
    const total = users.length;
    const paid = users.filter((u) => u.status === 'pago').length;
    const pending = total - paid;
    const totalMedia = users.reduce((acc, u) => acc + u.mediaCount, 0);
    return { total, paid, pending, totalMedia };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        u.accessCode.includes(q)
      );
    });
  }, [searchTerm, statusFilter, users]);

  const openCreateModal = () => {
    setModalMode('create');
    setEditingUserId(null);
    setFormName('');
    setFormEmail('');
    setFormPhone('');
    setFormStatus('pendente');
    setFormCanUploadMp3(false);
    setFormCanUseObd2(false);
    setFormCode('');
    setFormRenewTwelve(false);
    setFormExpiresDate('');
    setFormError(null);
  };

  const openEditModal = (u: AdminUserRecord) => {
    setModalMode('edit');
    setEditingUserId(u.id);
    setFormName(u.name);
    setFormEmail(u.email);
    setFormPhone(u.phone);
    setFormStatus(u.status);
    setFormCanUploadMp3(Boolean(u.canUploadMp3));
    setFormCanUseObd2(Boolean(u.canUseObd2));
    setFormCode(u.accessCode);
    setFormRenewTwelve(false);
    setFormExpiresDate(u.expiresAt.slice(0, 10));
    setFormError(null);
  };

  const handleSaveUserForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSavingForm(true);

    try {
      if (modalMode === 'create') {
        const resp = await fetch('/api/admin/users', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            name: formName.trim(),
            email: formEmail.trim(),
            phone: formPhone.trim(),
            status: formStatus,
            canUploadMp3: formCanUploadMp3,
            canUseObd2: formCanUseObd2,
            accessCode: formCode.trim() || undefined,
            validityMonths: 12,
          }),
        });
        const data = (await resp.json()) as {
          user?: AdminUserRecord;
          error?: string;
        };
        if (!resp.ok || !data.user) {
          setFormError(data.error || 'Erro ao criar usuário.');
          return;
        }
        setUsers((prev) => [data.user!, ...prev]);
        setModalMode(null);
      } else if (modalMode === 'edit' && editingUserId !== null) {
        const resp = await fetch(`/api/admin/users/${editingUserId}`, {
          method: 'PUT',
          headers: authHeaders(),
          body: JSON.stringify({
            name: formName.trim(),
            email: formEmail.trim(),
            phone: formPhone.trim(),
            status: formStatus,
            canUploadMp3: formCanUploadMp3,
            canUseObd2: formCanUseObd2,
            accessCode: formCode.trim(),
            renewTwelveMonths: formRenewTwelve,
            expiresAt:
              !formRenewTwelve && formExpiresDate
                ? new Date(`${formExpiresDate}T23:59:59.000Z`).toISOString()
                : undefined,
          }),
        });
        const data = (await resp.json()) as {
          user?: AdminUserRecord;
          error?: string;
        };
        if (!resp.ok || !data.user) {
          setFormError(data.error || 'Erro ao atualizar usuário.');
          return;
        }
        setUsers((prev) =>
          prev.map((u) => (u.id === editingUserId ? data.user! : u))
        );
        setModalMode(null);
      }
    } catch {
      setFormError('Erro de conexão ao salvar alterações.');
    } finally {
      setIsSavingForm(false);
    }
  };

  const handleToggleStatus = async (u: AdminUserRecord) => {
    const nextStatus: UserPaymentStatus =
      u.status === 'pago' ? 'pendente' : 'pago';
    try {
      const resp = await fetch(`/api/admin/users/${u.id}/status`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!resp.ok) return;
      setUsers((prev) =>
        prev.map((row) =>
          row.id === u.id ? { ...row, status: nextStatus } : row
        )
      );
    } catch {
      // ignore transient error
    }
  };

  const handleToggleMp3Permission = async (u: AdminUserRecord) => {
    const nextVal = !u.canUploadMp3;
    try {
      const resp = await fetch(`/api/admin/users/${u.id}/mp3-permission`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ canUploadMp3: nextVal }),
      });
      if (!resp.ok) return;
      setUsers((prev) =>
        prev.map((row) =>
          row.id === u.id ? { ...row, canUploadMp3: nextVal } : row
        )
      );
    } catch {
      // ignore transient error
    }
  };

  const handleToggleObd2Permission = async (u: AdminUserRecord) => {
    const nextVal = !u.canUseObd2;
    try {
      const resp = await fetch(`/api/admin/users/${u.id}/obd2-permission`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ canUseObd2: nextVal }),
      });
      if (!resp.ok) return;
      setUsers((prev) =>
        prev.map((row) =>
          row.id === u.id ? { ...row, canUseObd2: nextVal } : row
        )
      );
    } catch {
      // ignore transient error
    }
  };

  const handleRegenerateCode = async (u: AdminUserRecord) => {
    try {
      const resp = await fetch(`/api/admin/users/${u.id}/regenerate-code`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ renewValidity: true }),
      });
      const data = (await resp.json()) as {
        user?: { accessCode: string; expiresAt: string };
      };
      if (!resp.ok || !data.user) return;
      setUsers((prev) =>
        prev.map((row) =>
          row.id === u.id
            ? {
                ...row,
                accessCode: data.user!.accessCode,
                expiresAt: data.user!.expiresAt,
              }
            : row
        )
      );
    } catch {
      // ignore transient error
    }
  };

  const handleDeleteUser = async (id: number) => {
    try {
      const resp = await fetch(`/api/admin/users/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) return;
      setUsers((prev) => prev.filter((u) => u.id !== id));
      setDeleteConfirmId(null);
    } catch {
      // ignore
    }
  };

  const handleCopyCode = async (userId: number, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(userId);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleOpenSqlModal = async () => {
    setSqlModalOpen(true);
    if (sqlText) return;
    try {
      const resp = await fetch('/api/admin/sql-schema', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await resp.json()) as { sql?: string };
      if (data.sql) setSqlText(data.sql);
    } catch {
      setSqlText('-- Não foi possível carregar o script SQL.');
    }
  };

  const handleDownloadSql = () => {
    if (!sqlText) return;
    const blob = new Blob([sqlText], { type: 'application/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kit_database.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="min-h-screen flex flex-col text-[#F2F6FF]"
      style={{
        background:
          'linear-gradient(180deg, #06080C 0%, #090C12 50%, #06080C 100%)',
      }}
    >
      {/* Top Admin Header */}
      <header className="w-full bg-[#0C1017] border-b border-[#283244]">
        <div className="max-w-[1440px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#3E0E13] border border-[#FF1E27]/60 flex items-center justify-center shrink-0">
              <ShieldCheck size={20} className="text-[#FF4D55]" />
            </div>
            <div className="min-w-0">
              <h1 className="font-orbitron font-bold text-sm sm:text-base text-[#F2F6FF] truncate">
                K.I.T.T. • PAINEL ADMINISTRATIVO
              </h1>
              <p className="font-mono-tech text-[11px] text-[#00E5FF] truncate">
                {admin.displayName} ({admin.username})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleOpenSqlModal}
              className="min-h-[40px] rounded-xl bg-[#131923] border border-[#283244] hover:border-[#00E5FF] px-3 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10px] text-[#00E5FF] cursor-pointer"
            >
              <Database size={14} />
              SQL BANCO KIT
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[40px] rounded-xl bg-[#22E65A] hover:bg-[#3CF06F] px-3.5 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10px] text-[#06080C] cursor-pointer"
            >
              <Plus size={15} />
              NOVO USUÁRIO
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="min-h-[40px] rounded-xl bg-[#1A2230] border border-[#283244] hover:border-[#FF1E27] px-3 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10px] text-[#FF4D55] cursor-pointer"
            >
              <LogOut size={14} />
              SAIR
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 py-4 flex flex-col gap-4">
        {/* Metrics Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#0C1017] border border-[#283244] p-3.5">
            <span className="font-orbitron font-bold text-[10px] text-[#A7B3C7] block">
              USUÁRIOS CADASTRADOS
            </span>
            <span className="font-mono-tech text-2xl font-bold text-[#F2F6FF] mt-1 block">
              {stats.total}
            </span>
          </div>

          <div className="rounded-2xl bg-[#0C1017] border border-[#22E65A]/40 p-3.5">
            <span className="font-orbitron font-bold text-[10px] text-[#22E65A] block">
              STATUS PAGO
            </span>
            <span className="font-mono-tech text-2xl font-bold text-[#22E65A] mt-1 block">
              {stats.paid}
            </span>
          </div>

          <div className="rounded-2xl bg-[#0C1017] border border-[#E6FF2B]/40 p-3.5">
            <span className="font-orbitron font-bold text-[10px] text-[#E6FF2B] block">
              STATUS PENDENTE
            </span>
            <span className="font-mono-tech text-2xl font-bold text-[#E6FF2B] mt-1 block">
              {stats.pending}
            </span>
          </div>

          <div className="rounded-2xl bg-[#0C1017] border border-[#00E5FF]/40 p-3.5">
            <span className="font-orbitron font-bold text-[10px] text-[#00E5FF] block">
              MÍDIAS NAS GALERIAS
            </span>
            <span className="font-mono-tech text-2xl font-bold text-[#00E5FF] mt-1 block">
              {stats.totalMedia}
            </span>
          </div>
        </section>

        {/* Search & Filters */}
        <section className="rounded-2xl bg-[#0C1017] border border-[#283244] p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#69768E]"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nome, e-mail, telefone ou código..."
              className="w-full h-10 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#00E5FF] outline-none pl-9 pr-3 text-xs text-[#F2F6FF] placeholder:text-[#69768E]"
            />
          </div>

          <div className="flex items-center gap-2">
            {(
              [
                { id: 'all', label: 'TODOS' },
                { id: 'pago', label: 'PAGOS' },
                { id: 'pendente', label: 'PENDENTES' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className="min-h-[38px] px-3 rounded-xl border font-orbitron font-bold text-[10px] cursor-pointer transition-colors"
                style={{
                  backgroundColor:
                    statusFilter === f.id ? '#00E5FF' : '#131923',
                  borderColor: statusFilter === f.id ? '#00E5FF' : '#283244',
                  color: statusFilter === f.id ? '#06080C' : '#A7B3C7',
                }}
              >
                {f.label}
              </button>
            ))}

            <button
              type="button"
              onClick={fetchUsers}
              title="Atualizar lista"
              aria-label="Atualizar lista"
              className="w-10 h-10 rounded-xl bg-[#131923] border border-[#283244] hover:border-[#00E5FF] flex items-center justify-center text-[#00E5FF] cursor-pointer"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </section>

        {errorMsg && (
          <div className="rounded-xl bg-[#3E0E13] border border-[#FF1E27] px-4 py-3 text-xs text-[#FFD4D6]">
            {errorMsg}
          </div>
        )}

        {/* Users Table */}
        <section className="rounded-2xl bg-[#0C1017] border border-[#283244] overflow-hidden">
          {isLoading ? (
            <div className="p-10 text-center font-mono-tech text-xs text-[#A7B3C7]">
              Carregando usuários do banco de dados...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-10 text-center flex flex-col items-center gap-2">
              <Users size={28} className="text-[#69768E]" />
              <p className="font-orbitron font-bold text-xs text-[#A7B3C7]">
                NENHUM USUÁRIO ENCONTRADO
              </p>
              <p className="text-xs text-[#69768E]">
                Cadastre um novo usuário ou ajuste os filtros acima.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#283244] bg-[#090C12] font-orbitron font-bold text-[10px] text-[#A7B3C7]">
                    <th className="py-3 px-3.5">DATA CADASTRO</th>
                    <th className="py-3 px-3.5">NOME</th>
                    <th className="py-3 px-3.5">E-MAIL</th>
                    <th className="py-3 px-3.5">TELEFONE</th>
                    <th className="py-3 px-3.5">STATUS</th>
                    <th className="py-3 px-3.5">CÓDIGO 6 DÍGITOS</th>
                    <th className="py-3 px-3.5">VALIDADE (12 MESES)</th>
                    <th className="py-3 px-3.5">MÍDIAS</th>
                    <th className="py-3 px-3.5">UPLOAD MP3</th>
                    <th className="py-3 px-3.5 text-right">AÇÕES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#283244]/70 text-xs">
                  {filteredUsers.map((u) => {
                    const expired = isValidityExpired(u.expiresAt);
                    const isPaid = u.status === 'pago';
                    const mp3Allowed = Boolean(u.canUploadMp3);
                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-[#131923]/60 transition-colors"
                      >
                        <td className="py-3 px-3.5 font-mono-tech text-[11px] text-[#A7B3C7] whitespace-nowrap">
                          {formatPtBrDateTime(u.createdAt)}
                        </td>

                        <td className="py-3 px-3.5 font-semibold text-[#F2F6FF]">
                          {u.name}
                        </td>

                        <td className="py-3 px-3.5 text-[#A7B3C7]">{u.email}</td>

                        <td className="py-3 px-3.5 font-mono-tech text-[11px] text-[#A7B3C7] whitespace-nowrap">
                          {u.phone}
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className="inline-flex items-center px-2.5 py-1 rounded-lg font-orbitron font-bold text-[10px] border"
                            style={{
                              backgroundColor: isPaid
                                ? 'rgba(34, 230, 90, 0.14)'
                                : 'rgba(230, 255, 43, 0.12)',
                              borderColor: isPaid
                                ? 'rgba(34, 230, 90, 0.5)'
                                : 'rgba(230, 255, 43, 0.5)',
                              color: isPaid ? '#22E65A' : '#E6FF2B',
                            }}
                          >
                            {isPaid ? 'PAGO' : 'PENDENTE'}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="px-2.5 py-1 rounded-lg bg-[#06080C] border border-[#00E5FF]/50 font-mono-tech font-bold text-xs tracking-widest text-[#00E5FF]">
                              {u.accessCode}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(u.id, u.accessCode)}
                              title="Copiar código"
                              className="w-7 h-7 rounded-lg bg-[#131923] border border-[#283244] hover:border-[#00E5FF] flex items-center justify-center text-[#A7B3C7] cursor-pointer"
                            >
                              {copiedId === u.id ? (
                                <Check size={12} className="text-[#22E65A]" />
                              ) : (
                                <Copy size={12} />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRegenerateCode(u)}
                              title="Gerar novo código + renovar 12 meses"
                              className="w-7 h-7 rounded-lg bg-[#131923] border border-[#283244] hover:border-[#E6FF2B] flex items-center justify-center text-[#E6FF2B] cursor-pointer"
                            >
                              <RefreshCw size={12} />
                            </button>
                          </div>
                        </td>

                        <td className="py-3 px-3.5 font-mono-tech text-[11px] whitespace-nowrap">
                          <span
                            className={
                              expired ? 'text-[#FF4D55]' : 'text-[#F2F6FF]'
                            }
                          >
                            {formatPtBrDate(u.expiresAt)}
                          </span>
                          {expired && (
                            <span className="ml-1.5 text-[10px] text-[#FF4D55]">
                              (EXPIRADO)
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3.5 font-mono-tech text-[11px] text-[#00E5FF] whitespace-nowrap">
                          {u.mediaCount}
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleToggleMp3Permission(u)}
                            title={
                              mp3Allowed
                                ? 'Clique para bloquear upload de MP3 deste usuário'
                                : 'Clique para liberar upload de MP3 e pastas para este usuário'
                            }
                            className="inline-flex items-center gap-1.5 min-h-[30px] px-2.5 py-1 rounded-lg font-orbitron font-bold text-[9.5px] border cursor-pointer transition-colors"
                            style={{
                              backgroundColor: mp3Allowed
                                ? 'rgba(0, 229, 255, 0.14)'
                                : '#131923',
                              borderColor: mp3Allowed ? '#00E5FF' : '#283244',
                              color: mp3Allowed ? '#00E5FF' : '#69768E',
                            }}
                          >
                            <Music size={12} />
                            <span>{mp3Allowed ? 'LIBERADO' : 'BLOQUEADO'}</span>
                            {u.mp3Count > 0 && (
                              <span className="font-mono-tech text-[10px] opacity-85">
                                ({u.mp3Count})
                              </span>
                            )}
                          </button>
                        </td>

                        <td className="py-3 px-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleObd2Permission(u)}
                              title={
                                u.canUseObd2
                                  ? 'Clique para bloquear telemetria OBD2 deste usuário'
                                  : 'Clique para liberar telemetria OBD2 para este usuário'
                              }
                              className="min-h-[32px] px-2.5 rounded-lg border font-orbitron font-bold text-[9.5px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                              style={{
                                backgroundColor: u.canUseObd2
                                  ? 'rgba(0, 229, 255, 0.14)'
                                  : '#131923',
                                borderColor: u.canUseObd2 ? '#00E5FF' : '#283244',
                                color: u.canUseObd2 ? '#00E5FF' : '#69768E',
                              }}
                            >
                              <Gauge size={12} />
                              <span>{u.canUseObd2 ? 'OBD2 ON' : 'OBD2 OFF'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleStatus(u)}
                              className="min-h-[32px] px-2.5 rounded-lg border font-orbitron font-bold text-[9.5px] cursor-pointer transition-colors"
                              style={{
                                backgroundColor: isPaid
                                  ? 'rgba(230, 255, 43, 0.12)'
                                  : 'rgba(34, 230, 90, 0.16)',
                                borderColor: isPaid ? '#E6FF2B' : '#22E65A',
                                color: isPaid ? '#E6FF2B' : '#22E65A',
                              }}
                            >
                              {isPaid ? 'PENDENTE' : 'MARCAR PAGO'}
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              title="Editar usuário"
                              aria-label="Editar usuário"
                              className="w-8 h-8 rounded-lg bg-[#131923] border border-[#283244] hover:border-[#00E5FF] flex items-center justify-center text-[#00E5FF] cursor-pointer"
                            >
                              <Edit3 size={14} />
                            </button>

                            {deleteConfirmId === u.id ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u.id)}
                                className="min-h-[32px] px-2 rounded-lg bg-[#FF1E27] font-orbitron font-bold text-[9.5px] text-[#F2F6FF] cursor-pointer"
                              >
                                CONFIRMAR
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(u.id)}
                                title="Excluir usuário"
                                aria-label="Excluir usuário"
                                className="w-8 h-8 rounded-lg bg-[#131923] border border-[#283244] hover:border-[#FF1E27] flex items-center justify-center text-[#FF4D55] cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Modal: Create / Edit User */}
      {modalMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#0C1017] border border-[#283244] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#283244] flex items-center justify-between">
              <h2 className="font-orbitron font-bold text-sm text-[#F2F6FF]">
                {modalMode === 'create'
                  ? 'CADASTRAR NOVO USUÁRIO'
                  : 'EDITAR USUÁRIO'}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="w-9 h-9 rounded-lg bg-[#131923] border border-[#283244] flex items-center justify-center text-[#F2F6FF] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={handleSaveUserForm}
              className="p-5 flex flex-col gap-3.5"
            >
              {formError && (
                <div className="rounded-xl bg-[#3E0E13] border border-[#FF1E27] px-3 py-2 text-xs text-[#FFD4D6]">
                  {formError}
                </div>
              )}

              <div>
                <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1">
                  NOME COMPLETO
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full h-11 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#00E5FF] outline-none px-3.5 text-sm text-[#F2F6FF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1">
                    E-MAIL
                  </label>
                  <input
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full h-11 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#00E5FF] outline-none px-3.5 text-sm text-[#F2F6FF]"
                  />
                </div>

                <div>
                  <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1">
                    TELEFONE
                  </label>
                  <input
                    type="tel"
                    required
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full h-11 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#00E5FF] outline-none px-3.5 text-sm text-[#F2F6FF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1">
                    STATUS DE PAGAMENTO
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as UserPaymentStatus)
                    }
                    className="w-full h-11 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#00E5FF] outline-none px-3 text-sm text-[#F2F6FF]"
                  >
                    <option value="pendente">Pendente</option>
                    <option value="pago">Pago</option>
                  </select>
                </div>

                <div>
                  <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1">
                    CÓDIGO DE 6 DÍGITOS
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required={modalMode === 'edit'}
                      value={formCode}
                      onChange={(e) =>
                        setFormCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder={
                        modalMode === 'create' ? 'Automático (6 dígitos)' : ''
                      }
                      className="flex-1 min-w-0 h-11 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#00E5FF] outline-none px-3 font-mono-tech text-sm tracking-widest text-[#00E5FF]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormCode(
                          String(Math.floor(100000 + Math.random() * 900000))
                        )
                      }
                      title="Sortear 6 dígitos"
                      className="w-11 h-11 rounded-xl bg-[#131923] border border-[#283244] hover:border-[#E6FF2B] flex items-center justify-center text-[#E6FF2B] cursor-pointer"
                    >
                      <RefreshCw size={15} />
                    </button>
                  </div>
                </div>
              </div>

              {/* MP3 Upload Permission Toggle */}
              <div className="rounded-xl bg-[#131923] border border-[#283244] p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="block font-orbitron font-bold text-[10px] text-[#F2F6FF]">
                    UPLOAD DE MÚSICAS MP3 E PASTAS
                  </span>
                  <span className="block text-[11px] text-[#A7B3C7]">
                    Permite ao usuário enviar arquivos MP3 e criar pastas de categorias no painel.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFormCanUploadMp3((v) => !v)}
                  aria-pressed={formCanUploadMp3}
                  className="min-h-[38px] px-3 rounded-lg border font-orbitron font-bold text-[10px] flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: formCanUploadMp3 ? '#00E5FF' : '#06080C',
                    borderColor: formCanUploadMp3 ? '#00E5FF' : '#283244',
                    color: formCanUploadMp3 ? '#06080C' : '#A7B3C7',
                  }}
                >
                  <Music size={13} />
                  {formCanUploadMp3 ? 'LIBERADO' : 'BLOQUEADO'}
                </button>
              </div>

              {/* OBD2 Telemetry Permission Toggle */}
              <div className="rounded-xl bg-[#131923] border border-[#283244] p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="block font-orbitron font-bold text-[10px] text-[#F2F6FF]">
                    TELEMETRIA OBD2 BLUETOOTH
                  </span>
                  <span className="block text-[11px] text-[#A7B3C7]">
                    Libera a seção de Diagnósticos OBD2 com leitura em tempo real, códigos DTC e alertas de voz.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFormCanUseObd2((v) => !v)}
                  aria-pressed={formCanUseObd2}
                  className="min-h-[38px] px-3 rounded-lg border font-orbitron font-bold text-[10px] flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: formCanUseObd2 ? '#00E5FF' : '#06080C',
                    borderColor: formCanUseObd2 ? '#00E5FF' : '#283244',
                    color: formCanUseObd2 ? '#06080C' : '#A7B3C7',
                  }}
                >
                  <Gauge size={13} />
                  {formCanUseObd2 ? 'LIBERADO' : 'BLOQUEADO'}
                </button>
              </div>

              {modalMode === 'edit' && (
                <div className="rounded-xl bg-[#131923] border border-[#283244] p-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1">
                      VALIDADE DO ACESSO
                    </label>
                    <input
                      type="date"
                      value={formExpiresDate}
                      disabled={formRenewTwelve}
                      onChange={(e) => setFormExpiresDate(e.target.value)}
                      className="h-9 rounded-lg bg-[#06080C] border border-[#283244] px-2.5 font-mono-tech text-xs text-[#F2F6FF] disabled:opacity-50"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormRenewTwelve((v) => !v)}
                    className="min-h-[38px] px-3 rounded-lg border font-orbitron font-bold text-[10px] flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: formRenewTwelve ? '#22E65A' : '#06080C',
                      borderColor: formRenewTwelve ? '#22E65A' : '#283244',
                      color: formRenewTwelve ? '#06080C' : '#22E65A',
                    }}
                  >
                    <CalendarClock size={14} />
                    {formRenewTwelve
                      ? '+12 MESES SELECIONADO'
                      : 'RENOVAR +12 MESES'}
                  </button>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="min-h-[42px] px-4 rounded-xl bg-[#131923] border border-[#283244] font-orbitron font-bold text-[11px] text-[#A7B3C7] cursor-pointer"
                >
                  CANCELAR
                </button>
                <button
                  type="submit"
                  disabled={isSavingForm}
                  className="min-h-[42px] px-5 rounded-xl bg-[#00E5FF] hover:bg-[#33ECFF] disabled:opacity-60 font-orbitron font-bold text-[11px] text-[#06080C] cursor-pointer"
                >
                  {isSavingForm ? 'SALVANDO...' : 'SALVAR'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: SQL Schema Script */}
      {sqlModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-3xl max-h-[88vh] rounded-2xl bg-[#0C1017] border border-[#283244] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#283244] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database size={18} className="text-[#00E5FF]" />
                <h2 className="font-orbitron font-bold text-sm text-[#F2F6FF]">
                  INSTRUÇÕES SQL · BANCO KIT (LOCALHOST / USUÁRIO ROMILDO)
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    if (!sqlText) return;
                    await navigator.clipboard.writeText(sqlText);
                    setSqlCopied(true);
                    window.setTimeout(() => setSqlCopied(false), 1800);
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-[#131923] border border-[#283244] hover:border-[#00E5FF] flex items-center gap-1.5 font-orbitron font-bold text-[10px] text-[#00E5FF] cursor-pointer"
                >
                  {sqlCopied ? <Check size={13} /> : <Copy size={13} />}
                  {sqlCopied ? 'COPIADO' : 'COPIAR SQL'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSql}
                  className="min-h-[36px] px-3 rounded-lg bg-[#22E65A] flex items-center gap-1.5 font-orbitron font-bold text-[10px] text-[#06080C] cursor-pointer"
                >
                  <Download size={13} />
                  BAIXAR .SQL
                </button>
                <button
                  type="button"
                  onClick={() => setSqlModalOpen(false)}
                  className="w-9 h-9 rounded-lg bg-[#131923] border border-[#283244] flex items-center justify-center text-[#F2F6FF] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4 bg-[#06080C]">
              <pre className="font-mono-tech text-xs text-[#A7B3C7] whitespace-pre-wrap leading-relaxed">
                {sqlText || 'Carregando script SQL...'}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
