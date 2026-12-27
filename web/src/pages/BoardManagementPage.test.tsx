import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { it, expect, vi } from "vitest";
import { AppRoutes } from "../App";
import { HelpProvider } from "../components/HelpContext";
import { BoardManagementPage } from "./BoardManagementPage";

it("shows a LAN share URL and its QR code when a permanent link is created", async () => {
  const url = "http://192.168.50.2:8080/shared-board#board_test";
  const share = { id: 1, location_id: 2, include_children: true, source_network: "192.168.50.0/24", expires_at: null };
  let shares: (typeof share)[] = [];
  const fetchMock = vi.fn(async (path: string, options?: RequestInit) => {
    if (path === "/api/locations") {
      return Response.json({ locations: [{ id: 2, name: "Fridge", hierarchy_name: "Fridge" }] });
    }
    if (path === "/api/board-shares" && options?.method === "POST") {
      shares = [share];
      return Response.json({ share, url, qr_png: "aXRlbWl6ZWQ=" }, { status: 201 });
    }
    if (path === "/api/board-shares/settings") {
      return Response.json({ base_url: "", footer_text: "" });
    }
    return Response.json({ shares });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/boards"]}>
        <BoardManagementPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
  const locationTrigger = await screen.findByRole("button", { name: "Location" });
  fireEvent.click(locationTrigger);
  fireEvent.click(await within(screen.getByTestId("hierarchy-portal-menu")).findByRole("button", { name: "Fridge" }));
  expect(locationTrigger).toHaveTextContent("Fridge");
  fireEvent.change(screen.getByRole("textbox", { name: "Allowed IP address or CIDR" }), {
    target: { value: share.source_network },
  });
  fireEvent.change(screen.getByRole("combobox", { name: "Valid for (days)" }), {
    target: { value: "0" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create read-only link" }));

  expect(await screen.findByDisplayValue(url)).toBeInTheDocument();
  const qr = screen.getByRole("link", { name: "QR Code" });
  expect(qr).toHaveAttribute("download", "itemized-board-qr.png");
  expect(within(qr).getByRole("img")).toHaveAttribute("src", "data:image/png;base64,aXRlbWl6ZWQ=");
  expect(fetchMock).toHaveBeenCalledWith("/api/board-shares", expect.objectContaining({
    body: JSON.stringify({
      location_id: 2, include_children: true, source_network: share.source_network, expires_in_days: 0,
    }),
  }));
  await screen.findByRole("button", { name: "Revoke" });
  expect(screen.queryByText("Open Stock Board")).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Fridge" })).not.toBeInTheDocument();
});

it("shows the link and QR code again for an existing share", async () => {
  const url = "https://itemized.test/shared-board#board_existing";
  const share = { id: 1, location_id: 2, include_children: true, source_network: "192.168.50.0/24", expires_at: null };
  const fetchMock = vi.fn(async (path: string) => {
    if (path === "/api/locations") {
      return Response.json({ locations: [{ id: 2, name: "Fridge", hierarchy_name: "Fridge" }] });
    }
    if (path === "/api/board-shares") {
      return Response.json({ shares: [share] });
    }
    if (path === "/api/board-shares/settings") {
      return Response.json({ base_url: "", footer_text: "" });
    }
    if (path === "/api/board-shares/1") {
      return Response.json({ share, url, qr_png: "ZXhpc3Rpbmc=" });
    }
    return Response.json({});
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/boards"]}>
        <BoardManagementPage />
      </MemoryRouter>
    </QueryClientProvider>
  );

  fireEvent.click(await screen.findByRole("button", { name: "View" }));
  expect(await screen.findByDisplayValue(url)).toBeInTheDocument();
  const qr = screen.getByRole("link", { name: "QR Code" });
  expect(qr).toHaveAttribute("download", "itemized-board-qr.png");
  expect(within(qr).getByRole("img")).toHaveAttribute("src", "data:image/png;base64,ZXhpc3Rpbmc=");
  expect(fetchMock).toHaveBeenCalledWith("/api/board-shares/1", expect.anything());

  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByDisplayValue(url)).not.toBeInTheDocument();
});

it("saves board settings, including footer text", async () => {
  let baseUrl = "";
  let footerText = "";
  const fetchMock = vi.fn(async (path: string, options?: RequestInit) => {
    if (path === "/api/locations") {
      return Response.json({ locations: [{ id: 2, name: "Fridge", hierarchy_name: "Fridge" }] });
    }
    if (path === "/api/board-shares") {
      return Response.json({ shares: [] });
    }
    if (path === "/api/board-shares/settings" && options?.method === "PATCH") {
      const body = JSON.parse(String(options.body));
      baseUrl = body.base_url;
      footerText = body.footer_text;
      return Response.json({ base_url: baseUrl, footer_text: footerText });
    }
    if (path === "/api/board-shares/settings") {
      return Response.json({ base_url: baseUrl, footer_text: footerText });
    }
    return Response.json({});
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/boards"]}>
        <BoardManagementPage />
      </MemoryRouter>
    </QueryClientProvider>
  );

  const input = await screen.findByRole("textbox", { name: "Board base URL" });
  const footerInput = screen.getByRole("textbox", { name: "Footer text" });
  expect(input).toHaveValue("");
  expect(footerInput).toHaveValue("");
  expect(footerInput).toHaveAttribute("maxlength", "60");
  fireEvent.change(input, { target: { value: "https://board.example.com/itemized" } });
  fireEvent.change(footerInput, { target: { value: "Kitchen board" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Board settings saved.")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith("/api/board-shares/settings", expect.objectContaining({
    method: "PATCH",
    body: JSON.stringify({ base_url: "https://board.example.com/itemized", footer_text: "Kitchen board" }),
  }));
  expect(input).toHaveValue("https://board.example.com/itemized");
  expect(footerInput).toHaveValue("Kitchen board");
});

it("takes members to Locations with a new-tab board link in More and never requests share links", async () => {
  const fetchMock = vi.fn(async (path: string) => {
    if (path === "/api/auth/status") return Response.json({ user: { id: 1, email: "test@example.org", role: "member" } });
    if (path === "/api/locations") return Response.json({ locations: [{ id: 2, name: "Fridge", hierarchy_name: "Kitchen > Fridge" }] });
    return Response.json({ categories: [] });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/boards"]}>
        <HelpProvider><AppRoutes /></HelpProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
  fireEvent.click(await screen.findByRole("button", { name: "Actions for Fridge" }));
  const board = await screen.findByRole("menuitem", { name: "Open Stock Board" });
  expect(board).toHaveAttribute("target", "_blank");
  expect(board).toHaveAttribute("rel", "noopener");
  expect(board).toHaveAttribute("href", "/locations/2?view=board");
  expect(screen.queryByRole("link", { name: "Board Management" })).not.toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalledWith("/api/board-shares", expect.anything());
});
