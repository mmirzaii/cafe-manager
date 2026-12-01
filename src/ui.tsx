import { ReactNode } from 'react'; import { X } from 'lucide-react';
export const Modal = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => (
  <div className="fixed inset-0 z-50 bg-black/40 flex items-end" onClick={onClose}>
    <div className="bg-bg w-full max-h-[90vh] overflow-auto rounded-t-3xl p-4 space-y-3" onClick={e => e.stopPropagation()}>
      <div className="flex justify-between items-center"><b className="text-lg">{title}</b><button onClick={onClose}><X /></button></div>{children}
    </div></div>);
export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block"><span className="text-sm text-muted">{label}</span>{children}</label>);
export const Stat = ({ label, value, tone }: { label: string; value: string; tone?: string }) => (
  <div className="card"><div className="text-xs text-muted">{label}</div><div className={`text-lg font-bold mt-1 ${tone ?? ''}`}>{value}</div></div>);
