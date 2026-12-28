import React, { useEffect, useRef } from "react";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { sql } from "@codemirror/lang-sql";
import { oneDark } from "@codemirror/theme-one-dark";

function langExtension(lang) {
  const k = String(lang || "javascript").toLowerCase();
  if (k === "java") return java();
  if (k === "sql" || k === "mysql") return sql();
  if (k === "typescript" || k === "ts") return javascript({ typescript: true });
  return javascript();
}

export default function CodeEditor({
  value,
  language = "javascript",
  theme = "dark",
  fontSize = 13,
  readOnly = false,
  onChange,
  onRunShortcut,
}) {
  const hostRef = useRef(null);
  const viewRef = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onRunRef = useRef(onRunShortcut);
  onRunRef.current = onRunShortcut;

  useEffect(() => {
    if (!hostRef.current) return undefined;
    const baseTheme = EditorView.theme({
      "&": {
        fontSize: `${fontSize}px`,
        height: "100%",
        backgroundColor: theme === "dark" ? "#0B0F14" : "#FFFFFF",
        color: theme === "dark" ? "#E6EDF3" : "#1F2937",
      },
      ".cm-gutters": {
        backgroundColor: theme === "dark" ? "#0D131A" : "#F8FAFC",
        borderRight: `1px solid ${theme === "dark" ? "#1E2733" : "#D8DEE6"}`,
        color: theme === "dark" ? "#6E7681" : "#7F8FA4",
      },
      ".cm-activeLine": {
        backgroundColor: theme === "dark" ? "rgba(91, 140, 255, 0.08)" : "rgba(49, 95, 203, 0.06)",
      },
      ".cm-activeLineGutter": {
        backgroundColor: theme === "dark" ? "rgba(91, 140, 255, 0.14)" : "rgba(49, 95, 203, 0.10)",
      },
    });

    const extensions = [
      basicSetup,
      langExtension(language),
      baseTheme,
      EditorView.lineWrapping,
      EditorState.readOnly.of(readOnly),
      keymap.of([
        {
          key: "Mod-Enter",
          run: () => {
            onRunRef.current?.();
            return true;
          },
        },
      ]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          onChangeRef.current?.(update.state.doc.toString());
        }
      }),
    ];
    if (theme === "dark") extensions.push(oneDark);

    const view = new EditorView({
      state: EditorState.create({ doc: value || "", extensions }),
      parent: hostRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Rebuild cleanly when language, theme, fontSize, or readOnly changes
  }, [language, theme, fontSize, readOnly]);

  // Sync external value changes (e.g., reset starter code or reopen submission)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const cur = view.state.doc.toString();
    if (value !== cur) {
      view.dispatch({
        changes: { from: 0, to: cur.length, insert: value || "" },
      });
    }
  }, [value]);

  return <div ref={hostRef} style={{ width: "100%", height: "100%" }} />;
}
