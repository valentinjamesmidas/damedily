"use client";

import { useState, type DragEvent } from "react";

const fieldClass =
  "mt-1 block w-full max-w-full text-sm text-primary file:mr-3 file:rounded-full file:border-0 file:bg-cta file:px-4 file:py-2 file:text-sm file:font-semibold file:text-cta-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2";

/** Jen vstup. Fotku nikam neposílá a vision nevolá. */
export function PhotoPanel() {
  const [fileName, setFileName] = useState<string | null>(null);

  function remember(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    remember(event.dataTransfer.files[0]);
  }

  return (
    <div className="space-y-3">
      <p className="text-sm leading-6 text-muted">Fotku teď nikam neposíláme a OEM z ní nečteme.</p>
      <div
        onDragOver={(event) => event.preventDefault()}
        onDrop={onDrop}
        className="rounded-3xl border border-dashed border-line bg-surface px-4 py-6"
      >
        <label className="block text-sm font-semibold text-primary" htmlFor="foto-dilu">
          Fotka dílu nebo štítku
        </label>
        <input
          id="foto-dilu"
          className={fieldClass}
          type="file"
          accept="image/jpeg,image/png"
          onChange={(event) => remember(event.target.files?.[0])}
        />
        <p className="mt-3 text-sm leading-6 text-primary" data-testid="foto-pripravujeme">
          Připravujeme.
          {fileName ? ` Soubor ${fileName} zůstane jen v prohlížeči a neodesíláme ho.` : " Až hledání podle fotky půjde, ozve se tady."}
        </p>
      </div>
    </div>
  );
}
