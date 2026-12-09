/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DilobotPanel } from "@/components/home/dilobot-panel";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Dílobot", () => {
  it("živě pošle nejdřív zprávu zákazníka", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async () => new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<DilobotPanel live onSearch={vi.fn()} />);

    await user.type(screen.getByLabelText("Zpráva Dílobotovi"), "Kotouče");
    await user.click(screen.getByRole("button", { name: "Odeslat" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const call = fetchMock.mock.calls[0] as unknown as [string, { body: string }];
    const body = JSON.parse(call[1].body) as { messages: { role: string; content: string }[] };
    expect(body.messages[0]?.role).toBe("user");
    expect(body.messages[0]?.content).toBe("Kotouče");
  });
});
