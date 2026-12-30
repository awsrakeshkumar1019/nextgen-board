import { Suspense } from "react";
import { BoardWorkspace } from "@/components/board/BoardWorkspace";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-screen flex items-center justify-center bg-[var(--bg)] font-mono text-[12px] text-[var(--muted)]">
          Loading NextGen Board…
        </div>
      }
    >
      <BoardWorkspace />
    </Suspense>
  );
}
