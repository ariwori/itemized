import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { AppRoutes } from "../App";

it("loads guest covers with the share token only, handles missing photos and releases temporary URLs", async () => {
  const token = "board_" + "a".repeat(43);
  const card = {
    product_id: 1, product_name: "Milk", cover_image_id: "milk",
    location_id: 3, location_name: "Kitchen > Fridge > Door", quantity: 3, unopened_count: 3,
    next_due_on_date: "2026-12-28", status: "due_soon",
  };
  const fetchMock = vi.fn(async (url: string) => {
    if (url === "/api/shared-board") return Response.json({ name: "Kitchen > Fridge", footer_text: "Kitchen board", cards: [
      card, { ...card, product_id: 2, product_name: "Eggs", cover_image_id: "missing" },
      { ...card, product_id: 3, product_name: "Cheese", cover_image_id: null, location_name: "Kitchen > Fridge" },
    ] });
    if (url === "/api/shared-board/thumbnails/milk") return new Response("thumbnail", { headers: { "Content-Type": "image/jpeg" } });
    return new Response("", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const revoke = vi.fn();
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = () => "blob:milk";
    static revokeObjectURL = revoke;
  });
  try {
    const { unmount } = render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[`/shared-board#${token}`]}><AppRoutes /></MemoryRouter>
      </QueryClientProvider>
    );
    const [milk, eggs, cheese] = await screen.findAllByRole("article");
    await waitFor(() => expect(milk.querySelector("img")).toHaveAttribute("src", "blob:milk"));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Kitchen > Fridge");
    expect(screen.getByTestId("board-clock")).toBeInTheDocument();
    expect(screen.getByText("Kitchen board")).toBeInTheDocument();
    expect(within(milk).getByText("Door")).toBeInTheDocument();
    expect(within(cheese).getByText("Fridge")).toBeInTheDocument();
    expect(screen.queryByText("Kitchen > Fridge > Door")).not.toBeInTheDocument();
    expect(eggs.querySelector("img")).toBeNull();
    expect(cheese.querySelector("img")).toBeNull();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button").map((button) => button.getAttribute("aria-label") || button.textContent?.trim())).toEqual([
      "Group by sublocation",
      "Refresh",
    ]);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    for (const path of ["", "/thumbnails/milk", "/thumbnails/missing"]) {
      expect(fetchMock).toHaveBeenCalledWith("/api/shared-board" + path, expect.objectContaining({
        headers: { Authorization: `Bearer ${token}` }, credentials: "omit", cache: "no-store", redirect: "error",
      }));
    }
    unmount();
    expect(revoke).toHaveBeenCalledWith("blob:milk");
  } finally {
    vi.unstubAllGlobals();
  }
});

it("resets the automatic timer on manual refresh and stops polling after access is denied", async () => {
  vi.useFakeTimers();
  const stock = (quantity: number) => Response.json({
    name: "Fridge",
    cards: [{ product_id: 1, product_name: "Milk", location_id: 2, location_name: "Fridge", quantity, status: "stock" }],
  });
  let finish!: (response: Response) => void;
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(stock(4))
    .mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve; }))
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce(stock(2))
    .mockResolvedValueOnce(new Response(null, { status: 403 }))
    .mockResolvedValueOnce(stock(1));
  vi.stubGlobal("fetch", fetchMock);
  try {
    const { unmount } = render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/shared-board#board_" + "b".repeat(43)]}><AppRoutes /></MemoryRouter>
      </QueryClientProvider>
    );
    const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
    await advance(0);
    expect(screen.getByText("4 in stock")).toBeInTheDocument();
    await advance(55_000);
    const refresh = screen.getByRole("button", { name: "Refresh" });
    fireEvent.click(refresh);
    expect(refresh).toBeDisabled();
    expect(refresh).toHaveAttribute("aria-busy", "true");
    fireEvent.click(refresh);
    await advance(10_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText("4 in stock")).toBeInTheDocument();

    await act(async () => { finish(stock(3)); });
    expect(screen.getByText("3 in stock")).toBeInTheDocument();
    expect(refresh).toBeEnabled();
    await advance(59_999);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await advance(1);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await advance(60_000);
    expect(screen.getByText("2 in stock")).toBeInTheDocument();

    await advance(60_000);
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await advance(120_000);
    expect(fetchMock).toHaveBeenCalledTimes(5);
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await advance(0);
    expect(screen.getByText("1 in stock")).toBeInTheDocument();
    unmount();
    await advance(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(6);
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
