import { X } from 'lucide-react';

export default function Modal({ open, title, onClose, children }) {
	if (!open) return null;
	return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal" onMouseDown={(event) => event.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">QUICK ACTION</p><h2>{title}</h2></div><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button></div>{children}</div></div>;
}
