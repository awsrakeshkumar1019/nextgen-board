"use client";

import { useState } from "react";
import { nanoid } from "nanoid";
import { Search, X } from "lucide-react";
import { BOARD_ICONS, ICON_CATEGORIES, iconToSvgDataUrl, type BoardIconDef } from "@/lib/icons";
import { useBoardStore } from "@/store/useBoardStore";
import { screenToWorld } from "@/lib/geometry";

export function IconDrawer() {
  const show = useBoardStore((s) => s.showIconDrawer);
  const setShow = useBoardStore((s) => s.setShowIconDrawer);
  const addElement = useBoardStore((s) => s.addElement);
  const getActiveBoard = useBoardStore((s) => s.getActiveBoard);

  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string>("All");

  if (!show) return null;

  const filtered = BOARD_ICONS.filter((icon) => {
    const matchCat = cat === "All" || icon.category === cat;
    const matchQuery =
      !query.trim() ||
      icon.label.toLowerCase().includes(query.toLowerCase()) ||
      icon.name.toLowerCase().includes(query.toLowerCase()) ||
      icon.category.toLowerCase().includes(query.toLowerCase());
    return matchCat && matchQuery;
  });

  const handleInsert = (icon: BoardIconDef) => {
    const board = getActiveBoard();
    const cx = typeof window !== "undefined" ? window.innerWidth / 2 : 500;
    const cy = typeof window !== "undefined" ? window.innerHeight / 2 : 320;
    const wp = screenToWorld(cx, cy, board.viewport);
    const id = nanoid(8);
    const seed = id.charCodeAt(0) * 97 + id.charCodeAt(1) * 31;
    const offset = ((seed % 7) - 3) * 14;

    addElement(
      {
        id,
        type: "icon",
        x: wp.x - 44 + offset,
        y: wp.y - 48 + offset,
        width: 88,
        height: 98,
        rotation: 0,
        strokeColor: icon.color,
        backgroundColor: "transparent",
        fillStyle: "solid",
        strokeWidth: 1.5,
        strokeStyle: "solid",
        roughness: 0,
        opacity: 100,
        borderRadius: 16,
        seed,
        iconName: icon.name,
        iconCategory: icon.category,
        iconColor: icon.color,
        text: icon.label,
        fontSize: 12,
        fontFamily: "sans",
        fontWeight: "semibold",
        textAlign: "center",
      },
      true
    );
  };

  return (
    <aside className="fixed right-3 top-[120px] bottom-3 z-40 w-[292px] border border-[var(--edge)] bg-[var(--hud-bg)] backdrop-blur-md shadow-[var(--panel-shadow)] flex flex-col">
      <div className="px-3.5 py-2.5 border-b border-[var(--line)] flex items-center justify-between">
        <span className="font-mono text-[11px] font-bold uppercase tracking-wider">
          Icon Library ({filtered.length})
        </span>
        <button
          onClick={() => setShow(false)}
          className="text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Search */}
      <div className="p-2.5 border-b border-[var(--line)]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search cloud, ai, redis, auth…"
            className="w-full h-8 pl-8 pr-2.5 border border-[var(--line)] bg-[var(--surface)] font-mono text-[11px] outline-none focus:border-[var(--accent)]"
          />
        </div>
        <div className="flex flex-wrap gap-1 mt-2">
          {ICON_CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`px-2 py-0.5 border font-mono text-[10px] cursor-pointer ${
                cat === c
                  ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]"
                  : "border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-2.5 grid grid-cols-3 gap-2 content-start">
        {filtered.map((icon) => (
          <button
            key={icon.name}
            onClick={() => handleInsert(icon)}
            title={`Insert ${icon.label}`}
            className="flex flex-col items-center gap-1.5 p-2.5 border border-[var(--line)] hover:border-[var(--ink)] bg-[var(--surface)] hover:bg-[var(--soft)] cursor-pointer transition-colors"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={iconToSvgDataUrl(icon)}
              alt={icon.label}
              className="w-7 h-7"
            />
            <span className="font-mono text-[9.5px] leading-tight text-center text-[var(--ink-prose)] line-clamp-1">
              {icon.label}
            </span>
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="col-span-3 text-center py-8 font-mono text-[11px] text-[var(--muted)]">
            No icons match &ldquo;{query}&rdquo;
          </p>
        )}
      </div>

      <div className="px-3 py-2 border-t border-[var(--line)] font-mono text-[10px] text-[var(--muted)]">
        Click any icon to drop on canvas
      </div>
    </aside>
  );
}
