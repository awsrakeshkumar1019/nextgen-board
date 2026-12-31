"use client";

import { useState } from "react";
import {
  ChevronDown,
  Command,
  Copy,
  Download,
  FileText,
  LayoutTemplate,
  Maximize2,
  Minimize2,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  ImagePlus,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggleButton } from "@/components/ThemeToggleButton";
import { useBoardStore } from "@/store/useBoardStore";

export function TopBar({ onUploadImage }: { onUploadImage: () => void }) {
  const boards = useBoardStore((s) => s.boards);
  const activeBoardId = useBoardStore((s) => s.activeBoardId);
  const switchBoard = useBoardStore((s) => s.switchBoard);
  const createBoard = useBoardStore((s) => s.createBoard);
  const renameBoard = useBoardStore((s) => s.renameBoard);
  const duplicateBoard = useBoardStore((s) => s.duplicateBoard);
  const deleteBoard = useBoardStore((s) => s.deleteBoard);
  const undo = useBoardStore((s) => s.undo);
  const redo = useBoardStore((s) => s.redo);
  const pastLen = useBoardStore((s) => s.past.length);
  const futureLen = useBoardStore((s) => s.future.length);
  const showDocPanel = useBoardStore((s) => s.showDocPanel);
  const setShowDocPanel = useBoardStore((s) => s.setShowDocPanel);
  const setShowTemplateModal = useBoardStore((s) => s.setShowTemplateModal);
  const setShowExportModal = useBoardStore((s) => s.setShowExportModal);
  const setShowCommandPalette = useBoardStore((s) => s.setShowCommandPalette);
  const zenMode = useBoardStore((s) => s.zenMode);
  const setZenMode = useBoardStore((s) => s.setZenMode);

  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState("");

  const activeBoard = boards.find((b) => b.id === activeBoardId) || boards[0];

  if (zenMode) {
    return (
      <button
        onClick={() => setZenMode(false)}
        className="fixed top-3 right-3 z-40 h-8 px-3 border border-[var(--edge)] bg-[var(--hud-bg)] backdrop-blur-md font-mono text-[11px] flex items-center gap-1.5 cursor-pointer hover:border-[var(--ink)]"
      >
        <Minimize2 className="w-3.5 h-3.5" /> Exit Zen
      </button>
    );
  }

  return (
    <header className="relative z-40 h-[52px] shrink-0 border-b border-[var(--line)] bg-[var(--hud-bg)] backdrop-blur-md px-3 flex items-center justify-between gap-2">
      {/* Left: Logo + Board switcher */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={() => useBoardStore.getState().setViewport({ x: 255, y: 120, zoom: 0.9 })}
          title="NextGen Board — Reset View"
          className="flex items-center gap-2 pr-2 border-r border-[var(--line)] shrink-0 hover:opacity-80 transition-opacity cursor-pointer"
        >
          <BrandLogo size={22} />
          <span className="hidden sm:inline font-mono text-[12px] font-bold tracking-tight">
            nextgen<span className="text-[var(--muted)] font-normal">/board</span>
          </span>
        </button>

        {/* Active Board Dropdown */}
        <div className="relative">
          {renaming ? (
            <input
              autoFocus
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => {
                renameBoard(activeBoard.id, nameDraft);
                setRenaming(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  renameBoard(activeBoard.id, nameDraft);
                  setRenaming(false);
                }
                if (e.key === "Escape") setRenaming(false);
              }}
              className="h-8 px-2 border border-[var(--accent)] bg-[var(--surface)] font-mono text-[12px] font-semibold outline-none w-[160px]"
            />
          ) : (
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="h-8 px-2.5 border border-[var(--line)] hover:border-[var(--ink)] bg-[var(--surface)] flex items-center gap-2 font-mono text-[12px] font-semibold max-w-[180px] sm:max-w-[230px] cursor-pointer transition-colors"
            >
              <span className="truncate">{activeBoard.name}</span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[var(--muted)]" />
            </button>
          )}

          {menuOpen && (
            <div
              className="absolute left-0 top-[40px] w-[260px] border border-[var(--edge)] bg-[var(--surface-elevated)] shadow-xl z-50 font-mono text-[12px]"
              onMouseLeave={() => setMenuOpen(false)}
            >
              <div className="px-3 py-2 border-b border-[var(--line)] flex items-center justify-between">
                <span className="text-[10px] uppercase text-[var(--muted)]">Your Boards ({boards.length})</span>
                <button
                  onClick={() => {
                    createBoard();
                    setMenuOpen(false);
                  }}
                  className="text-[11px] font-semibold text-[var(--accent-text)] inline-flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> New
                </button>
              </div>
              <div className="max-h-[240px] overflow-y-auto py-1">
                {boards.map((b) => (
                  <div
                    key={b.id}
                    className={`flex items-center justify-between px-3 py-1.5 group ${
                      b.id === activeBoard.id
                        ? "bg-[var(--soft)] font-semibold"
                        : "hover:bg-[var(--soft)]/60"
                    }`}
                  >
                    <button
                      onClick={() => {
                        switchBoard(b.id);
                        setMenuOpen(false);
                      }}
                      className="flex-1 text-left truncate cursor-pointer"
                    >
                      {b.name}
                    </button>
                    <div className="flex items-center gap-1 opacity-60 group-hover:opacity-100">
                      <button
                        title="Duplicate board"
                        onClick={() => {
                          duplicateBoard(b.id);
                          setMenuOpen(false);
                        }}
                        className="p-1 hover:text-[var(--accent-text)] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      {boards.length > 1 && (
                        <button
                          title="Delete board"
                          onClick={() => deleteBoard(b.id)}
                          className="p-1 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-[var(--line)] p-1.5 flex gap-1">
                <button
                  onClick={() => {
                    setNameDraft(activeBoard.name);
                    setRenaming(true);
                    setMenuOpen(false);
                  }}
                  className="flex-1 py-1.5 border border-[var(--line)] hover:border-[var(--ink)] text-[11px] cursor-pointer"
                >
                  Rename current
                </button>
                <button
                  onClick={() => {
                    useBoardStore.getState().clearCanvas();
                    setMenuOpen(false);
                  }}
                  className="flex-1 py-1.5 border border-[var(--line)] hover:border-red-500 hover:text-red-500 text-[11px] cursor-pointer"
                >
                  Clear canvas
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Undo / Redo */}
        <div className="hidden sm:flex items-center border border-[var(--line)] bg-[var(--surface)]">
          <button
            onClick={undo}
            disabled={pastLen === 0}
            title="Undo (Cmd/Ctrl+Z)"
            className="w-8 h-8 flex items-center justify-center disabled:opacity-30 hover:bg-[var(--soft)] cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={futureLen === 0}
            title="Redo (Cmd/Ctrl+Shift+Z)"
            className="w-8 h-8 flex items-center justify-center border-l border-[var(--line)] disabled:opacity-30 hover:bg-[var(--soft)] cursor-pointer disabled:cursor-not-allowed"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => setShowCommandPalette(true)}
          title="Command Palette (Cmd/Ctrl+K)"
          className="hidden lg:inline-flex items-center gap-2 h-8 px-2.5 border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--ink)] font-mono text-[11px] text-[var(--muted)] cursor-pointer"
        >
          <Command className="w-3 h-3" /> Search… <span className="opacity-60">⌘K</span>
        </button>

        <button
          onClick={() => setShowTemplateModal(true)}
          title="Starter Templates"
          className="h-8 px-2.5 border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--ink)] font-mono text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LayoutTemplate className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Templates</span>
        </button>

        <button
          onClick={onUploadImage}
          title="Add SVG / Image"
          className="hidden sm:inline-flex h-8 w-8 items-center justify-center border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--ink)] cursor-pointer"
        >
          <ImagePlus className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => setShowDocPanel(!showDocPanel)}
          title="Toggle Markdown Notes & Diagram DSL"
          className={`h-8 px-2.5 border font-mono text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            showDocPanel
              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
              : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--ink)]"
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Docs</span>
        </button>

        <ThemeToggleButton compact />

        <button
          onClick={() => setZenMode(true)}
          title="Zen Presentation Mode"
          className="hidden sm:inline-flex h-8 w-8 items-center justify-center border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--ink)] cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => setShowExportModal(true)}
          className="cta-primary export-button chamfer-sm h-8 px-3 text-[11px] uppercase cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Export</span>
        </button>
      </div>
    </header>
  );
}
