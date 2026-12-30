"use client";

import { useState } from "react";
import { Play, X, FileCode2, FileText } from "lucide-react";
import { useBoardStore } from "@/store/useBoardStore";
import { parseDiagramSnippet } from "@/lib/diagramDsl";
import { getSelectionBox } from "@/lib/geometry";

const DEFAULT_DSL = `Client -> API Gateway: HTTPS
API Gateway -> Auth Service
API Gateway -> AI Agent: Stream
AI Agent -> (Vector DB): RAG
AI Agent -> {Cache Hit?}
{Cache Hit?} -> [Redis]: Yes`;

function renderSimpleMarkdown(md: string) {
  return md.split("\n").map((line, i) => {
    if (line.startsWith("# ")) {
      return (
        <h1 key={i} className="font-mono text-[17px] font-bold mt-2 mb-1.5 pb-1 border-b border-[var(--line)]">
          {line.slice(2)}
        </h1>
      );
    }
    if (line.startsWith("## ")) {
      return (
        <h2 key={i} className="font-mono text-[13px] font-bold mt-3 mb-1 text-[var(--accent-text)]">
          {line.slice(3)}
        </h2>
      );
    }
    if (line.startsWith("- ")) {
      return (
        <li key={i} className="ml-4 list-disc text-[13px] leading-relaxed text-[var(--ink-prose)]">
          {line.slice(2).replace(/\*\*(.+?)\*\*/g, "$1")}
        </li>
      );
    }
    if (!line.trim()) return <div key={i} className="h-2" />;
    return (
      <p key={i} className="text-[13px] leading-relaxed text-[var(--ink-prose)]">
        {line.replace(/\*\*(.+?)\*\*/g, "$1")}
      </p>
    );
  });
}

export function DocPanel() {
  const show = useBoardStore((s) => s.showDocPanel);
  const setShow = useBoardStore((s) => s.setShowDocPanel);
  const boards = useBoardStore((s) => s.boards);
  const activeBoardId = useBoardStore((s) => s.activeBoardId);
  const setMarkdown = useBoardStore((s) => s.setMarkdown);
  const addElements = useBoardStore((s) => s.addElements);

  const [tab, setTab] = useState<"notes" | "dsl">("notes");
  const [preview, setPreview] = useState(false);
  const [dsl, setDsl] = useState(DEFAULT_DSL);
  const [dslStatus, setDslStatus] = useState<string | null>(null);

  if (!show) return null;
  const board = boards.find((b) => b.id === activeBoardId) || boards[0];

  const handleGenerateDiagram = () => {
    const existingBox = getSelectionBox(board.elements);
    const originX = existingBox ? existingBox.minX : 180;
    const originY = existingBox ? existingBox.maxY + 90 : 140;
    const created = parseDiagramSnippet(dsl, originX, originY);
    if (created.length === 0) {
      setDslStatus("Add at least one `A -> B` line.");
      return;
    }
    addElements(created, true);
    setDslStatus(`Inserted ${created.length} shapes & arrows below current diagram!`);
    setTimeout(() => setDslStatus(null), 2600);
  };

  return (
    <aside className="fixed right-3 top-[60px] bottom-3 z-40 w-[330px] max-w-[calc(100vw-24px)] border border-[var(--edge)] bg-[var(--hud-bg)] backdrop-blur-md shadow-[var(--panel-shadow)] flex flex-col">
      <div className="px-3 py-2 border-b border-[var(--line)] flex items-center justify-between gap-2">
        <div className="flex border border-[var(--line)] font-mono text-[10px]">
          <button
            onClick={() => setTab("notes")}
            className={`px-2.5 py-1 flex items-center gap-1 cursor-pointer ${
              tab === "notes"
                ? "bg-[var(--ink)] text-[var(--bg)] font-semibold"
                : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            <FileText className="w-3 h-3" /> Notes
          </button>
          <button
            onClick={() => setTab("dsl")}
            className={`px-2.5 py-1 border-l border-[var(--line)] flex items-center gap-1 cursor-pointer ${
              tab === "dsl"
                ? "bg-[var(--ink)] text-[var(--bg)] font-semibold"
                : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            <FileCode2 className="w-3 h-3" /> Diagram DSL
          </button>
        </div>
        <button
          onClick={() => setShow(false)}
          className="text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {tab === "notes" ? (
        <>
          <div className="px-3 py-1.5 border-b border-[var(--line)] flex items-center justify-between font-mono text-[10px] text-[var(--muted)]">
            <span>Spec / Engineering Notes</span>
            <button
              onClick={() => setPreview((v) => !v)}
              className="px-2 py-0.5 border border-[var(--line)] hover:border-[var(--ink)] text-[var(--ink)] cursor-pointer"
            >
              {preview ? "Edit" : "Preview"}
            </button>
          </div>
          {preview ? (
            <div className="flex-1 overflow-y-auto p-3.5 font-sans">
              {renderSimpleMarkdown(board.markdown)}
            </div>
          ) : (
            <textarea
              value={board.markdown}
              onChange={(e) => setMarkdown(e.target.value)}
              spellCheck={false}
              className="flex-1 w-full p-3.5 bg-transparent font-mono text-[12px] leading-relaxed outline-none resize-none"
              placeholder="# Write your architecture notes here…"
            />
          )}
        </>
      ) : (
        <div className="flex-1 flex flex-col p-3 gap-2.5">
          <p className="font-sans text-[12px] text-[var(--ink-prose)] leading-snug">
            Write quick <code className="font-mono text-[11px] text-[var(--accent-text)]">A -&gt; B: label</code> lines.
            Use <code className="font-mono text-[11px]">(DB)</code> for cylinders and{" "}
            <code className="font-mono text-[11px]">{"{Decision}"}</code> for diamonds.
          </p>
          <textarea
            value={dsl}
            onChange={(e) => setDsl(e.target.value)}
            spellCheck={false}
            className="flex-1 w-full p-2.5 border border-[var(--line)] bg-[var(--surface)] font-mono text-[11.5px] leading-relaxed outline-none resize-none focus:border-[var(--accent)]"
          />
          {dslStatus && (
            <p className="font-mono text-[10.5px] text-[var(--accent-text)]">{dslStatus}</p>
          )}
          <button
            onClick={handleGenerateDiagram}
            className="cta-primary chamfer-sm h-9 w-full text-[11px] uppercase cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" /> Generate on Canvas
          </button>
        </div>
      )}
    </aside>
  );
}
