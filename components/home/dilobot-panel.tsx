"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import type { ClientSearchQuery } from "@/lib/search/public-offer";

type Turn = { role: "user" | "assistant"; content: string };

export const DILOBOT_PLACEHOLDER_WELCOME =
  "Dílobot je AI asistent DámeDíly.cz. Pomůže upřesnit díl běžnou řečí. V tomhle náhledu model není připojený a nic mu neposílám.";

export const DILOBOT_PLACEHOLDER_REPLY =
  "Model není připojený, proto tohle je jen náhled a hledání jsem nespustil. Vyberte kategorii a zadejte OEM číslo ve formuláři výše.";

const LIVE_WELCOME =
  "Dílobot je AI asistent DámeDíly.cz. Ptá se jen na to, co k dílu chybí, a když to jde, spustí hledání.";

const SUGGESTIONS = ["Přední brzdové kotouče", "Potřebuji olejový filtr", "Kde najdu OEM číslo?"];

const fieldClass =
  "min-w-0 flex-1 rounded-2xl border border-line bg-background px-3 py-2 text-base text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2";

export function DilobotPanel({
  live,
  onSearch,
}: {
  live: boolean;
  onSearch: (query: ClientSearchQuery) => void;
}) {
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([{ role: "assistant", content: live ? LIVE_WELCOME : DILOBOT_PLACEHOLDER_WELCOME }]);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function sendText(content: string) {
    const text = content.trim();
    if (!text || pending) return;
    if (!live) {
      setTurns((current) => [...current, { role: "user", content: text }, { role: "assistant", content: DILOBOT_PLACEHOLDER_REPLY }]);
      setDraft("");
      setNotice(null);
      return;
    }

    const history = [...turns, { role: "user" as const, content: text }].slice(-12);
    setTurns(history);
    setDraft("");
    setPending(true);
    setNotice(null);
    try {
      const response = await fetch("/api/dilobot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      if (response.status === 503) {
        setNotice("Dílobot teď není dostupný. Vyberte kategorii a zadejte OEM číslo ve formuláři výše.");
        setPending(false);
        return;
      }
      if (!response.ok || !response.body) {
        setNotice("Dílobot teď neodpověděl. Vyberte kategorii a zadejte OEM číslo ve formuláři výše.");
        setPending(false);
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let reply = "";
      let failed = false;
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          const line = part.split("\n").find((item) => item.startsWith("data:"));
          if (!line) continue;
          let event: { type?: string; text?: string; message?: string };
          try {
            event = JSON.parse(line.slice(5).trim()) as { type?: string; text?: string; message?: string };
          } catch {
            continue;
          }
          if (event.type === "text" && event.text) {
            reply += event.text;
            const snapshot = reply;
            setTurns([...history, { role: "assistant", content: snapshot }]);
          }
          if (event.type === "error") {
            failed = true;
            setNotice(event.message || "Dílobot teď neodpověděl. Vyberte kategorii a zadejte OEM číslo ve formuláři výše.");
          }
        }
      }
      if (!failed && reply.trim()) {
        const full = [...history, { role: "assistant" as const, content: reply }];
        const turn = await fetch("/api/dilobot/turn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: full }),
        });
        if (turn.ok) {
          const body = (await turn.json()) as {
            readyForSearch?: boolean;
            specification?: { vehicle?: string | null; part?: string | null; oemNumber?: string | null } | null;
          };
          if (body.readyForSearch) {
            onSearch({
              oemNumber: body.specification?.oemNumber ?? null,
              vehicle: body.specification?.vehicle ?? null,
              category: body.specification?.part ?? null,
              rawQuery: text,
              queryType: "chat",
            });
          }
        } else {
          setNotice("Odpověď je výše. Specifikaci se nepodařilo ověřit, zadejte kategorii a OEM číslo ručně.");
        }
      }
    } catch {
      setNotice("Dílobot teď neodpověděl. Vyberte kategorii a zadejte OEM číslo ve formuláři výše.");
    } finally {
      setPending(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void sendText(draft);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-muted">
        {live
          ? "Dílobot je AI asistent. Když model odpoví, hledání spustí jen s kategorií a OEM číslem."
          : "Náhled chatu. Klíč k modelu tu není, proto se xAI nevolá."}
      </p>
      <ol className="max-h-80 space-y-2 overflow-y-auto" aria-live="polite" aria-label="Konverzace s Dílobotem">
        {turns.map((turn, index) => (
          <li
            key={`${turn.role}-${index}`}
            className={`rounded-2xl px-3 py-2 text-sm leading-6 ${turn.role === "user" ? "bg-primary text-primary-foreground" : "bg-surface text-primary"}`}
          >
            {turn.content}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Návrhy zpráv">
        {SUGGESTIONS.map((suggestion) => (
          <Button key={suggestion} type="button" variant="outline" size="sm" disabled={pending} onClick={() => void sendText(suggestion)}>
            {suggestion}
          </Button>
        ))}
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="dilobot-zprava">
          Zpráva Dílobotovi
        </label>
        <input
          id="dilobot-zprava"
          className={fieldClass}
          value={draft}
          placeholder="Třeba přední kotouče na Octavii 2016"
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" variant="accent" disabled={pending || !draft.trim()}>
          {pending ? "Píše…" : "Odeslat"}
        </Button>
      </form>
      {notice ? <p className="rounded-2xl bg-surface px-3 py-3 text-sm leading-6 text-primary">{notice}</p> : null}
    </div>
  );
}
