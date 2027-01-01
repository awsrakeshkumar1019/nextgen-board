"use client";

import { create } from "zustand";
import { nanoid } from "nanoid";
import type {
  BoardDocument,
  BoardBookmark,
  BoardElement,
  GridStyle,
  ThemeMode,
  ToolStyle,
  ToolType,
  Viewport,
} from "@/types/board";
import { getAnchorPoint } from "@/lib/geometry";
import { BOARD_TEMPLATES } from "@/lib/templates";

const STORAGE_KEY = "nextgen-board-workspace-v1";
const THEME_KEY = "nextgen-board-theme-v1";

function createInitialBoard(): BoardDocument {
  const tpl = BOARD_TEMPLATES[0];
  return {
    id: "default-board",
    name: "AI Agent Architecture",
    elements: tpl.elements(),
    markdown: tpl.markdown,
    bookmarks: [],
    viewport: { x: 255, y: 120, zoom: 0.9 },
    gridStyle: "dots",
    snapToGrid: false,
    updatedAt: Date.now(),
  };
}

function updateBoundArrows(elements: BoardElement[], movedIds: Set<string>): BoardElement[] {
  const elMap = new Map<string, BoardElement>();
  for (const el of elements) elMap.set(el.id, el);

  return elements.map((el) => {
    if (el.type !== "arrow" && el.type !== "line") return el;
    const startBound = el.startBinding && movedIds.has(el.startBinding.elementId);
    const endBound = el.endBinding && movedIds.has(el.endBinding.elementId);
    if (!startBound && !endBound) return el;

    const pts = el.points && el.points.length >= 2
      ? el.points
      : [{ x: 0, y: 0 }, { x: el.width, y: el.height }];

    let absStart = { x: el.x + pts[0].x, y: el.y + pts[0].y };
    let absEnd = { x: el.x + pts[pts.length - 1].x, y: el.y + pts[pts.length - 1].y };

    if (el.startBinding) {
      const target = elMap.get(el.startBinding.elementId);
      if (target) absStart = getAnchorPoint(target, el.startBinding.anchor);
    }
    if (el.endBinding) {
      const target = elMap.get(el.endBinding.elementId);
      if (target) absEnd = getAnchorPoint(target, el.endBinding.anchor);
    }

    return {
      ...el,
      x: absStart.x,
      y: absStart.y,
      width: absEnd.x - absStart.x,
      height: absEnd.y - absStart.y,
      points: [
        { x: 0, y: 0 },
        { x: absEnd.x - absStart.x, y: absEnd.y - absStart.y },
      ],
    };
  });
}

interface BoardStore {
  boards: BoardDocument[];
  activeBoardId: string;
  activeTool: ToolType;
  selectedIds: string[];
  clipboard: BoardElement[];
  toolStyle: ToolStyle;
  theme: ThemeMode;
  zenMode: boolean;
  showDocPanel: boolean;
  showIconDrawer: boolean;
  showTemplateModal: boolean;
  showExportModal: boolean;
  showCommandPalette: boolean;
  showShortcutsModal: boolean;
  showMinimap: boolean;
  editingId: string | null;
  hydrated: boolean;

  // History per active board session
  past: BoardElement[][];
  future: BoardElement[][];

  // Actions
  hydrate: () => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setActiveTool: (tool: ToolType) => void;
  setSelectedIds: (ids: string[]) => void;
  setEditingId: (id: string | null) => void;
  updateToolStyle: (partial: Partial<ToolStyle>) => void;

  // UI toggles
  setZenMode: (v: boolean) => void;
  setShowDocPanel: (v: boolean) => void;
  setShowIconDrawer: (v: boolean) => void;
  setShowTemplateModal: (v: boolean) => void;
  setShowExportModal: (v: boolean) => void;
  setShowCommandPalette: (v: boolean) => void;
  setShowShortcutsModal: (v: boolean) => void;
  setShowMinimap: (v: boolean) => void;

  // Active board helpers
  getActiveBoard: () => BoardDocument;
  setViewport: (vp: Partial<Viewport> | ((prev: Viewport) => Viewport)) => void;
  setGridStyle: (style: GridStyle) => void;
  toggleSnapToGrid: () => void;
  setMarkdown: (md: string) => void;
  addBookmark: (bookmark: BoardBookmark) => void;
  deleteBookmark: (id: string) => void;

