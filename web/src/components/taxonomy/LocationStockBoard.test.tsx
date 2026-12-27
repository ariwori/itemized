import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocationStockBoard, type LocationBoardCard } from "./LocationStockBoard";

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

function renderBoard(cards: LocationBoardCard[] = [card], baseLocationName?: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/locations/2?view=board"]}>
        <LocationStockBoard cards={cards} baseLocationName={baseLocationName} from="/locations/2?view=board" />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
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
