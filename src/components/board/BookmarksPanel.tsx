"use client";

import { useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Link2,
  Maximize2,
  Minimize2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { nanoid } from "nanoid";
import { useBoardStore } from "@/store/useBoardStore";

const BOOKMARK_COLORS = ["#26f4d0", "#a78bfa", "#fbbf24", "#fb7185", "#38bdf8", "#86efac"];

function getSafeUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export function BookmarksPanel() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [color, setColor] = useState(BOOKMARK_COLORS[0]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [copyStatus, setCopyStatus] = useState<{ id: string; failed: boolean } | null>(null);
  const [creating, setCreating] = useState(false);
  const [wide, setWide] = useState(false);
  const [panelWidth, setPanelWidth] = useState(360);
  const resizeStartRef = useRef<{ x: number; width: number } | null>(null);

  const boards = useBoardStore((s) => s.boards);
  const activeBoardId = useBoardStore((s) => s.activeBoardId);
  const addBookmark = useBoardStore((s) => s.addBookmark);
  const deleteBookmark = useBoardStore((s) => s.deleteBookmark);
  const setShowDocPanel = useBoardStore((s) => s.setShowDocPanel);
  const zenMode = useBoardStore((s) => s.zenMode);
  const bookmarks = boards.find((board) => board.id === activeBoardId)?.bookmarks ?? [];

  const handleOpen = () => {
    setShowDocPanel(false);
    setCreating(false);
    setOpen(true);
  };

  const adjustWidth = (delta: number) => {
    setWide(false);
    setPanelWidth((width) => Math.min(window.innerWidth - 24, Math.max(Math.min(320, window.innerWidth - 24), width + delta)));
  };

  const handleSave = () => {
    if (!content.trim()) {
      setStatus("Add some text before saving.");
      return;
    }

    const id = nanoid(8);
    addBookmark({
      id,
      title: title.trim() || "Saved note",
      content,
      kind: "text",
      color,
      createdAt: Date.now(),
    });
    setExpandedId(id);
    setCreating(false);
    setTitle("");
    setContent("");
    setStatus("");
    setColor(BOOKMARK_COLORS[(BOOKMARK_COLORS.indexOf(color) + 1) % BOOKMARK_COLORS.length]);
  };

  const handleCopyBookmark = async (id: string, value: string) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(value);
      setCopyStatus({ id, failed: false });
    } catch {
      setCopyStatus({ id, failed: true });
    }
    window.setTimeout(() => {
      setCopyStatus((current) => current?.id === id ? null : current);
    }, 1800);
  };

  return open ? (
    <aside
      style={{ width: wide ? "min(760px, calc(100vw - 24px))" : panelWidth }}
      className="fixed right-3 top-[60px] bottom-3 z-40 flex max-w-[calc(100vw-24px)] flex-col border border-[var(--edge)] bg-[var(--hud-bg)] shadow-[var(--panel-shadow)] backdrop-blur-md"
    >
      <div
        role="separator"
        aria-label="Resize bookmarks panel"
        aria-orientation="vertical"
        aria-valuenow={panelWidth}
        tabIndex={0}
        onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          const currentWidth = event.currentTarget.parentElement?.getBoundingClientRect().width ?? panelWidth;
          resizeStartRef.current = { x: event.clientX, width: currentWidth };
          setPanelWidth(currentWidth);
          setWide(false);
        }}
        onPointerMove={(event) => {
          if (!resizeStartRef.current) return;
          const { x, width } = resizeStartRef.current;
          const minWidth = Math.min(320, window.innerWidth - 24);
          setPanelWidth(Math.min(window.innerWidth - 24, Math.max(minWidth, width + x - event.clientX)));
        }}
        onPointerUp={() => {
          resizeStartRef.current = null;
        }}
        onPointerCancel={() => {
          resizeStartRef.current = null;
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            adjustWidth(40);
          } else if (event.key === "ArrowRight") {
            event.preventDefault();
            adjustWidth(-40);
          }
        }}
        className="absolute -left-1 top-0 z-10 h-full w-2 cursor-col-resize touch-none hover:bg-[var(--accent-soft)]"
      />
      <header className="flex items-center justify-between gap-2 border-b border-[var(--line)] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wide">
          <Bookmark className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
          <span className="truncate">Saved bookmarks</span>
          <span className="text-[var(--muted)]">({bookmarks.length})</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!creating && !zenMode && (
            <button
              type="button"
              onClick={() => {
                setCreating(true);
                setStatus("");
              }}
              title="Create a bookmark"
              aria-label="New bookmark"
              className="inline-flex h-7 cursor-pointer items-center gap-1 border border-[var(--line)] px-2 font-mono text-[9px] hover:border-[var(--accent)]"
            >
              <Plus className="h-3 w-3" /> New
            </button>
          )}
          <button
            type="button"
            onClick={() => setWide((value) => !value)}
            aria-label={wide ? "Restore bookmarks panel size" : "Expand bookmarks preview"}
            title={wide ? "Restore panel size" : "Expand preview"}
            className="cursor-pointer p-1 text-[var(--muted)] hover:text-[var(--ink)]"
          >
            {wide ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setCreating(false);
            }}
            aria-label="Hide bookmarks"
            title="Hide bookmarks"
            className="cursor-pointer p-1 text-[var(--muted)] hover:text-[var(--ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-3">
        {creating && !zenMode ? (
          <section className="space-y-2.5 border border-[var(--line)] bg-[var(--surface)] p-3">
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                setStatus("");
              }}
              className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] text-[var(--muted)] hover:text-[var(--ink)]"
            >
              <ArrowLeft className="h-3 w-3" /> Back to bookmarks
            </button>
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wide">New text bookmark</h2>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Title (optional)"
              className="h-8 w-full border border-[var(--line)] bg-[var(--bg)] px-2 font-mono text-[11px] outline-none focus:border-[var(--accent)]"
            />
            <textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="Write or paste text here…"
              rows={8}
              className="w-full resize-y border border-[var(--line)] bg-[var(--bg)] p-2 font-mono text-[11px] leading-relaxed outline-none focus:border-[var(--accent)]"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5" aria-label="Bookmark color">
                {BOOKMARK_COLORS.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Use ${swatch} bookmark color`}
                    aria-pressed={color === swatch}
                    onClick={() => setColor(swatch)}
                    className={`h-4 w-4 cursor-pointer rounded-full border ${color === swatch ? "ring-1 ring-[var(--ink)] ring-offset-1 ring-offset-[var(--surface)]" : "border-transparent"}`}
                    style={{ backgroundColor: swatch }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex h-7 cursor-pointer items-center gap-1 border border-[var(--edge)] bg-[var(--soft)] px-2.5 font-mono text-[10px] font-semibold hover:border-[var(--accent)]"
              >
                <Plus className="h-3 w-3" /> Save bookmark
              </button>
            </div>
            {status && <p role="status" className="font-mono text-[10px] text-[var(--accent-text)]">{status}</p>}
          </section>
        ) : bookmarks.length === 0 ? (
          <div className="flex min-h-40 flex-col items-center justify-center gap-2 text-center">
            <Bookmark className="h-5 w-5 text-[var(--muted)]" />
            <p className="font-mono text-[10px] text-[var(--muted)]">
              {zenMode ? "No saved bookmarks to preview." : "Your saved text bookmarks will appear here."}
            </p>
            {!zenMode && (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="inline-flex cursor-pointer items-center gap-1 border border-[var(--line)] px-2.5 py-1.5 font-mono text-[10px] hover:border-[var(--accent)]"
              >
                <Plus className="h-3 w-3" /> New bookmark
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {bookmarks.map((bookmark) => {
              const selected = expandedId === bookmark.id;
              const safeUrl = bookmark.kind === "url" ? getSafeUrl(bookmark.content) : null;
              return (
                <article
                  key={bookmark.id}
                  className="relative border border-[var(--line)] bg-[var(--surface)]"
                  style={{ borderLeftColor: bookmark.color, borderLeftWidth: 3 }}
                >
                  <div className="flex items-start">
                    <button
                      type="button"
                      aria-expanded={selected}
                      onClick={() => setExpandedId(selected ? null : bookmark.id)}
                      className="min-w-0 flex-1 cursor-pointer px-2.5 py-2 text-left hover:bg-[var(--soft)]"
                    >
                      <span className="flex items-center gap-1.5">
                        {bookmark.kind === "url" ? <Link2 className="h-3 w-3 shrink-0" /> : <FileText className="h-3 w-3 shrink-0" />}
                        <span className="truncate font-mono text-[11px] font-semibold">{bookmark.title}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Copy ${bookmark.title}`}
                      title="Copy bookmark"
                      onClick={() => void handleCopyBookmark(bookmark.id, bookmark.content)}
                      className="m-1 cursor-pointer p-1 text-[var(--muted)] hover:text-[var(--ink)]"
                    >
                      {copyStatus?.id === bookmark.id && !copyStatus.failed
                        ? <Check className="h-3.5 w-3.5 text-emerald-500" />
                        : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${bookmark.title}`}
                      title="Delete bookmark"
                      onClick={() => {
                        deleteBookmark(bookmark.id);
                        if (selected) setExpandedId(null);
                      }}
                      className="m-1 cursor-pointer p-1 text-[var(--muted)] hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {copyStatus?.id === bookmark.id && copyStatus.failed && (
                    <p role="status" className="px-2.5 pb-1 font-mono text-[9px] text-red-400">
                      Could not access the clipboard.
                    </p>
                  )}
                  {selected && (
                    <div className="border-t border-[var(--line)] px-2.5 py-2">
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mb-2 inline-flex items-center gap-1 break-all font-mono text-[10px] text-[var(--accent-text)] underline"
                        >
                          Open link <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : null}
                      <pre className="max-h-[calc(100vh-180px)] overflow-auto whitespace-pre-wrap break-words font-mono text-[10px] leading-relaxed text-[var(--ink-prose)]">
                        {bookmark.content}
                      </pre>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
      <footer className="border-t border-[var(--line)] px-3 py-1.5 font-mono text-[9px] text-[var(--muted)]">
        Bookmarks are saved with this board.
      </footer>
    </aside>
  ) : (
    <button
      type="button"
      onClick={handleOpen}
      aria-label={`Show bookmarks${bookmarks.length ? ` (${bookmarks.length})` : ""}`}
      title="Show saved bookmarks"
      className="fixed right-0 top-1/2 z-40 flex h-[92px] w-10 -translate-y-1/2 cursor-pointer flex-col items-center justify-center gap-2 rounded-l-md border border-r-0 border-[var(--edge)] bg-[var(--hud-bg)] text-[var(--ink)] shadow-[var(--panel-shadow)] backdrop-blur-md hover:border-[var(--accent)]"
    >
      <Bookmark className="h-4 w-4 text-[var(--accent-text)]" />
      <span className="font-mono text-[8px] uppercase tracking-widest [writing-mode:vertical-rl]">
        Saved {bookmarks.length > 0 ? `· ${bookmarks.length}` : ""}
      </span>
    </button>
  );
}
