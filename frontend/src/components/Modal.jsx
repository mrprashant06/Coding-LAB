import React, { useEffect } from "react";
import { IconX } from "./Icons";

export default function Modal({ modal, onClose }) {
  useEffect(() => {
    if (!modal) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal, onClose]);

  if (!modal) return null;

  return (
    <div
      className="modal-root"
      role="dialog"
      aria-modal="true"
      aria-labelledby="codinglab-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-head">
          <div className="modal-title-wrap">
            <img src="/logo-icon.svg" alt="" className="modal-brand" aria-hidden="true" />
            <h3 id="codinglab-modal-title">{modal.title}</h3>
          </div>
          <button className="icon-btn" type="button" title="Close dialog" onClick={onClose}>
            <IconX size={16} />
          </button>
        </div>
        <div className="modal-body">{modal.body}</div>
        <div className="modal-footer">
          {modal.footer || (
            <button className="btn" type="button" onClick={onClose}>
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
