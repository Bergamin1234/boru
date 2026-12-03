import React, { useEffect, useRef, useState } from 'react';
import { publicApi } from '../services/api';
import { formatarCpfInput, validarCPF } from '../utils/sharedFormatters';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            auto_select?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: Record<string, unknown>
          ) => void;
        };
      };
    };
  }
}

interface GoogleCpfAuthWidgetProps {
  mode: 'ALUNO' | 'EQUIPE' | 'AGENDAR';
  onSuccess: (data: any) => void;
  buttonLabel?: string;
}

const DEFAULT_GOOGLE_CLIENT_ID =
  '609449698400-jvvt5i7j8iro7kj5glu2ioafr5teueaa.apps.googleusercontent.com';

export const GoogleCpfAuthWidget: React.FC<GoogleCpfAuthWidgetProps> = ({
  mode,
  onSuccess,
  buttonLabel = 'Continuar com Google (Vinculado ao CPF)',
}) => {
  const buttonContainerRef = useRef<HTMLDivElement | null>(null);
  const [clientId, setClientId] = useState<string>(
    (import.meta.env.VITE_GOOGLE_CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID).trim()
  );
  const [configLoaded, setConfigLoaded] = useState<boolean>(Boolean(clientId));
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [infoMsg, setInfoMsg] = useState<string>('');

  // Estado para o passo único de vinculação CPF <-> Conta Google
  const [pendingCredential, setPendingCredential] = useState<string | null>(null);
  const [pendingProfile, setPendingProfile] = useState<{
    email: string;
    name: string;
    picture?: string;
  } | null>(null);
  const [cpfInput, setCpfInput] = useState('');

  // Busca GOOGLE_CLIENT_ID do backend se não vier por VITE_GOOGLE_CLIENT_ID
  useEffect(() => {
    if (clientId) {
      setConfigLoaded(true);
      return;
    }
    publicApi
      .getGoogleAuthConfig()
      .then((res) => {
        if (res.data?.clientId) {
          setClientId(String(res.data.clientId).trim());
        }
      })
      .catch(() => {})
      .finally(() => setConfigLoaded(true));
  }, [clientId]);

  const handleGoogleCredentialResponse = async (response: { credential: string }) => {
    if (!response?.credential) return;
    setLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const res = await publicApi.googleLogin({
        credential: response.credential,
        mode,
      });

      if (res.data?.requiresCpfBinding) {
        setPendingCredential(response.credential);
        setPendingProfile(res.data.googleProfile || null);
        setInfoMsg(
          res.data.mensagem ||
            'Informe seu CPF para vincular permanentemente à sua conta Google.'
        );
        return;
      }

      if (res.data?.ok) {
        onSuccess(res.data);
      }
    } catch (err: any) {
      setErrorMsg(
        err?.response?.data?.erro ||
          'Não foi possível entrar com o Google. Tente novamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Carrega o script oficial Google Identity Services e renderiza o botão
  useEffect(() => {
    if (!clientId || pendingCredential) return;

    const initGsi = () => {
      if (!window.google?.accounts?.id || !buttonContainerRef.current) return;
      buttonContainerRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: handleGoogleCredentialResponse,
      });
      window.google.accounts.id.renderButton(buttonContainerRef.current, {
        theme: 'filled_black',
        size: 'large',
        width: '100%',
        text: 'continue_with',
        shape: 'pill',
        locale: 'pt-BR',
      });
    };

    const existingScript = document.getElementById('google-gsi-client-script');
    if (existingScript) {
      if (window.google?.accounts?.id) {
        initGsi();
      } else {
        existingScript.addEventListener('load', initGsi, { once: true });
      }
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-client-script';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGsi;
    document.head.appendChild(script);
  }, [clientId, pendingCredential, mode]);

  const handleBindCpfSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingCredential) return;
    setErrorMsg('');

    if (!validarCPF(cpfInput)) {
      setErrorMsg('CPF inválido. Digite os 11 dígitos de um CPF real.');
      return;
    }

    setLoading(true);
    try {
      const res = await publicApi.googleBindCpf({
        credential: pendingCredential,
        cpf: cpfInput,
        mode,
      });
      if (res.data?.ok) {
        setPendingCredential(null);
        setPendingProfile(null);
        setCpfInput('');
        onSuccess(res.data);
      }
    } catch (err: any) {
      setErrorMsg(
        err?.response?.data?.erro ||
          'Não foi possível vincular o CPF à sua conta Google.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Passo 2: Modal/Card inline de vinculação única CPF <-> Conta Google
  if (pendingCredential && pendingProfile) {
    return (
      <div className="mt-4 p-4 rounded-2xl bg-[#111114] border border-amber-500/50 space-y-3 shadow-xl">
        <div className="flex items-center gap-3">
          {pendingProfile.picture ? (
            <img
              src={pendingProfile.picture}
              alt={pendingProfile.name}
              className="w-10 h-10 rounded-full border border-amber-400 object-cover shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center text-sm font-black text-amber-300 shrink-0">
              G
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-black text-amber-300 uppercase tracking-wide">
              🔒 Vincular CPF à Conta Google (1 única vez)
            </p>
            <p className="text-[11px] text-zinc-300 truncate">
              {pendingProfile.name} • {pendingProfile.email}
            </p>
          </div>
        </div>

        <p className="text-[11px] text-zinc-400 leading-relaxed">
          {infoMsg ||
            'Cada CPF pode ser vinculado a apenas 1 conta Google. Isso protege sua matrícula e impede contas duplicadas.'}
        </p>

        <form onSubmit={handleBindCpfSubmit} className="space-y-2.5">
          <div>
            <label className="block text-[11px] font-bold text-zinc-300 uppercase mb-1">
              Confirme seu CPF *
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={cpfInput}
              onChange={(e) => setCpfInput(formatarCpfInput(e.target.value))}
              placeholder="000.000.000-00"
              maxLength={14}
              className="w-full bg-[#1A1A1E] border border-amber-500/40 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
            />
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-red-950/50 border border-red-500/40 text-red-300 text-[11px] font-semibold leading-snug">
              ⚠️ {errorMsg}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setPendingCredential(null);
                setPendingProfile(null);
                setErrorMsg('');
              }}
              className="px-3 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-red-600 hover:from-amber-400 hover:to-red-500 text-white text-xs font-black uppercase tracking-wider transition disabled:opacity-50"
            >
              {loading ? 'Validando CPF...' : '✓ Vincular CPF & Entrar'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-2.5">
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-zinc-800" />
        <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
          ou acesso rápido com Google + CPF
        </span>
        <div className="h-px flex-1 bg-zinc-800" />
      </div>

      {clientId ? (
        <div className="space-y-2">
          <div
            ref={buttonContainerRef}
            className="w-full flex justify-center min-h-[42px]"
          />
          <p className="text-[10px] text-center text-zinc-500">
            🛡️ Proteção anti-fraude: sua conta Google fica vinculada de forma única ao seu CPF.
          </p>
        </div>
      ) : configLoaded ? (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() =>
              setInfoMsg(
                'Para ativar o botão Google em produção, configure a variável de ambiente GOOGLE_CLIENT_ID no Render (ou VITE_GOOGLE_CLIENT_ID na Vercel) com o ID OAuth 2.0 do Google Cloud Console.'
              )
            }
            className="w-full py-2.5 px-4 rounded-full bg-white hover:bg-zinc-100 text-zinc-900 font-bold text-xs flex items-center justify-center gap-2.5 shadow-md transition active:scale-95"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            <span>{buttonLabel}</span>
          </button>
          <p className="text-[10px] text-center text-zinc-500">
            🛡️ 1 CPF = 1 Conta Google (bloqueio contra contas duplicadas e aulas experimentais repetidas)
          </p>
        </div>
      ) : null}

      {loading && (
        <p className="text-center text-xs text-amber-400 font-semibold animate-pulse">
          Verificando conta Google e vínculo de CPF...
        </p>
      )}

      {infoMsg && !pendingCredential && (
        <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-[11px] leading-snug">
          ℹ️ {infoMsg}
        </div>
      )}

      {errorMsg && !pendingCredential && (
        <div className="p-2.5 rounded-xl bg-red-950/50 border border-red-500/40 text-red-300 text-[11px] font-semibold leading-snug">
          ⚠️ {errorMsg}
        </div>
      )}
    </div>
  );
};
