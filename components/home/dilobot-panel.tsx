"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import type { ClientSearchQuery } from "@/lib/search/public-offer";

type Turn = { role: "user" | "assistant"; content: string };

export const DILOBOT_UNAVAILABLE = "Dílobot teď není dostupný, vyberte kategorii a zadejte OEM.";

export const DILOBOT_SPEC_MISSING = "Dílobot nepředal kategorii a OEM číslo. Vyberte je ve formuláři.";

const LIVE_WELCOME =
  "Dílobot je AI asistent DámeDíly.cz. Ptá se jen na to, co k dílu chybí, a když to jde, spustí hledání.";

const SUGGESTIONS = ["Přední brzdové kotouče", "Potřebuji olejový filtr", "Kde najdu OEM číslo?"];

const fieldClass =
  "min-w-0 flex-1 rounded-2xl border border-line bg-background px-3 py-2 text-base text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2";

function historyForApi(turns: readonly Turn[]): Turn[] {
  const sliced = turns.slice(-12);
  const firstUser = sliced.findIndex((turn) => turn.role === "user");
  return firstUser === -1 ? [] : sliced.slice(firstUser);
}

export function DilobotPanel({
  live,
  onSearch,
}: {
  live: boolean;
  onSearch: (query: ClientSearchQuery) => void | boolean;
}) {
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const welcome = live ? LIVE_WELCOME : DILOBOT_UNAVAILABLE;

  async function sendText(content: string) {
    const text = content.trim();
    if (!text || pending) return;
    if (!live) {
      setTurns((current) => [...current, { role: "user", content: text }, { role: "assistant", content: DILOBOT_UNAVAILABLE }]);
      setDraft("");
      setNotice(null);
      return;
    }

    const history = historyForApi([...turns, { role: "user", content: text }]);
    setTurns((current) => [...current, { role: "user", content: text }]);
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
        setNotice(DILOBOT_UNAVAILABLE);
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
            const accepted = onSearch({
              oemNumber: body.specification?.oemNumber ?? null,
              vehicle: body.specification?.vehicle ?? null,
              category: body.specification?.part ?? null,
              rawQuery: text,
              queryType: "chat",
            });
            if (accepted === false) {
              setTurns((current) => [...current, { role: "assistant", content: DILOBOT_SPEC_MISSING }]);
            }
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
      <p className="rounded-2xl bg-surface px-3 py-2 text-sm leading-6 text-primary">{welcome}</p>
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
