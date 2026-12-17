import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  LogIn,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import {
  AdminAccount,
  AuthSession,
  UserAccount,
  formatPtBrDate,
} from '../models/authModels';

type AuthTab = 'login' | 'register' | 'admin';

interface AuthLandingPageProps {
  onAuthenticated: (session: AuthSession) => void;
}

export const AuthLandingPage: React.FC<AuthLandingPageProps> = ({
  onAuthenticated,
}) => {
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginCode, setLoginCode] = useState('');

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [registeredResult, setRegisteredResult] = useState<{
    token: string;
    user: UserAccount;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Admin state
  const [adminNeedsSetup, setAdminNeedsSetup] = useState(false);
  const [adminStatusLoading, setAdminStatusLoading] = useState(false);
  const [adminUsername, setAdminUsername] = useState('');
  const [adminDisplayName, setAdminDisplayName] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');

  useEffect(() => {
    if (activeTab !== 'admin') return;
    let active = true;
    setAdminStatusLoading(true);
    fetch('/api/admin/bootstrap-status')
      .then((r) => r.json())
      .then((data: { needsSetup?: boolean }) => {
        if (active) {
          setAdminNeedsSetup(Boolean(data.needsSetup));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAdminStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab]);

  const switchTab = (tab: AuthTab) => {
    setActiveTab(tab);
    setErrorMsg(null);
  };

  const handleUserLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: loginIdentifier.trim(),
          accessCode: loginCode.trim(),
        }),
      });
      const data = (await resp.json()) as {
        token?: string;
        user?: UserAccount;
        error?: string;
      };
      if (!resp.ok || !data.token || !data.user) {
        setErrorMsg(data.error || 'Falha ao autenticar no sistema.');
        return;
      }
      onAuthenticated({
        role: 'user',
        token: data.token,
        user: data.user,
      });
    } catch {
      setErrorMsg('Erro de conexão com o servidor.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUserRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const resp = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          email: regEmail.trim(),
          phone: regPhone.trim(),
        }),
      });
      const data = (await resp.json()) as {
        token?: string;
        user?: UserAccount;
        error?: string;
      };
      if (!resp.ok || !data.token || !data.user) {
        setErrorMsg(data.error || 'Não foi possível concluir o cadastro.');
        return;
      }
      setRegisteredResult({ token: data.token, user: data.user });
    } catch {
      setErrorMsg('Erro de conexão ao registrar usuário.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (adminPassword !== adminConfirmPassword) {
      setErrorMsg('As senhas digitadas não conferem.');
      return;
    }
    setIsSubmitting(true);
    try {
      const resp = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: adminUsername.trim(),
          displayName: adminDisplayName.trim() || 'Administrador K.I.T.T.',
          password: adminPassword,
        }),
      });
      const data = (await resp.json()) as {
        token?: string;
        admin?: AdminAccount;
        error?: string;
      };
      if (!resp.ok || !data.token || !data.admin) {
        setErrorMsg(data.error || 'Erro ao configurar acesso administrador.');
        return;
      }
      onAuthenticated({
        role: 'admin',
        token: data.token,
        admin: data.admin,
      });
    } catch {
      setErrorMsg('Erro de conexão ao configurar administrador.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const resp = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: adminUsername.trim(),
          password: adminPassword,
        }),
      });
      const data = (await resp.json()) as {
        token?: string;
        admin?: AdminAccount;
        error?: string;
      };
      if (!resp.ok || !data.token || !data.admin) {
        setErrorMsg(data.error || 'Login ou senha do administrador inválidos.');
        return;
      }
      onAuthenticated({
        role: 'admin',
        token: data.token,
        admin: data.admin,
      });
    } catch {
      setErrorMsg('Erro de conexão com o painel administrativo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-4 text-[#F2F6FF]"
      style={{
        background:
          'radial-gradient(circle at top, #101827 0%, #06080C 58%, #040508 100%)',
      }}
    >
      <div className="w-full max-w-md rounded-[22px] bg-[#0C1017] border border-[#283244] shadow-2xl overflow-hidden">
        {/* Top Scanner Strip */}
        <div className="px-6 pt-6 pb-4 border-b border-[#283244]/80 text-center">
          <div className="flex justify-center gap-1.5 mb-4">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
              <span
                key={idx}
                className="h-1.5 w-6 rounded-full"
                style={{
                  backgroundColor:
                    idx === 3 || idx === 4 ? '#FF1E27' : 'rgba(255, 30, 39, 0.28)',
                  boxShadow:
                    idx === 3 || idx === 4 ? '0 0 10px #FF1E27' : undefined,
                }}
              />
            ))}
          </div>
          <h1 className="font-orbitron font-bold text-lg sm:text-xl tracking-wide text-[#F2F6FF]">
            K.I.T.T. • TESLA COCKPIT
          </h1>
          <p className="font-mono-tech text-[11px] text-[#00E5FF] mt-1">
            SISTEMA MULTIUSUÁRIO · ACESSO COM CÓDIGO DE 6 DÍGITOS
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 border-b border-[#283244] bg-[#090C12]">
          <button
            type="button"
            onClick={() => switchTab('login')}
            className="min-h-[46px] flex items-center justify-center gap-1.5 font-orbitron font-bold text-[11px] cursor-pointer transition-colors border-b-2"
            style={{
              borderBottomColor: activeTab === 'login' ? '#00E5FF' : 'transparent',
              color: activeTab === 'login' ? '#00E5FF' : '#A7B3C7',
              backgroundColor:
                activeTab === 'login' ? 'rgba(0, 229, 255, 0.08)' : 'transparent',
            }}
          >
            <LogIn size={14} />
            ENTRAR
          </button>

          <button
            type="button"
            onClick={() => switchTab('register')}
            className="min-h-[46px] flex items-center justify-center gap-1.5 font-orbitron font-bold text-[11px] cursor-pointer transition-colors border-b-2"
            style={{
              borderBottomColor:
                activeTab === 'register' ? '#22E65A' : 'transparent',
              color: activeTab === 'register' ? '#22E65A' : '#A7B3C7',
              backgroundColor:
                activeTab === 'register'
                  ? 'rgba(34, 230, 90, 0.08)'
                  : 'transparent',
            }}
          >
            <UserPlus size={14} />
            CADASTRAR
          </button>

          <button
            type="button"
            onClick={() => switchTab('admin')}
            className="min-h-[46px] flex items-center justify-center gap-1.5 font-orbitron font-bold text-[11px] cursor-pointer transition-colors border-b-2"
            style={{
              borderBottomColor: activeTab === 'admin' ? '#FF4D55' : 'transparent',
              color: activeTab === 'admin' ? '#FF4D55' : '#A7B3C7',
              backgroundColor:
                activeTab === 'admin' ? 'rgba(255, 30, 39, 0.08)' : 'transparent',
            }}
          >
            <ShieldCheck size={14} />
            ADMIN
          </button>
        </div>

        <div className="p-6">
          {errorMsg && (
            <div className="mb-4 rounded-xl bg-[#3E0E13]/80 border border-[#FF1E27] px-3.5 py-2.5 text-xs text-[#FFD4D6]">
              {errorMsg}
            </div>
          )}

          {/* TAB: LOGIN */}
          {activeTab === 'login' && (
            <form onSubmit={handleUserLogin} className="flex flex-col gap-4">
              <div>
                <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1.5">
                  E-MAIL OU TELEFONE CADASTRADO
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#69768E]"
                  />
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="seu@email.com ou (11) 99999-9999"
                    className="w-full h-12 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#00E5FF] outline-none pl-10 pr-4 text-sm text-[#F2F6FF] placeholder:text-[#69768E]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1.5">
                  CÓDIGO DE ACESSO (6 DÍGITOS)
                </label>
                <div className="relative">
                  <KeyRound
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#00E5FF]"
                  />
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    maxLength={6}
                    pattern="\d{6}"
                    value={loginCode}
                    onChange={(e) =>
                      setLoginCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="000000"
                    className="w-full h-12 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#00E5FF] outline-none pl-10 pr-4 font-mono-tech text-lg tracking-[0.35em] text-[#00E5FF] placeholder:text-[#69768E]/60"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[48px] mt-1 rounded-xl bg-[#00E5FF] hover:bg-[#33ECFF] disabled:opacity-60 font-orbitron font-bold text-xs text-[#06080C] flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <LogIn size={16} />
                {isSubmitting ? 'AUTENTICANDO...' : 'ACESSAR MEU COCKPIT'}
              </button>

              <p className="text-[11px] text-[#69768E] text-center leading-relaxed">
                Ainda não possui código? Selecione{' '}
                <button
                  type="button"
                  onClick={() => switchTab('register')}
                  className="text-[#22E65A] underline cursor-pointer"
                >
                  Cadastrar
                </button>{' '}
                para gerar seu código de 6 dígitos com validade de 12 meses.
              </p>
            </form>
          )}

          {/* TAB: REGISTER */}
          {activeTab === 'register' && !registeredResult && (
            <form onSubmit={handleUserRegister} className="flex flex-col gap-4">
              <div>
                <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1.5">
                  NOME COMPLETO
                </label>
                <div className="relative">
                  <User
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#69768E]"
                  />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Digite seu nome"
                    className="w-full h-12 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#22E65A] outline-none pl-10 pr-4 text-sm text-[#F2F6FF] placeholder:text-[#69768E]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1.5">
                  E-MAIL
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#69768E]"
                  />
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="nome@exemplo.com"
                    className="w-full h-12 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#22E65A] outline-none pl-10 pr-4 text-sm text-[#F2F6FF] placeholder:text-[#69768E]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1.5">
                  TELEFONE / WHATSAPP
                </label>
                <div className="relative">
                  <Phone
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#69768E]"
                  />
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full h-12 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#22E65A] outline-none pl-10 pr-4 text-sm text-[#F2F6FF] placeholder:text-[#69768E]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[48px] mt-1 rounded-xl bg-[#22E65A] hover:bg-[#3CF06F] disabled:opacity-60 font-orbitron font-bold text-xs text-[#06080C] flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <UserPlus size={16} />
                {isSubmitting ? 'GERANDO CÓDIGO...' : 'CADASTRAR E GERAR CÓDIGO'}
              </button>
            </form>
          )}

          {/* TAB: REGISTER SUCCESS (6-DIGIT ACCESS CODE ISSUED) */}
          {activeTab === 'register' && registeredResult && (
            <div className="flex flex-col gap-4 text-center">
              <div className="rounded-2xl bg-[#131923] border border-[#22E65A]/60 p-4 flex flex-col items-center gap-2">
                <span className="font-orbitron font-bold text-[11px] text-[#22E65A]">
                  CADASTRO REALIZADO COM SUCESSO
                </span>
                <p className="text-xs text-[#A7B3C7]">
                  Guarde seu código exclusivo de 6 dígitos. Ele será solicitado em
                  todos os seus próximos acessos:
                </p>

                <div className="my-2 px-5 py-3 rounded-xl bg-[#06080C] border border-[#00E5FF] font-mono-tech text-3xl font-bold tracking-[0.3em] text-[#00E5FF]">
                  {registeredResult.user.accessCode}
                </div>

                <button
                  type="button"
                  onClick={() => handleCopyCode(registeredResult.user.accessCode)}
                  className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#1A2230] border border-[#283244] hover:border-[#00E5FF] flex items-center gap-2 font-orbitron font-bold text-[10px] text-[#F2F6FF] cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check size={14} className="text-[#22E65A]" />
                      CÓDIGO COPIADO
                    </>
                  ) : (
                    <>
                      <Copy size={14} className="text-[#00E5FF]" />
                      COPIAR CÓDIGO
                    </>
                  )}
                </button>

                <div className="w-full pt-3 mt-1 border-t border-[#283244]/80 grid grid-cols-2 gap-2 text-left text-[11px] font-mono-tech">
                  <div>
                    <span className="text-[#69768E] block text-[10px]">STATUS</span>
                    <span className="text-[#E6FF2B] uppercase">
                      {registeredResult.user.status}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#69768E] block text-[10px]">
                      VALIDADE (12 MESES)
                    </span>
                    <span className="text-[#F2F6FF]">
                      {formatPtBrDate(registeredResult.user.expiresAt)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onAuthenticated({
                    role: 'user',
                    token: registeredResult.token,
                    user: registeredResult.user,
                  })
                }
                className="min-h-[48px] rounded-xl bg-[#00E5FF] hover:bg-[#33ECFF] font-orbitron font-bold text-xs text-[#06080C] flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <LogIn size={16} />
                ENTRAR NO MEU COCKPIT AGORA
              </button>
            </div>
          )}

          {/* TAB: ADMIN */}
          {activeTab === 'admin' && (
            <>
              {adminStatusLoading ? (
                <div className="py-10 text-center font-mono-tech text-xs text-[#A7B3C7]">
                  Verificando módulo administrativo...
                </div>
              ) : adminNeedsSetup ? (
                <form onSubmit={handleAdminSetup} className="flex flex-col gap-3.5">
                  <div className="rounded-xl bg-[#131923] border border-[#E6FF2B]/50 px-3.5 py-2.5 text-xs text-[#E6FF2B]">
                    Primeiro acesso detectado: defina abaixo o login e a senha
                    do Administrador para proteger o painel CRUD.
                  </div>

                  <div>
                    <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1">
                      LOGIN / E-MAIL DO ADMIN
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      placeholder="admin@seudominio.com"
                      className="w-full h-11 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#FF4D55] outline-none px-3.5 text-sm text-[#F2F6FF]"
                    />
                  </div>

                  <div>
                    <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1">
                      NOME DE EXIBIÇÃO
                    </label>
                    <input
                      type="text"
                      value={adminDisplayName}
                      onChange={(e) => setAdminDisplayName(e.target.value)}
                      placeholder="Administrador K.I.T.T."
                      className="w-full h-11 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#FF4D55] outline-none px-3.5 text-sm text-[#F2F6FF]"
                    />
                  </div>

                  <div>
                    <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1">
                      SENHA DO ADMIN (MÍN. 8 CARACTERES)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-11 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#FF4D55] outline-none px-3.5 text-sm text-[#F2F6FF]"
                    />
                  </div>

                  <div>
                    <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1">
                      CONFIRMAR SENHA
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={adminConfirmPassword}
                      onChange={(e) => setAdminConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-11 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#FF4D55] outline-none px-3.5 text-sm text-[#F2F6FF]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="min-h-[48px] mt-1 rounded-xl bg-[#FF1E27] hover:bg-[#FF3B43] disabled:opacity-60 font-orbitron font-bold text-xs text-[#F2F6FF] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <ShieldCheck size={16} />
                    {isSubmitting
                      ? 'SALVANDO...'
                      : 'CRIAR ADMIN E ENTRAR NO PAINEL'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleAdminLogin} className="flex flex-col gap-4">
                  <div>
                    <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1.5">
                      LOGIN / E-MAIL DO ADMINISTRADOR
                    </label>
                    <input
                      type="text"
                      required
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      placeholder="Login do administrador"
                      className="w-full h-12 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#FF4D55] outline-none px-4 text-sm text-[#F2F6FF] placeholder:text-[#69768E]"
                    />
                  </div>

                  <div>
                    <label className="block font-orbitron font-bold text-[10px] text-[#A7B3C7] mb-1.5">
                      SENHA DO ADMINISTRADOR
                    </label>
                    <input
                      type="password"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-12 rounded-xl bg-[#131923] border border-[#283244] focus:border-[#FF4D55] outline-none px-4 text-sm text-[#F2F6FF] placeholder:text-[#69768E]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="min-h-[48px] mt-1 rounded-xl bg-[#FF1E27] hover:bg-[#FF3B43] disabled:opacity-60 font-orbitron font-bold text-xs text-[#F2F6FF] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <ShieldCheck size={16} />
                    {isSubmitting ? 'VERIFICANDO...' : 'ENTRAR NO PAINEL ADMIN'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
