import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocationStockBoard, type LocationBoardCard } from "./LocationStockBoard";
import {
  BOARD_GROUP_BY_LOCATION_STORAGE_KEY,
  BoardGroupedContext,
  StockBoardLayout,
} from "./StockBoardLayout";

const card: LocationBoardCard = {
  product_id: 91,
  product_name: "Eggs",
  location_id: 3,
  location_name: "Fridge > Drawer",
  quantity: 4,
  unopened_count: 4,
  next_due_on_date: "2026-12-25",
  status: "overdue",
};

function renderBoard(cards: LocationBoardCard[] = [card], baseLocationName?: string, grouped = false) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/locations/2?view=board"]}>
        <BoardGroupedContext.Provider value={grouped}>
          <LocationStockBoard cards={cards} baseLocationName={baseLocationName} from="/locations/2?view=board" />
        </BoardGroupedContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.removeItem(BOARD_GROUP_BY_LOCATION_STORAGE_KEY);
});

describe("LocationStockBoard undo", () => {
  it("shows card locations relative to the board and names stock at the board location", () => {
    renderBoard([
      { ...card, location_name: "Kitchen > Fridge > Drawer" },
      { ...card, product_id: 92, product_name: "Milk", location_id: 2, location_name: "Kitchen > Fridge" },
    ], "Kitchen > Fridge");

    const drawer = screen.getByRole("link", { name: "Eggs" }).closest("article");
    const fridge = screen.getByRole("link", { name: "Milk" }).closest("article");
    expect(drawer).not.toBeNull();
    expect(fridge).not.toBeNull();
    expect(within(drawer!).getByText("Drawer")).toBeInTheDocument();
    expect(within(fridge!).getByText("Fridge")).toBeInTheDocument();
    expect(screen.queryByText("Kitchen > Fridge > Drawer")).not.toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Eggs" })).toBeInTheDocument();
  });

  it("groups cards by sublocation while retaining group and card order", () => {
    renderBoard([
      { ...card, location_name: "Kitchen > Fridge > Drawer" },
      { ...card, product_id: 92, product_name: "Milk", location_id: 2, location_name: "Kitchen > Fridge" },
      { ...card, product_id: 93, product_name: "Cheese", location_name: "Kitchen > Fridge > Drawer" },
      { ...card, product_id: 94, product_name: "Butter", location_id: 4, location_name: "Kitchen > Fridge > Door" },
    ], "Kitchen > Fridge", true);

    expect(screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"))).toEqual([
      "Drawer",
      "Fridge",
      "Door",
    ]);
    const drawer = screen.getByRole("region", { name: "Drawer" });
    expect(within(drawer).getByRole("heading", { level: 2, name: "Drawer" })).toBeInTheDocument();
    expect(within(drawer).getAllByRole("article")).toHaveLength(2);
    expect(within(drawer).getAllByRole("heading", { level: 3 })).toHaveLength(2);
    expect(within(drawer).getByRole("link", { name: "Eggs" })).toBeInTheDocument();
    expect(within(drawer).getByRole("link", { name: "Cheese" })).toBeInTheDocument();
    expect(within(drawer).queryByRole("link", { name: "Milk" })).not.toBeInTheDocument();
  });

  it("switches sublocation grouping from the shared board header", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const cards = [
      { ...card, location_name: "Kitchen > Fridge > Drawer" },
      { ...card, product_id: 92, product_name: "Milk", location_id: 2, location_name: "Kitchen > Fridge" },
    ];
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/locations/2?view=board"]}>
          <StockBoardLayout name="Kitchen > Fridge">
            <LocationStockBoard cards={cards} baseLocationName="Kitchen > Fridge" from="/locations/2?view=board" />
          </StockBoardLayout>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.queryByRole("region", { name: "Drawer" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Group by sublocation" }));
    expect(screen.getByRole("region", { name: "Drawer" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Fridge" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Group by sublocation" })).toHaveAttribute("aria-pressed", "true");
  });

  it("restores the previous open and due dates after opening an item", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/products/91/open-next?location_id=3") {
        return Response.json({
          item: { id: 501, product_id: 91, location_id: 3 },
          previous: { id: 501, opened_on_date: null, due_on_date: "2026-12-25" },
        });
      }
      return Response.json({});
    });
    vi.stubGlobal("fetch", fetchMock);
    renderBoard();

    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(await screen.findByText("Opened 1 Eggs from Fridge > Drawer")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/products/91/open-next?location_id=3", expect.anything());

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/items/501", expect.objectContaining({
      method: "PATCH",
      body: JSON.stringify({ opened_on_date: null, due_on_date: "2026-12-25" }),
    })));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument());
  });

  it("keeps only the latest action's undo entry", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/products/91/open-next?location_id=3") {
        return Response.json({
          item: { id: 501, product_id: 91, location_id: 3 },
          previous: { id: 501, opened_on_date: null, due_on_date: "2026-12-25" },
        });
      }
      if (url === "/api/products/91/consume-quantity") {
        return Response.json({ batch_id: "eggs-batch", consumed_count: 2, available_count: 2 });
      }
      if (url === "/api/items/consumption-batches/eggs-batch/undo") {
        return Response.json({ restored_count: 2 });
      }
      return Response.json({});
    });
    vi.stubGlobal("fetch", fetchMock);
    renderBoard();

    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    await screen.findByText("Opened 1 Eggs from Fridge > Drawer");

    fireEvent.click(screen.getByRole("button", { name: "Consume" }));
    const confirm = screen.getByRole("dialog");
    fireEvent.click(within(confirm).getByRole("button", { name: "2" }));
    fireEvent.click(within(confirm).getByRole("button", { name: "Consume" }));
    expect(await screen.findByText("Consumed 2 items from Fridge > Drawer")).toBeInTheDocument();
    expect(screen.queryByText("Opened 1 Eggs from Fridge > Drawer")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      "/api/items/consumption-batches/eggs-batch/undo",
      expect.anything()
    ));
    expect(fetchMock).not.toHaveBeenCalledWith("/api/items/501", expect.anything());
  });

  it("dismisses the undo entry after eight seconds", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(async () => Response.json({
      item: { id: 501, product_id: 91, location_id: 3 },
      previous: { id: 501, opened_on_date: null, due_on_date: "2026-12-25" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      renderBoard();
      const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
      fireEvent.click(screen.getByRole("button", { name: "Open" }));
      await advance(0);
      expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();

      await advance(7999);
      expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
      await advance(1);
      expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