  // Board CRUD
  createBoard: (name?: string, elements?: BoardElement[], markdown?: string, bookmarks?: BoardBookmark[]) => void;
  switchBoard: (id: string) => void;
  renameBoard: (id: string, name: string) => void;
  duplicateBoard: (id: string) => void;
  deleteBoard: (id: string) => void;
  loadTemplate: (templateId: string, mode?: "replace" | "new") => void;

  // Element mutations (with history)
  commitHistory: () => void;
  setElements: (updater: BoardElement[] | ((prev: BoardElement[]) => BoardElement[]), pushHistory?: boolean) => void;
  addElement: (el: BoardElement, select?: boolean) => void;
  addElements: (els: BoardElement[], select?: boolean) => void;
  updateElement: (id: string, patch: Partial<BoardElement>, pushHistory?: boolean) => void;
  updateSelectedStyle: (patch: Partial<BoardElement>) => void;
  moveElementsBy: (ids: string[], dx: number, dy: number) => void;
  deleteSelected: () => void;
  deleteElements: (ids: string[]) => void;
  duplicateSelected: () => void;
  copySelected: () => void;
  pasteClipboard: (offset?: number) => void;
  bringToFront: () => void;
  bringForward: () => void;
  sendBackward: () => void;
  sendToBack: () => void;
  toggleLockSelected: () => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  selectAll: () => void;
  clearCanvas: () => void;

  // History
  undo: () => void;
  redo: () => void;
}

const DEFAULT_STYLE: ToolStyle = {
  strokeColor: "#e4e8f7",
  backgroundColor: "transparent",
  fillStyle: "solid",
  strokeWidth: 2,
  strokeStyle: "solid",
  roughness: 0,
  opacity: 100,
  borderRadius: 12,
  roundedCorners: false,
  fontSize: 15,
  fontFamily: "sans",
  fontWeight: "semibold",
  textAlign: "center",
  startArrowhead: "none",
  endArrowhead: "arrow",
  arrowRoute: "straight",
};

function persistBoards(boards: BoardDocument[], activeBoardId: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ boards, activeBoardId }));
  } catch {
    // Storage quota exceeded (e.g. very large embedded images)
  }
}

