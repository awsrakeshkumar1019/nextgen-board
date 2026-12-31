"use client";

import { useRef, useState } from "react";
import {
  Check,
  Clipboard,
  Download,
  FileJson,
  Image as ImageIcon,
  Search,
  Upload,
  X,
} from "lucide-react";
import { useBoardStore } from "@/store/useBoardStore";
import { BOARD_TEMPLATES } from "@/lib/templates";
import { BOARD_ICONS } from "@/lib/icons";
import { downloadBlob, downloadText, exportToPng, exportToSvgString } from "@/lib/export";

export function BoardModals({ onUploadImage }: { onUploadImage: () => void }) {
  const showTemplate = useBoardStore((s) => s.showTemplateModal);
  const setShowTemplate = useBoardStore((s) => s.setShowTemplateModal);
  const showExport = useBoardStore((s) => s.showExportModal);
  const setShowExport = useBoardStore((s) => s.setShowExportModal);
  const showPalette = useBoardStore((s) => s.showCommandPalette);
  const setShowPalette = useBoardStore((s) => s.setShowCommandPalette);
  const showShortcuts = useBoardStore((s) => s.showShortcutsModal);
  const setShowShortcuts = useBoardStore((s) => s.setShowShortcutsModal);

  const loadTemplate = useBoardStore((s) => s.loadTemplate);
  const boards = useBoardStore((s) => s.boards);
  const activeBoardId = useBoardStore((s) => s.activeBoardId);
  const theme = useBoardStore((s) => s.theme);
  const setElements = useBoardStore((s) => s.setElements);
  const setActiveTool = useBoardStore((s) => s.setActiveTool);
  const toggleTheme = useBoardStore((s) => s.toggleTheme);
  const setShowIconDrawer = useBoardStore((s) => s.setShowIconDrawer);
  const setShowDocPanel = useBoardStore((s) => s.setShowDocPanel);
  const createBoard = useBoardStore((s) => s.createBoard);
  const clearCanvas = useBoardStore((s) => s.clearCanvas);

  const board = boards.find((b) => b.id === activeBoardId) || boards[0];

  const [withBg, setWithBg] = useState(true);
  const [pngScale, setPngScale] = useState(2);
  const [copied, setCopied] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [cmdQuery, setCmdQuery] = useState("");
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const safeSlug = board.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "nextgen-board";

  const handleExportPng = async () => {
    const blob = await exportToPng(board.elements, theme, {
      withBackground: withBg,
      gridStyle: withBg ? board.gridStyle : "none",
      scale: pngScale,
    });
    if (blob) {
      downloadBlob(blob, `${safeSlug}.png`);
      setExportMsg("PNG downloaded!");
    } else {
      setExportMsg("Canvas is empty.");
    }
    setTimeout(() => setExportMsg(null), 2200);
  };

  const handleCopyPng = async () => {
    const blob = await exportToPng(board.elements, theme, {
      withBackground: withBg,
      scale: 2,
    });
    if (!blob) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setExportMsg("Clipboard blocked by browser — download PNG instead.");
      setTimeout(() => setExportMsg(null), 2500);
    }
  };

  const handleExportSvg = () => {
    const svg = exportToSvgString(board.elements, theme, withBg);
    downloadText(svg, `${safeSlug}.svg`, "image/svg+xml");
    setExportMsg("SVG vector downloaded!");
    setTimeout(() => setExportMsg(null), 2200);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ name: board.name, elements: board.elements, markdown: board.markdown }, null, 2);
    downloadText(payload, `${safeSlug}.nextgen.json`, "application/json");
    setExportMsg("JSON backup downloaded!");
    setTimeout(() => setExportMsg(null), 2200);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed.elements)) {
          setElements(parsed.elements, true);
          setShowExport(false);
        }
      } catch {
        setExportMsg("Invalid JSON board file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const commands = [
    { label: "New Blank Board", group: "Boards", run: () => createBoard() },
    { label: "Toggle Dark / Light Theme", group: "View", run: () => toggleTheme() },
    { label: `Open Icon Library (${BOARD_ICONS.length} SVG Icons)`, group: "Insert", run: () => setShowIconDrawer(true) },
    { label: "Insert Image or SVG File", group: "Insert", run: () => onUploadImage() },
    { label: "Toggle Docs & Diagram DSL Panel", group: "Panels", run: () => setShowDocPanel(true) },
    { label: "Open Starter Templates", group: "Boards", run: () => setShowTemplate(true) },
    { label: "Export PNG / SVG / JSON", group: "Export", run: () => setShowExport(true) },
    { label: "Tool: Pen (P)", group: "Tools", run: () => setActiveTool("freedraw") },
    { label: "Tool: Highlighter (M)", group: "Tools", run: () => setActiveTool("highlighter") },
    { label: "Tool: Eraser (E)", group: "Tools", run: () => setActiveTool("eraser") },
    { label: "Tool: Code Snippet (C)", group: "Tools", run: () => setActiveTool("code") },
    { label: "Tool: Laser Pointer (K)", group: "Tools", run: () => setActiveTool("laser") },
    { label: "Tool: Sticky Note (S)", group: "Tools", run: () => setActiveTool("sticky") },
    { label: "Tool: Database Cylinder", group: "Tools", run: () => setActiveTool("cylinder") },
    { label: "Tool: Cloud Shape", group: "Tools", run: () => setActiveTool("cloud") },
    { label: "Tool: Frame Container (F)", group: "Tools", run: () => setActiveTool("frame") },
    { label: "Clear Current Canvas", group: "Actions", run: () => clearCanvas() },
  ].filter((c) => c.label.toLowerCase().includes(cmdQuery.toLowerCase()) || c.group.toLowerCase().includes(cmdQuery.toLowerCase()));

  const shortcuts: [string, string][] = [
    ["V", "Select & transform"],
    ["H / Space", "Pan canvas"],
    ["R / D / O", "Rectangle / Diamond / Ellipse"],
    ["F", "Section Frame"],
    ["S", "Sticky Note"],
    ["C", "Code Snippet"],
    ["A / L", "Arrow / Line"],
    ["P / M", "Pen / Highlighter"],
    ["T", "Standalone Text"],
    ["E", "Swipe Eraser"],
    ["K", "Laser Pointer"],
    ["Double-click", "Write text inside any shape/arrow"],
    ["Cmd/Ctrl + Z", "Undo"],
    ["Cmd/Ctrl + Shift + Z", "Redo"],
    ["Cmd/Ctrl + D", "Duplicate selection"],
    ["Cmd/Ctrl + C / V", "Copy / Paste (incl. images!)"],
    ["Cmd/Ctrl + K", "Command Palette"],
    ["Delete / Backspace", "Delete selected"],
    ["?", "Toggle shortcuts"],
  ];

  return (
    <>
      {/* Templates Modal */}
      {showTemplate && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowTemplate(false)}
        >
          <div
            className="w-full max-w-[740px] max-h-[85vh] overflow-hidden flex flex-col border border-[var(--edge)] bg-[var(--surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[var(--line)] flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase text-[var(--accent-text)]">{"//"} blueprints</p>
                <h2 className="font-mono text-[16px] font-bold">Starter Templates</h2>
              </div>
              <button onClick={() => setShowTemplate(false)} className="text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
              {BOARD_TEMPLATES.map((tpl) => (
                <div key={tpl.id} className="border border-[var(--line)] bg-[var(--bg)] p-4 flex flex-col justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 border border-[var(--line)] text-[var(--muted)]">
                      {tpl.category}
                    </span>
                    <h3 className="font-mono text-[14px] font-bold mt-2">{tpl.name}</h3>
                    <p className="font-sans text-[12.5px] text-[var(--ink-prose)] mt-1">{tpl.description}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => loadTemplate(tpl.id, "new")}
                      className="flex-1 h-8 cta-primary chamfer-sm text-[11px] uppercase cursor-pointer"
                    >
                      New Board
                    </button>
                    <button
                      onClick={() => loadTemplate(tpl.id, "replace")}
                      className="flex-1 h-8 border border-[var(--edge)] hover:border-[var(--ink)] font-mono text-[11px] cursor-pointer"
                    >
                      Replace Current
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Export / Import Modal */}
      {showExport && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowExport(false)}
        >
          <div
            className="w-full max-w-[440px] border border-[var(--edge)] bg-[var(--surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[var(--line)] flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase text-[var(--accent-text)]">{"//"} export &amp; backup</p>
                <h2 className="font-mono text-[16px] font-bold">{board.name}</h2>
              </div>
              <button onClick={() => setShowExport(false)} className="text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-4 font-mono text-[12px]">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={withBg}
                    onChange={(e) => setWithBg(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  Include background ({theme})
                </label>
                <select
                  value={pngScale}
                  onChange={(e) => setPngScale(Number(e.target.value))}
                  className="h-7 px-2 border border-[var(--line)] bg-[var(--bg)] text-[11px]"
                >
                  <option value={1}>1× Scale</option>
                  <option value={2}>2× Retina</option>
                  <option value={3}>3× Print</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={handleExportPng}
                  className="h-10 cta-primary chamfer-sm text-[11px] uppercase cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" /> Save PNG
                </button>
                <button
                  onClick={handleCopyPng}
                  className="h-10 border border-[var(--edge)] hover:border-[var(--ink)] flex items-center justify-center gap-1.5 text-[11px] uppercase cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Clipboard className="w-3.5 h-3.5" />}
                  {copied ? "Copied!" : "Copy PNG"}
                </button>
                <button
                  onClick={handleExportSvg}
                  className="h-10 border border-[var(--edge)] hover:border-[var(--ink)] flex items-center justify-center gap-1.5 text-[11px] uppercase cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Save SVG
                </button>
                <button
                  onClick={handleExportJson}
                  className="h-10 border border-[var(--edge)] hover:border-[var(--ink)] flex items-center justify-center gap-1.5 text-[11px] uppercase cursor-pointer"
                >
                  <FileJson className="w-3.5 h-3.5" /> Save JSON
                </button>
              </div>

              <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between">
                <span className="text-[11px] text-[var(--muted)]">Restore from .json file</span>
                <input
                  ref={jsonInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleImportJson}
                />
                <button
                  onClick={() => jsonInputRef.current?.click()}
                  className="px-3 py-1.5 border border-[var(--line)] hover:border-[var(--ink)] inline-flex items-center gap-1.5 text-[11px] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> Import JSON
                </button>
              </div>

              {exportMsg && (
                <p className="text-center text-[11px] text-[var(--accent-text)] font-semibold">{exportMsg}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Command Palette (Cmd+K) */}
      {showPalette && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center pt-[14vh] p-4"
          onClick={() => setShowPalette(false)}
        >
          <div
            className="w-full max-w-[480px] border border-[var(--edge)] bg-[var(--surface)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-3.5 py-3 border-b border-[var(--line)]">
              <Search className="w-4 h-4 text-[var(--muted)]" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Type a command, tool, or action…"
                className="flex-1 bg-transparent font-mono text-[13px] outline-none"
              />
              <span className="font-mono text-[10px] text-[var(--muted)] border border-[var(--line)] px-1.5 py-0.5">
                ESC
              </span>
            </div>
            <div className="max-h-[300px] overflow-y-auto py-1 font-mono text-[12px]">
              {commands.map((cmd) => (
                <button
                  key={cmd.label}
                  onClick={() => {
                    cmd.run();
                    setCmdQuery("");
                    setShowPalette(false);
                  }}
                  className="w-full px-4 py-2 flex items-center justify-between hover:bg-[var(--soft)] cursor-pointer text-left"
                >
                  <span>{cmd.label}</span>
                  <span className="text-[10px] uppercase text-[var(--muted)]">{cmd.group}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Modal */}
      {showShortcuts && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowShortcuts(false)}
        >
          <div
            className="w-full max-w-[520px] border border-[var(--edge)] bg-[var(--surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[var(--line)] flex items-center justify-between">
              <h2 className="font-mono text-[15px] font-bold">Keyboard Shortcuts</h2>
              <button onClick={() => setShowShortcuts(false)} className="text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 max-h-[65vh] overflow-y-auto font-mono text-[11px]">
              {shortcuts.map(([k, desc]) => (
                <div key={k} className="flex items-center justify-between gap-2 py-1 border-b border-[var(--line)]/60">
                  <span className="text-[var(--ink-prose)]">{desc}</span>
                  <kbd className="px-1.5 py-0.5 border border-[var(--edge)] bg-[var(--bg)] text-[10px] shrink-0">
                    {k}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
