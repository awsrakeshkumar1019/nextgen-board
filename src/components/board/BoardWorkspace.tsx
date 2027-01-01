"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useBoardStore } from "@/store/useBoardStore";
import { TopBar } from "@/components/board/TopBar";
import { Toolbar } from "@/components/board/Toolbar";
import { CanvasStage, insertImageFile } from "@/components/board/CanvasStage";
import { StyleInspector } from "@/components/board/StyleInspector";
import { IconDrawer } from "@/components/board/IconDrawer";
import { DocPanel } from "@/components/board/DocPanel";
import { BookmarksPanel } from "@/components/board/BookmarksPanel";
import { BottomHud } from "@/components/board/BottomHud";
import { BoardModals } from "@/components/board/BoardModals";
import { screenToWorld } from "@/lib/geometry";
import type { ToolType } from "@/types/board";

export function BoardWorkspace() {
  const searchParams = useSearchParams();
  const hydrate = useBoardStore((s) => s.hydrate);
  const hydrated = useBoardStore((s) => s.hydrated);
  const zenMode = useBoardStore((s) => s.zenMode);
  const loadTemplate = useBoardStore((s) => s.loadTemplate);
  const addElement = useBoardStore((s) => s.addElement);
  const getActiveBoard = useBoardStore((s) => s.getActiveBoard);

  const [spacePressed, setSpacePressed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const loadedTplRef = useRef<string | null>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Support optional ?template=<id> query param
  useEffect(() => {
    if (!hydrated) return;
    const tplId = searchParams.get("template");
    if (tplId && loadedTplRef.current !== tplId) {
      loadedTplRef.current = tplId;
      loadTemplate(tplId, "new");
    }
  }, [hydrated, searchParams, loadTemplate]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target instanceof HTMLInputElement &&
        !["button", "checkbox", "color", "file", "hidden", "image", "radio", "range", "reset", "submit"].includes(target.type);
      const isTyping =
        target &&
        (isTextInput ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      const st = useBoardStore.getState();

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        st.setShowCommandPalette(!st.showCommandPalette);
        return;
      }

      if (e.key === "Escape") {
        st.setShowCommandPalette(false);
        st.setShowTemplateModal(false);
        st.setShowExportModal(false);
        st.setShowShortcutsModal(false);
        if (!isTyping) {
          st.setSelectedIds([]);
          st.setActiveTool("select");
        }
        return;
      }

      if (isTyping) return;

      if (e.code === "Space" && !spacePressed) {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      if (e.metaKey || e.ctrlKey) {
        const k = e.key.toLowerCase();
        if (k === "z" && e.shiftKey) {
          e.preventDefault();
          st.redo();
        } else if (k === "y") {
          e.preventDefault();
          st.redo();
        } else if (k === "z") {
          e.preventDefault();
          st.undo();
        } else if (k === "c") {
          e.preventDefault();
          st.copySelected();
        } else if (k === "v") {
          if (st.clipboard.length > 0) {
            st.pasteClipboard();
          }
        } else if (k === "d") {
          e.preventDefault();
          st.duplicateSelected();
        } else if (k === "a") {
          e.preventDefault();
          st.selectAll();
        }
        return;
      }

      if (e.key === "Backspace" || e.key === "Delete" || e.code === "Backspace" || e.code === "Delete") {
        e.preventDefault();
        st.deleteSelected();
        return;
      }

      if (e.key === "?") {
        st.setShowShortcutsModal(!st.showShortcutsModal);
        return;
      }

      if (e.key === "=" || e.key === "+") {
        st.setViewport((p) => ({ ...p, zoom: p.zoom * 1.15 }));
        return;
      }
      if (e.key === "-") {
        st.setViewport((p) => ({ ...p, zoom: p.zoom / 1.15 }));
        return;
      }

      const toolMap: Record<string, ToolType> = {
        v: "select",
        h: "hand",
        r: "rectangle",
        d: "diamond",
        o: "ellipse",
        c: "code",
        f: "frame",
        s: "sticky",
        a: "arrow",
        l: "line",
        p: "freedraw",
        m: "highlighter",
        t: "text",
        e: "eraser",
        k: "laser",
      };
      const mapped = toolMap[e.key.toLowerCase()];
      if (mapped) {
        st.setActiveTool(mapped);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePressed(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [spacePressed]);

  const handleOpenUpload = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const board = getActiveBoard();
    const cx = typeof window !== "undefined" ? window.innerWidth / 2 : 500;
    const cy = typeof window !== "undefined" ? window.innerHeight / 2 : 340;
    const wp = screenToWorld(cx, cy, board.viewport);

    files.forEach((file, idx) => {
      insertImageFile(file, { x: wp.x + idx * 24, y: wp.y + idx * 24 }, addElement);
    });
    e.target.value = "";
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[var(--canvas-bg)] text-[var(--ink)]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.svg,image/svg+xml"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />

      <TopBar onUploadImage={handleOpenUpload} />
      <Toolbar onUploadImage={handleOpenUpload} />
      <main className="relative flex-1 overflow-hidden">
        <CanvasStage spacePressed={spacePressed} />
      </main>
      <StyleInspector />
      <IconDrawer />
      <DocPanel />
      <BookmarksPanel key={zenMode ? "zen" : "normal"} />
      <BottomHud />
      <BoardModals onUploadImage={handleOpenUpload} />
    </div>
  );
}