export const useBoardStore = create<BoardStore>((set, get) => ({
  boards: [createInitialBoard()],
  activeBoardId: "default-board",
  activeTool: "select",
  selectedIds: [],
  clipboard: [],
  toolStyle: DEFAULT_STYLE,
  theme: "dark",
  zenMode: false,
  showDocPanel: false,
  showIconDrawer: false,
  showTemplateModal: false,
  showExportModal: false,
  showCommandPalette: false,
  showShortcutsModal: false,
  showMinimap: true,
  editingId: null,
  hydrated: false,
  past: [],
  future: [],

  hydrate: () => {
    if (typeof window === "undefined") return;
    let theme: ThemeMode = "dark";
    try {
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme === "light" || savedTheme === "dark") {
        theme = savedTheme;
      }
      document.documentElement.classList.toggle("dark", theme === "dark");
      document.documentElement.classList.toggle("light", theme === "light");
      document.documentElement.dataset.theme = theme;
    } catch {
      // ignore
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.boards) && parsed.boards.length > 0) {
          set({
            boards: parsed.boards,
            activeBoardId: parsed.activeBoardId || parsed.boards[0].id,
            theme,
            hydrated: true,
          });
          return;
        }
      }
    } catch {
      // ignore invalid storage
    }

    set({ theme, hydrated: true });
  },

  setTheme: (theme) => {
    if (typeof window !== "undefined") {
      localStorage.setItem(THEME_KEY, theme);
      document.documentElement.classList.toggle("dark", theme === "dark");
      document.documentElement.classList.toggle("light", theme === "light");
      document.documentElement.dataset.theme = theme;
    }
    set({ theme });
  },

  toggleTheme: () => {
    const next = get().theme === "dark" ? "light" : "dark";
    get().setTheme(next);
  },

  setActiveTool: (tool) => {
    set({ activeTool: tool });
    if (tool !== "select") {
      set({ editingId: null });
    }
  },

  setSelectedIds: (ids) => set({ selectedIds: ids }),
  setEditingId: (id) => set({ editingId: id }),

  updateToolStyle: (partial) => set((s) => ({ toolStyle: { ...s.toolStyle, ...partial } })),

  setZenMode: (v) => set({ zenMode: v }),
  setShowDocPanel: (v) => set({ showDocPanel: v }),
  setShowIconDrawer: (v) => set({ showIconDrawer: v }),
  setShowTemplateModal: (v) => set({ showTemplateModal: v }),
  setShowExportModal: (v) => set({ showExportModal: v }),
  setShowCommandPalette: (v) => set({ showCommandPalette: v }),
  setShowShortcutsModal: (v) => set({ showShortcutsModal: v }),
  setShowMinimap: (v) => set({ showMinimap: v }),

  getActiveBoard: () => {
    const { boards, activeBoardId } = get();
    return boards.find((b) => b.id === activeBoardId) || boards[0];
  },

  setViewport: (vp) => {
    set((s) => {
      const boards = s.boards.map((b) => {
        if (b.id !== s.activeBoardId) return b;
        const nextVp = typeof vp === "function" ? vp(b.viewport) : { ...b.viewport, ...vp };
        return {
          ...b,
          viewport: {
            x: nextVp.x,
            y: nextVp.y,
            zoom: Math.max(0.15, Math.min(5, nextVp.zoom)),
          },
        };
      });
      persistBoards(boards, s.activeBoardId);
      return { boards };
    });
  },

  setGridStyle: (gridStyle) => {
    set((s) => {
      const boards = s.boards.map((b) => (b.id === s.activeBoardId ? { ...b, gridStyle } : b));
      persistBoards(boards, s.activeBoardId);
      return { boards };
    });
  },

  toggleSnapToGrid: () => {
    set((s) => {
      const boards = s.boards.map((b) =>
        b.id === s.activeBoardId ? { ...b, snapToGrid: !b.snapToGrid } : b
      );
      persistBoards(boards, s.activeBoardId);
      return { boards };
    });
  },

  setMarkdown: (markdown) => {
    set((s) => {
      const boards = s.boards.map((b) =>
        b.id === s.activeBoardId ? { ...b, markdown, updatedAt: Date.now() } : b
      );
      persistBoards(boards, s.activeBoardId);
      return { boards };
    });
  },

  addBookmark: (bookmark) => {
    set((s) => {
      const boards = s.boards.map((b) =>
        b.id === s.activeBoardId
          ? { ...b, bookmarks: [...(b.bookmarks ?? []), bookmark], updatedAt: Date.now() }
          : b
      );
      persistBoards(boards, s.activeBoardId);
      return { boards };
    });
  },

  deleteBookmark: (id) => {
    set((s) => {
      const boards = s.boards.map((b) =>
        b.id === s.activeBoardId
          ? { ...b, bookmarks: (b.bookmarks ?? []).filter((bookmark) => bookmark.id !== id), updatedAt: Date.now() }
          : b
      );
      persistBoards(boards, s.activeBoardId);
      return { boards };
    });
  },

  createBoard: (name, elements = [], markdown = "# Board Notes\n\nWrite specs, requirements, or diagram snippets here.", bookmarks = []) => {
    const id = nanoid(8);
    const board: BoardDocument = {
      id,
      name: name || `Board ${get().boards.length + 1}`,
      elements,
      markdown,
      bookmarks,
      viewport: { x: 255, y: 120, zoom: 0.9 },
      gridStyle: "dots",
      snapToGrid: false,
      updatedAt: Date.now(),
    };
    set((s) => {
      const boards = [...s.boards, board];
      persistBoards(boards, id);
      return { boards, activeBoardId: id, selectedIds: [], past: [], future: [], editingId: null };
    });
  },

  switchBoard: (id) => {
    set((s) => {
      persistBoards(s.boards, id);
      return { activeBoardId: id, selectedIds: [], past: [], future: [], editingId: null };
    });
  },

  renameBoard: (id, name) => {
    set((s) => {
      const boards = s.boards.map((b) => (b.id === id ? { ...b, name: name.trim() || b.name, updatedAt: Date.now() } : b));
      persistBoards(boards, s.activeBoardId);
      return { boards };
    });
  },

  duplicateBoard: (id) => {
    const src = get().boards.find((b) => b.id === id);
    if (!src) return;
    get().createBoard(
      `${src.name} (Copy)`,
      structuredClone(src.elements),
      src.markdown,
      structuredClone(src.bookmarks ?? [])
    );
  },

  deleteBoard: (id) => {
    const { boards, activeBoardId } = get();
    if (boards.length <= 1) return;
    const next = boards.filter((b) => b.id !== id);
    const nextActive = id === activeBoardId ? next[0].id : activeBoardId;
    persistBoards(next, nextActive);
    set({ boards: next, activeBoardId: nextActive, selectedIds: [], past: [], future: [] });
  },

  loadTemplate: (templateId, mode = "replace") => {
    const tpl = BOARD_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    if (mode === "new") {
      get().createBoard(tpl.name, tpl.elements(), tpl.markdown);
    } else {
      get().commitHistory();
      set((s) => {
        const boards = s.boards.map((b) =>
          b.id === s.activeBoardId
            ? {
                ...b,
                name: tpl.name,
                elements: tpl.elements(),
                markdown: tpl.markdown,
                viewport: { x: 255, y: 120, zoom: 0.9 },
                updatedAt: Date.now(),
              }
            : b
        );
        persistBoards(boards, s.activeBoardId);
        return { boards, selectedIds: [], editingId: null };
      });
    }
    set({ showTemplateModal: false });
  },

  commitHistory: () => {
    const current = get().getActiveBoard().elements;
    set((s) => ({
      past: [...s.past.slice(-49), structuredClone(current)],
      future: [],
    }));
  },

  setElements: (updater, pushHistory = false) => {
    if (pushHistory) get().commitHistory();
    set((s) => {
      const boards = s.boards.map((b) => {
        if (b.id !== s.activeBoardId) return b;
        const next = typeof updater === "function" ? updater(b.elements) : updater;
        return { ...b, elements: next, updatedAt: Date.now() };
      });
      persistBoards(boards, s.activeBoardId);
      return { boards };
    });
  },

  addElement: (el, select = false) => {
    get().commitHistory();
    set((s) => {
      const boards = s.boards.map((b) =>
        b.id === s.activeBoardId
          ? { ...b, elements: [...b.elements, el], updatedAt: Date.now() }
          : b
      );
      persistBoards(boards, s.activeBoardId);
      return { boards, selectedIds: select ? [el.id] : s.selectedIds };
    });
  },

  addElements: (els, select = true) => {
    if (els.length === 0) return;
    get().commitHistory();
    set((s) => {
      const boards = s.boards.map((b) =>
        b.id === s.activeBoardId
          ? { ...b, elements: [...b.elements, ...els], updatedAt: Date.now() }
          : b
      );
      persistBoards(boards, s.activeBoardId);
      return { boards, selectedIds: select ? els.map((e) => e.id) : s.selectedIds };
    });
  },

  updateElement: (id, patch, pushHistory = false) => {
    if (pushHistory) get().commitHistory();
    set((s) => {
      const boards = s.boards.map((b) => {
        if (b.id !== s.activeBoardId) return b;
        let next = b.elements.map((el) => (el.id === id ? { ...el, ...patch } : el));
        if ("x" in patch || "y" in patch || "width" in patch || "height" in patch) {
          next = updateBoundArrows(next, new Set([id]));
        }
        return { ...b, elements: next, updatedAt: Date.now() };
      });
      persistBoards(boards, s.activeBoardId);
      return { boards };
    });
  },

  updateSelectedStyle: (patch) => {
    const ids = new Set(get().selectedIds);
    // Keep toolStyle synced too so next element matches
    const stylePatch: Partial<ToolStyle> = {};
    if (patch.strokeColor !== undefined) stylePatch.strokeColor = patch.strokeColor;
    if (patch.backgroundColor !== undefined) stylePatch.backgroundColor = patch.backgroundColor;
    if (patch.fillStyle !== undefined) stylePatch.fillStyle = patch.fillStyle;
    if (patch.strokeWidth !== undefined) stylePatch.strokeWidth = patch.strokeWidth;
    if (patch.strokeStyle !== undefined) stylePatch.strokeStyle = patch.strokeStyle;
    if (patch.roughness !== undefined) stylePatch.roughness = patch.roughness;
    if (patch.opacity !== undefined) stylePatch.opacity = patch.opacity;
    if (patch.borderRadius !== undefined) stylePatch.borderRadius = patch.borderRadius;
    if (patch.roundedCorners !== undefined) stylePatch.roundedCorners = patch.roundedCorners;
    if (patch.fontSize !== undefined) stylePatch.fontSize = patch.fontSize;
    if (patch.fontFamily !== undefined) stylePatch.fontFamily = patch.fontFamily;
    if (patch.fontWeight !== undefined) stylePatch.fontWeight = patch.fontWeight;
    if (patch.textAlign !== undefined) stylePatch.textAlign = patch.textAlign;
    if (patch.startArrowhead !== undefined) stylePatch.startArrowhead = patch.startArrowhead;
    if (patch.endArrowhead !== undefined) stylePatch.endArrowhead = patch.endArrowhead;
    if (patch.arrowRoute !== undefined) stylePatch.arrowRoute = patch.arrowRoute;

    if (ids.size === 0) {
      get().updateToolStyle(stylePatch);
      return;
    }

    get().commitHistory();
    set((s) => {
      const boards = s.boards.map((b) => {
        if (b.id !== s.activeBoardId) return b;
        const elements = b.elements.map((el) => (ids.has(el.id) ? { ...el, ...patch } : el));
        return { ...b, elements, updatedAt: Date.now() };
      });
      persistBoards(boards, s.activeBoardId);
      return { boards, toolStyle: { ...s.toolStyle, ...stylePatch } };
    });
  },

  moveElementsBy: (ids, dx, dy) => {
    const idSet = new Set(ids);
    set((s) => {
      const boards = s.boards.map((b) => {
        if (b.id !== s.activeBoardId) return b;
        const moved = b.elements.map((el) => {
          if (!idSet.has(el.id) || el.locked) return el;
          return { ...el, x: el.x + dx, y: el.y + dy };
        });
        return { ...b, elements: updateBoundArrows(moved, idSet), updatedAt: Date.now() };
      });
      persistBoards(boards, s.activeBoardId);
      return { boards };
    });
  },

  deleteSelected: () => {
    const { selectedIds } = get();
    if (selectedIds.length === 0) return;
    const selected = new Set(selectedIds);
    const elements = get().getActiveBoard().elements;
    const groupIds = new Set(
      elements.filter((el) => selected.has(el.id)).flatMap((el) => el.groupId ? [el.groupId] : [])
    );
    const ids = elements
      .filter((el) => selected.has(el.id) || (el.groupId && groupIds.has(el.groupId)))
      .map((el) => el.id);
    get().deleteElements(ids);
    set({ selectedIds: [], editingId: null });
  },

  deleteElements: (ids) => {
    if (ids.length === 0) return;
    const setIds = new Set(ids);
    get().commitHistory();
    set((s) => {
      const boards = s.boards.map((b) => {
        if (b.id !== s.activeBoardId) return b;
        const elements = b.elements
          .filter((el) => !setIds.has(el.id) || el.locked)
          .map((el) => {
            if (el.startBinding && setIds.has(el.startBinding.elementId)) el = { ...el, startBinding: null };
            if (el.endBinding && setIds.has(el.endBinding.elementId)) el = { ...el, endBinding: null };
            return el;
          });
        return { ...b, elements, updatedAt: Date.now() };
      });
      persistBoards(boards, s.activeBoardId);
      return { boards };
    });
  },

  copySelected: () => {
    const idSet = new Set(get().selectedIds);
    const els = get().getActiveBoard().elements.filter((el) => idSet.has(el.id));
    if (els.length > 0) set({ clipboard: structuredClone(els) });
  },

  pasteClipboard: (offset = 28) => {
    const clip = get().clipboard;
    if (clip.length === 0) return;
    const idMap = new Map<string, string>();
    for (const el of clip) idMap.set(el.id, nanoid(8));
    const clones: BoardElement[] = clip.map((el) => ({
      ...structuredClone(el),
      id: idMap.get(el.id)!,
      x: el.x + offset,
      y: el.y + offset,
      locked: false,
      seed: el.seed + 17,
      startBinding: el.startBinding && idMap.has(el.startBinding.elementId)
        ? { ...el.startBinding, elementId: idMap.get(el.startBinding.elementId)! }
        : null,
      endBinding: el.endBinding && idMap.has(el.endBinding.elementId)
        ? { ...el.endBinding, elementId: idMap.get(el.endBinding.elementId)! }
        : null,
    }));
    get().addElements(clones, true);
  },

  duplicateSelected: () => {
    get().copySelected();
    get().pasteClipboard(26);
  },

  bringToFront: () => {
    const idSet = new Set(get().selectedIds);
    if (idSet.size === 0) return;
    get().commitHistory();
    get().setElements((els) => [
      ...els.filter((e) => !idSet.has(e.id)),
      ...els.filter((e) => idSet.has(e.id)),
    ]);
  },

  sendToBack: () => {
    const idSet = new Set(get().selectedIds);
    if (idSet.size === 0) return;
    get().commitHistory();
    get().setElements((els) => [
      ...els.filter((e) => idSet.has(e.id)),
      ...els.filter((e) => !idSet.has(e.id)),
    ]);
  },

  bringForward: () => {
    const idSet = new Set(get().selectedIds);
    if (idSet.size === 0) return;
    get().commitHistory();
    get().setElements((els) => {
      const next = [...els];
      for (let i = next.length - 2; i >= 0; i--) {
        if (idSet.has(next[i].id) && !idSet.has(next[i + 1].id)) {
          [next[i], next[i + 1]] = [next[i + 1], next[i]];
        }
      }
      return next;
    });
  },

  sendBackward: () => {
    const idSet = new Set(get().selectedIds);
    if (idSet.size === 0) return;
    get().commitHistory();
    get().setElements((els) => {
      const next = [...els];
      for (let i = 1; i < next.length; i++) {
        if (idSet.has(next[i].id) && !idSet.has(next[i - 1].id)) {
          [next[i], next[i - 1]] = [next[i - 1], next[i]];
        }
      }
      return next;
    });
  },

  toggleLockSelected: () => {
    const idSet = new Set(get().selectedIds);
    if (idSet.size === 0) return;
    get().commitHistory();
    const els = get().getActiveBoard().elements.filter((e) => idSet.has(e.id));
    const shouldUnlock = els.every((e) => e.locked);
    get().setElements((all) => all.map((e) => (idSet.has(e.id) ? { ...e, locked: !shouldUnlock } : e)));
  },

  groupSelected: () => {
    const ids = get().selectedIds;
    if (ids.length < 2) return;
    const gid = nanoid(6);
    const idSet = new Set(ids);
    get().commitHistory();
    get().setElements((all) => all.map((e) => (idSet.has(e.id) ? { ...e, groupId: gid } : e)));
  },

  ungroupSelected: () => {
    const idSet = new Set(get().selectedIds);
    if (idSet.size === 0) return;
    get().commitHistory();
    get().setElements((all) => all.map((e) => (idSet.has(e.id) ? { ...e, groupId: null } : e)));
  },

  selectAll: () => {
    const ids = get().getActiveBoard().elements.map((e) => e.id);
    set({ selectedIds: ids });
  },

  clearCanvas: () => {
    if (get().getActiveBoard().elements.length === 0) return;
    get().commitHistory();
    get().setElements([]);
    set({ selectedIds: [], editingId: null });
  },

  undo: () => {
    const { past, future, activeBoardId, boards } = get();
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    const current = get().getActiveBoard().elements;
    const nextBoards = boards.map((b) =>
      b.id === activeBoardId ? { ...b, elements: prev, updatedAt: Date.now() } : b
    );
    persistBoards(nextBoards, activeBoardId);
    set({
      boards: nextBoards,
      past: past.slice(0, -1),
      future: [structuredClone(current), ...future.slice(0, 49)],
      selectedIds: [],
      editingId: null,
    });
  },

  redo: () => {
    const { past, future, activeBoardId, boards } = get();
    if (future.length === 0) return;
    const next = future[0];
    const current = get().getActiveBoard().elements;
    const nextBoards = boards.map((b) =>
      b.id === activeBoardId ? { ...b, elements: next, updatedAt: Date.now() } : b
    );
    persistBoards(nextBoards, activeBoardId);
    set({
      boards: nextBoards,
      past: [...past, structuredClone(current)],
      future: future.slice(1),
      selectedIds: [],
      editingId: null,
    });
  },
}));
