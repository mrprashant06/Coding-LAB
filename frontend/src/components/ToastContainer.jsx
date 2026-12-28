import React from "react";
import { IconAlertCircle, IconCheckCircle } from "./Icons";

export default function ToastContainer({ toasts }) {
  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.kind === "err" ? <IconAlertCircle size={17} /> : <IconCheckCircle size={17} />}
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}
