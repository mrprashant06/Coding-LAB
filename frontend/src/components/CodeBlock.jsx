import React, { useState } from "react";
import { tokenizeCode } from "../utils/highlighter";
import { IconCheck, IconCopy } from "./Icons";

export default function CodeBlock({ code, lang }) {
  const [copied, setCopied] = useState(false);
  if (!code) return null;
  const tokens = tokenizeCode(code, lang);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    });
  };

  return (
    <div className="code-card">
      <div className="code-head">
        <span>{lang || "code"}</span>
        <button className="code-copy-btn" type="button" onClick={handleCopy}>
          {copied ? <IconCheck size={12} /> : <IconCopy size={12} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="code-pre">
        <code>
          {tokens.map((t, i) =>
            t.cls ? (
              <span key={i} className={t.cls}>
                {t.text}
              </span>
            ) : (
              <React.Fragment key={i}>{t.text}</React.Fragment>
            )
          )}
        </code>
      </pre>
    </div>
  );
}
