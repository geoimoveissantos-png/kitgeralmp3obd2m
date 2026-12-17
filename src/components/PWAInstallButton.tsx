import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="min-h-[44px] rounded-xl bg-[#0B3542] border border-[#00E5FF]/60 hover:border-[#00E5FF] px-3 py-1.5 flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
      >
        <Download size={15} className="text-[#00E5FF]" />
        <span className="font-orbitron font-bold text-[11px] text-[#00E5FF] whitespace-nowrap">
          INSTALAR APP
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[44px] rounded-xl bg-[#1A2230] border border-[#00E5FF]/50 px-3 py-1.5 flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
        >
          <Download size={15} className="text-[#00E5FF]" />
          <span className="font-orbitron font-bold text-[11px] text-[#00E5FF] whitespace-nowrap">
            INSTALAR iOS
          </span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#0C1017] border border-[#283244] p-5 text-[#F2F6FF] shadow-2xl">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-orbitron font-bold text-sm text-[#00E5FF]">
                  Instalar no iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Fechar"
                  className="p-1 text-[#A7B3C7] hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <p className="text-sm text-[#A7B3C7] leading-relaxed">
                1. Toque no botão <strong>Compartilhar</strong> na barra do
                Safari.
                <br />
                2. Role para baixo e toque em{' '}
                <strong>Adicionar à Tela de Início</strong>.
              </p>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
