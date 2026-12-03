import React from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onOpenConnectModal: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ onOpenConnectModal }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-gold-liquid text-[#161104] text-xs sm:text-sm font-extrabold border border-[#fff3b0] shadow-[0_6px_18px_rgba(245,197,66,0.35)] hover:brightness-105 active:scale-[0.97] transition-all whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Instalar App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <button
        type="button"
        onClick={onOpenConnectModal}
        className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white/10 text-[#fff3b0] text-xs sm:text-sm font-bold border border-[#f5c542]/45 hover:bg-white/15 active:scale-[0.97] transition-all whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Smartphone className="w-4 h-4 shrink-0 text-[#f5c542]" />
        <span>Instalar no iOS</span>
      </button>
    );
  }

  return null;
};
