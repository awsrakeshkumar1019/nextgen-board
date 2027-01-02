"use client";

import { useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  Group,
  Lock,
  SlidersHorizontal,
  Trash2,
  Type,
  Ungroup,
  Unlock,
  X,
} from "lucide-react";
import {
  CODE_LANGUAGE_OPTIONS,
  FILL_PALETTE,
  HIGHLIGHTER_COLORS,
  STICKY_COLORS,
  STROKE_PALETTE,
  type Arrowhead,
  type ArrowRoute,
  type FillStyle,
  type FontFamily,
  type FontWeight,
  type StrokeStyle,
} from "@/types/board";
import { useBoardStore } from "@/store/useBoardStore";

export function StyleInspector() {
  const [collapsed, setCollapsed] = useState(false);

  const activeTool = useBoardStore((s) => s.activeTool);
  const theme = useBoardStore((s) => s.theme);
  const selectedIds = useBoardStore((s) => s.selectedIds);
  const boards = useBoardStore((s) => s.boards);
  const activeBoardId = useBoardStore((s) => s.activeBoardId);
  const toolStyle = useBoardStore((s) => s.toolStyle);
  const updateSelectedStyle = useBoardStore((s) => s.updateSelectedStyle);
  const bringToFront = useBoardStore((s) => s.bringToFront);
  const sendToBack = useBoardStore((s) => s.sendToBack);
  const duplicateSelected = useBoardStore((s) => s.duplicateSelected);
  const deleteSelected = useBoardStore((s) => s.deleteSelected);
  const toggleLockSelected = useBoardStore((s) => s.toggleLockSelected);
  const groupSelected = useBoardStore((s) => s.groupSelected);
  const ungroupSelected = useBoardStore((s) => s.ungroupSelected);
  const setEditingId = useBoardStore((s) => s.setEditingId);
  const updateElement = useBoardStore((s) => s.updateElement);
  const commitHistory = useBoardStore((s) => s.commitHistory);

  const board = boards.find((b) => b.id === activeBoardId) || boards[0];
  const selected = board.elements.filter((el) => selectedIds.includes(el.id));
  const primary = selected[0] || null;

  const isHighlighter = primary?.type === "highlighter" || activeTool === "highlighter";
  const isSticky = primary?.type === "sticky" || activeTool === "sticky";
  const isArrow = primary?.type === "arrow" || activeTool === "arrow";
  const isRectangle = primary?.type === "rectangle" || activeTool === "rectangle";
  const isRoundedRectangle = primary?.type === "rounded-rect" || activeTool === "rounded-rect";

  const strokeColor = primary?.strokeColor ?? toolStyle.strokeColor;
  const bgColor = primary?.backgroundColor ?? toolStyle.backgroundColor;
  const fillStyle = primary?.fillStyle ?? toolStyle.fillStyle;
  const strokeWidth = primary?.strokeWidth ?? toolStyle.strokeWidth;
  const strokeStyle = primary?.strokeStyle ?? toolStyle.strokeStyle;
  const roughness = primary?.roughness ?? toolStyle.roughness;
  const opacity = primary?.opacity ?? toolStyle.opacity;
  const borderRadius = primary?.borderRadius ?? toolStyle.borderRadius;
  const roundedCorners = primary?.roundedCorners ?? toolStyle.roundedCorners;
  const fontFamily = primary?.fontFamily ?? toolStyle.fontFamily;
  const fontSize = primary?.fontSize ?? toolStyle.fontSize;
  const fontWeight = primary ? primary.fontWeight ?? "normal" : toolStyle.fontWeight;
  const textAlign = primary?.textAlign ?? toolStyle.textAlign;
  const arrowRoute = primary?.arrowRoute ?? toolStyle.arrowRoute;
  const startArrowhead = primary?.startArrowhead ?? toolStyle.startArrowhead;
  const endArrowhead = primary?.endArrowhead ?? toolStyle.endArrowhead;

  if (collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        title="Open Style Inspector"
        className="fixed left-3 top-[120px] z-30 w-9 h-9 border border-[var(--edge)] bg-[var(--hud-bg)] backdrop-blur-md flex items-center justify-center hover:border-[var(--ink)] cursor-pointer shadow-[var(--panel-shadow)]"
      >
        <SlidersHorizontal className="w-4 h-4" />
      </button>
    );
  }

  return (
    <aside className="style-inspector fixed left-3 top-[120px] bottom-[62px] z-20 w-[232px] hidden md:flex flex-col border border-[var(--edge)] bg-[var(--hud-bg)] backdrop-blur-md shadow-[var(--panel-shadow)] overflow-hidden">
      <div className="px-3 py-2 border-b border-[var(--line)] flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted)] font-semibold">
          {primary ? `${primary.type} style` : "Tool style"}
        </span>
        <button
          onClick={() => setCollapsed(true)}
          title="Hide Inspector"
          className="text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3.5 font-mono text-[11px]">
        {/* Stroke Color */}
        <div>
          <label className="text-[10px] uppercase text-[var(--muted)] block mb-1.5">
            {isHighlighter ? "Highlight Color" : "Stroke / Ink"}
          </label>
          <div className="flex flex-wrap gap-1.5 items-center">
            {(isHighlighter ? HIGHLIGHTER_COLORS : STROKE_PALETTE).map((c) => (
              <button
                key={c}
                onClick={() => updateSelectedStyle({ strokeColor: c })}
                className={`w-5 h-5 rounded-sm border cursor-pointer transition-transform ${
                  strokeColor.toLowerCase() === c.toLowerCase()
                    ? "scale-110 ring-2 ring-[var(--selection-accent)] border-[var(--selection-accent)]"
                    : "border-[var(--edge)]"
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Stroke ${c}`}
              />
            ))}
            <input
              type="color"
              value={strokeColor.startsWith("#") ? strokeColor : theme === "dark" ? "#ff4d1a" : "#7c3aed"}
              onChange={(e) => updateSelectedStyle({ strokeColor: e.target.value })}
              title="Custom color"
              className="w-5 h-5 p-0 border-0 cursor-pointer bg-transparent"
            />
          </div>
        </div>

        {/* Fill Color */}
        {!isHighlighter && primary?.type !== "freedraw" && primary?.type !== "line" && (
          <div>
            <label className="text-[10px] uppercase text-[var(--muted)] block mb-1.5">
              {isSticky ? "Note Color" : "Background Fill"}
            </label>
            <div className="flex flex-wrap gap-1.5 items-center">
              {(isSticky ? STICKY_COLORS : FILL_PALETTE).map((c) => (
                <button
                  key={c}
                  onClick={() => updateSelectedStyle({ backgroundColor: c })}
                  className={`w-5 h-5 rounded-sm border cursor-pointer transition-transform ${
                    bgColor.toLowerCase() === c.toLowerCase()
                      ? "scale-110 ring-2 ring-[var(--selection-accent)]"
                      : "border-[var(--edge)]"
                  }`}
                  style={{
                    backgroundColor: c === "transparent" ? "transparent" : c,
                    backgroundImage:
                      c === "transparent"
                        ? "linear-gradient(45deg, transparent 45%, #ef4444 45%, #ef4444 55%, transparent 55%)"
                        : undefined,
                  }}
                  aria-label={`Fill ${c}`}
                />
              ))}
              <input
                type="color"
                value={bgColor.startsWith("#") ? bgColor : theme === "dark" ? "#000000" : "#1e1b4b"}
                onChange={(e) => updateSelectedStyle({ backgroundColor: e.target.value })}
                title="Custom fill"
                className="w-5 h-5 p-0 border-0 cursor-pointer bg-transparent"
              />
            </div>
          </div>
        )}

        {/* Fill Pattern */}
        {!isHighlighter && !isSticky && primary?.type !== "freedraw" && (
          <div>
            <label className="text-[10px] uppercase text-[var(--muted)] block mb-1.5">Fill Style</label>
            <div className="grid grid-cols-4 gap-1">
              {(["solid", "hachure", "cross-hatch", "none"] as FillStyle[]).map((fs) => (
                <button
                  key={fs}
                  onClick={() => updateSelectedStyle({ fillStyle: fs })}
                  className={`py-1 border text-[9px] uppercase cursor-pointer ${
                    fillStyle === fs
                      ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]"
                      : "border-[var(--line)] hover:border-[var(--ink)]"
                  }`}
                >
                  {fs === "cross-hatch" ? "cross" : fs}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Stroke Width */}
        <div>
          <div className="flex justify-between text-[10px] uppercase text-[var(--muted)] mb-1">
            <span>Stroke Width</span>
            <span>{strokeWidth}px</span>
          </div>
          <input
            type="range"
            min={1}
            max={isHighlighter ? 40 : 14}
            value={strokeWidth}
            onChange={(e) => updateSelectedStyle({ strokeWidth: Number(e.target.value) })}
            className="w-full ng-range cursor-pointer"
          />
        </div>

        {/* Stroke Style */}
        {!isHighlighter && (
          <div>
            <label className="text-[10px] uppercase text-[var(--muted)] block mb-1.5">Line Style</label>
            <div className="grid grid-cols-3 gap-1">
              {(["solid", "dashed", "dotted"] as StrokeStyle[]).map((st) => (
                <button
                  key={st}
                  onClick={() => updateSelectedStyle({ strokeStyle: st })}
                  className={`py-1 border text-[10px] capitalize cursor-pointer ${
                    strokeStyle === st
                      ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]"
                      : "border-[var(--line)] hover:border-[var(--ink)]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        )}

        {(isRectangle || isRoundedRectangle) && (
          <div>
            {isRectangle && (
              <>
                <label className="text-[10px] uppercase text-[var(--muted)] block mb-1.5">Corner Style</label>
                <div className="grid grid-cols-2 gap-1">
                  {[
                    { value: false, label: "Square" },
                    { value: true, label: "Rounded" },
                  ].map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      onClick={() => updateSelectedStyle({ roundedCorners: option.value })}
                      className={`py-1 border text-[10px] cursor-pointer ${
                        roundedCorners === option.value
                          ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]"
                          : "border-[var(--line)] hover:border-[var(--ink)]"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </>
            )}
            {(isRoundedRectangle || roundedCorners) && (
              <div className={isRectangle ? "mt-2" : ""}>
                <div className="flex justify-between text-[10px] uppercase text-[var(--muted)] mb-1">
                  <span>Corner Radius</span>
                  <span>{borderRadius}px</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={40}
                  value={borderRadius}
                  onChange={(e) => updateSelectedStyle({ borderRadius: Number(e.target.value) })}
                  className="w-full ng-range cursor-pointer"
                />
              </div>
            )}
          </div>
        )}

        {/* Roughness (Clean Eraser vs Sketchy Excalidraw!) */}
        <div>
          <label className="text-[10px] uppercase text-[var(--muted)] block mb-1.5">Render Style</label>
          <div className="grid grid-cols-3 gap-1">
            {[
              { val: 0, label: "Clean" },
              { val: 1, label: "Sketch" },
              { val: 2, label: "Hand" },
            ].map((r) => (
              <button
                key={r.val}
                onClick={() => updateSelectedStyle({ roughness: r.val })}
                className={`py-1 border text-[10px] cursor-pointer ${
                  roughness === r.val
                    ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]"
                    : "border-[var(--line)] hover:border-[var(--ink)]"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Arrow routing & arrowheads */}
        {isArrow && (
          <>
            <div>
              <label className="text-[10px] uppercase text-[var(--muted)] block mb-1.5">Arrow Route</label>
              <div className="grid grid-cols-3 gap-1">
                {(["straight", "curved", "elbow"] as ArrowRoute[]).map((rt) => (
                  <button
                    key={rt}
                    onClick={() => updateSelectedStyle({ arrowRoute: rt })}
                    className={`py-1 border text-[10px] capitalize cursor-pointer ${
                      arrowRoute === rt
                        ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]"
                        : "border-[var(--line)] hover:border-[var(--ink)]"
                    }`}
                  >
                    {rt}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[9px] uppercase text-[var(--muted)] block mb-1">Start Tip</label>
                <select
                  value={startArrowhead}
                  onChange={(e) => updateSelectedStyle({ startArrowhead: e.target.value as Arrowhead })}
                  className="w-full h-7 px-1 border border-[var(--line)] bg-[var(--surface)] text-[10px] outline-none"
                >
                  <option value="none">None</option>
                  <option value="arrow">Arrow</option>
                  <option value="triangle">Triangle</option>
                  <option value="dot">Dot</option>
                  <option value="diamond">Diamond</option>
                  <option value="bar">Bar</option>
                </select>
              </div>
              <div>
                <label className="text-[9px] uppercase text-[var(--muted)] block mb-1">End Tip</label>
                <select
                  value={endArrowhead}
                  onChange={(e) => updateSelectedStyle({ endArrowhead: e.target.value as Arrowhead })}
                  className="w-full h-7 px-1 border border-[var(--line)] bg-[var(--surface)] text-[10px] outline-none"
                >
                  <option value="arrow">Arrow</option>
                  <option value="triangle">Triangle</option>
                  <option value="dot">Dot</option>
                  <option value="diamond">Diamond</option>
                  <option value="bar">Bar</option>
                  <option value="none">None</option>
                </select>
              </div>
            </div>
          </>
        )}

        {primary?.type === "code" && (
          <div className="flex flex-col gap-2 pb-3 border-b border-[var(--line)]">
            <label className="text-[10px] uppercase text-[var(--muted)]">
              Snippet title
              <input
                value={primary.codeTitle ?? "New snippet"}
                onFocus={commitHistory}
                onChange={(e) => updateElement(primary.id, { codeTitle: e.target.value })}
                placeholder="Snippet title"
                className="mt-1 h-7 w-full px-2 border border-[var(--line)] bg-[var(--surface)] text-[11px] normal-case text-[var(--ink)] outline-none focus:border-[var(--accent)]"
              />
            </label>
            <label className="text-[10px] uppercase text-[var(--muted)]">
              Language
              <select
                value={primary.codeLanguage || "TypeScript"}
                onFocus={commitHistory}
                onChange={(e) => updateElement(primary.id, { codeLanguage: e.target.value })}
                className="mt-1 h-7 w-full px-2 border border-[var(--line)] bg-[var(--surface)] text-[11px] normal-case text-[var(--ink)] outline-none focus:border-[var(--accent)]"
              >
                {!CODE_LANGUAGE_OPTIONS.some((language) => language === (primary.codeLanguage || "TypeScript")) && (
                  <option value={primary.codeLanguage}>{primary.codeLanguage}</option>
                )}
                {CODE_LANGUAGE_OPTIONS.map((language) => (
                  <option key={language} value={language}>{language}</option>
                ))}
              </select>
            </label>
            <p className="text-[9px] leading-relaxed text-[var(--muted)]">
              Double-click the title to rename it or the card body to edit code.
            </p>
          </div>
        )}

        {/* Typography */}
        <div>
          <label className="text-[10px] uppercase text-[var(--muted)] block mb-1.5">Typography</label>
          <div className="grid grid-cols-3 gap-1 mb-1.5">
            {(["sans", "mono", "hand"] as FontFamily[]).map((ff) => (
              <button
                key={ff}
                onClick={() => updateSelectedStyle({ fontFamily: ff })}
                className={`py-1 border text-[10px] capitalize cursor-pointer ${
                  fontFamily === ff
                    ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]"
                    : "border-[var(--line)] hover:border-[var(--ink)]"
                }`}
              >
                {ff}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1 mb-1.5">
            {(["normal", "semibold", "bold"] as FontWeight[]).map((weight) => (
              <button
                key={weight}
                onClick={() => updateSelectedStyle({ fontWeight: weight })}
                className={`py-1 border text-[9px] capitalize cursor-pointer ${
                  fontWeight === weight
                    ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]"
                    : "border-[var(--line)] hover:border-[var(--ink)]"
                }`}
              >
                {weight}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <input
              type="range"
              min={1}
              max={Math.max(128, fontSize)}
              value={fontSize}
              onChange={(e) => updateSelectedStyle({ fontSize: Number(e.target.value) })}
              className="flex-1 ng-range cursor-pointer"
            />
            <input
              type="number"
              min={1}
              step={1}
              value={fontSize}
              onChange={(e) => {
                const nextSize = Number(e.target.value);
                if (e.target.value !== "" && Number.isFinite(nextSize) && nextSize >= 1) {
                  updateSelectedStyle({ fontSize: nextSize });
                }
              }}
              aria-label="Font size"
              className="w-16 border border-[var(--line)] bg-transparent px-1 py-0.5 text-right text-[10px] outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div className="grid grid-cols-3 gap-1 mt-1.5">
            {(
              [
                ["left", AlignLeft],
                ["center", AlignCenter],
                ["right", AlignRight],
              ] as const
            ).map(([al, Icon]) => (
              <button
                key={al}
                onClick={() => updateSelectedStyle({ textAlign: al })}
                className={`py-1 border flex items-center justify-center cursor-pointer ${
                  textAlign === al
                    ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]"
                    : "border-[var(--line)] hover:border-[var(--ink)]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        </div>

        {/* Opacity */}
        <div>
          <div className="flex justify-between text-[10px] uppercase text-[var(--muted)] mb-1">
            <span>Opacity</span>
            <span>{opacity}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            value={opacity}
            onChange={(e) => updateSelectedStyle({ opacity: Number(e.target.value) })}
            className="w-full ng-range cursor-pointer"
          />
        </div>

        {/* Quick Element Actions */}
        {selected.length > 0 && (
          <div className="pt-2 border-t border-[var(--line)]">
            <label className="text-[10px] uppercase text-[var(--muted)] block mb-1.5">
              Actions ({selected.length} selected)
            </label>
            <div className="grid grid-cols-4 gap-1">
              {primary && primary.type !== "freedraw" && primary.type !== "image" && (
                <button
                  onClick={() => setEditingId(primary.id)}
                  title="Edit text inside shape"
                  className="h-8 border border-[var(--line)] hover:border-[var(--ink)] flex items-center justify-center cursor-pointer"
                >
                  <Type className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={bringToFront}
                title="Bring to front"
                className="h-8 border border-[var(--line)] hover:border-[var(--ink)] flex items-center justify-center cursor-pointer"
              >
                <ArrowUpToLine className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={sendToBack}
                title="Send to back"
                className="h-8 border border-[var(--line)] hover:border-[var(--ink)] flex items-center justify-center cursor-pointer"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={duplicateSelected}
                title="Duplicate (Cmd/Ctrl+D)"
                className="h-8 border border-[var(--line)] hover:border-[var(--ink)] flex items-center justify-center cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              {selected.length > 1 && (
                <button
                  onClick={groupSelected}
                  title="Group selection"
                  className="h-8 border border-[var(--line)] hover:border-[var(--ink)] flex items-center justify-center cursor-pointer"
                >
                  <Group className="w-3.5 h-3.5" />
                </button>
              )}
              {selected.some((e) => e.groupId) && (
                <button
                  onClick={ungroupSelected}
                  title="Ungroup"
                  className="h-8 border border-[var(--line)] hover:border-[var(--ink)] flex items-center justify-center cursor-pointer"
                >
                  <Ungroup className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={toggleLockSelected}
                title="Lock / Unlock"
                className="h-8 border border-[var(--line)] hover:border-[var(--ink)] flex items-center justify-center cursor-pointer"
              >
                {selected.every((e) => e.locked) ? (
                  <Unlock className="w-3.5 h-3.5 text-amber-500" />
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                onClick={deleteSelected}
                title="Delete (Backspace)"
                className="h-8 border border-[var(--line)] hover:border-red-500 hover:text-red-500 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
