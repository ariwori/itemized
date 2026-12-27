import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelpProvider } from "../components/HelpContext";
import { HelpPage } from "./HelpPage";
import { SettingsPage } from "./SettingsPage";
import { applyLanguage } from "../i18n";
import { ContextualHelpDrawer } from "../components/ContextualHelpDrawer";

describe("In-app Help and Contextual Help", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("switches guide content, search and common tasks with the application language", async () => {
    render(
      <MemoryRouter initialEntries={["/help"]}>
        <Routes><Route path="/help/*" element={<HelpPage />} /></Routes>
      </MemoryRouter>
    );
    expect(screen.getByText("Add your first product")).toBeInTheDocument();
    await act(async () => { await applyLanguage("zh-CN"); });
    const search = screen.getByLabelText("搜索用户指南");
    expect(screen.getByText("添加第一个商品")).toBeInTheDocument();
    fireEvent.change(search, { target: { value: "部分库存追踪" } });
    expect(screen.getAllByText("库存与到期跟踪").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText("添加第一个商品"));
    expect(screen.getByRole("heading", { name: "快速入门" })).toBeInTheDocument();
    expect(screen.getByRole("article")).toHaveAttribute("lang", "zh-CN");
    await act(async () => { await applyLanguage("de"); });
    expect(screen.getByRole("heading", { name: "Getting started" })).toBeInTheDocument();
    expect(screen.getByRole("article")).toHaveAttribute("lang", "en");
  });

  it("uses the same locale for contextual help and preserves the article on language changes", async () => {
    render(<MemoryRouter><ContextualHelpDrawer target={{ kind: "screen", value: "settings/printers" }} onNavigateSlug={vi.fn()} onClose={vi.fn()} /></MemoryRouter>);
    await screen.findByText("Label printing and visual label designer");
    await act(async () => { await applyLanguage("zh-CN"); });
    await screen.findByText("标签打印与可视化标签设计器");
    expect(screen.getByRole("article")).toHaveAttribute("lang", "zh-CN");
    await act(async () => { await applyLanguage("en"); });
    await screen.findByText("Label printing and visual label designer");
    expect(screen.getByRole("article")).toHaveAttribute("lang", "en");
  });

  it("focuses search on /help landing, renders all nine task entries, and searches offline guides", async () => {
    render(
      <MemoryRouter initialEntries={["/help"]}>
        <Routes>
          <Route path="/help" element={<HelpPage />} />
          <Route path="/help/*" element={<HelpPage />} />
        </Routes>
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText(/Search User Guide/i);
    expect(document.activeElement).toBe(searchInput);

    expect(screen.getByText("Add your first product")).toBeInTheDocument();
    expect(screen.getByText("Scan a barcode to purchase or consume")).toBeInTheDocument();
    expect(screen.getByText("Organize locations and categories")).toBeInTheDocument();
    expect(screen.getByText("Track expiration dates and due rules")).toBeInTheDocument();
    expect(screen.getByText("Manage your shopping list")).toBeInTheDocument();
    expect(screen.getByText("Print QR labels on any label printer")).toBeInTheDocument();
    expect(screen.getAllByText("Install itemized on your phone").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Use keyboard shortcuts")).toBeInTheDocument();
    expect(screen.getByText("Self-host itemized")).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "ZPL" } });
    expect(screen.getByRole("status").textContent).toMatch(/guide/);
    expect(screen.getAllByText(/Label printing and visual label designer/i).length).toBeGreaterThanOrEqual(1);

    // Navigate to article view
    fireEvent.click(screen.getByText("Print QR labels on any label printer"));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Label printing and visual label designer" })).toBeInTheDocument();
    });

    // Desktop left sub-nav highlights active guide and navigates directly between guides and Overview
    const helpNav = screen.getByRole("navigation", { name: "User Guide navigation" });
    expect(within(helpNav).getByRole("button", { name: "Label printing and visual label designer" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    fireEvent.click(within(helpNav).getByRole("button", { name: "Push notifications" }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Push notifications" })).toBeInTheDocument();
    });

    // Mobile custom grouped dropdown preserves entry-point hierarchy and navigates back to Overview
    const mobileTrigger = screen.getByRole("button", { name: /^User Guide:/ });
    fireEvent.click(mobileTrigger);
    const mobileMenu = screen.getByRole("menu", { name: "User Guide" });
    expect(within(mobileMenu).getByText("Get started")).toBeInTheDocument();
    expect(within(mobileMenu).getByText("Use itemized")).toBeInTheDocument();
    expect(within(mobileMenu).getByText("Configure & connect")).toBeInTheDocument();
    expect(within(mobileMenu).getByRole("menuitemradio", { name: "Push notifications" })).toHaveAttribute(
      "aria-checked",
      "true"
    );

    // Outside click closes dropdown
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu", { name: "User Guide" })).not.toBeInTheDocument();

    // Selecting Overview returns to User Guide landing
    fireEvent.click(mobileTrigger);
    fireEvent.click(within(screen.getByRole("menu", { name: "User Guide" })).getByRole("menuitemradio", { name: "Overview" }));
    await waitFor(() => {
      expect(screen.getByLabelText(/Search User Guide/i)).toBeInTheDocument();
    });
  });

  it("opens contextual Help from a Settings card without discarding unsaved input", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/settings") {
          return new Response(
            JSON.stringify({
              base_url: "https://itemized.example.com",
              due_date_average_count: 3,
              oidc_issuer: "",
              oidc_client_id: "",
              oidc_has_secret: false,
              oidc_auto_provision: false,
              oidc_force: false,
              llm_provider: "",
              llm_model: "",
              llm_base_url: "",
              llm_has_api_key: false,
            }),
            { status: 200 }
          );
        }
        if (url === "/api/users") return new Response(JSON.stringify({ users: [] }), { status: 200 });
        if (url === "/api/printers") return new Response(JSON.stringify({ printers: [] }), { status: 200 });
        if (url === "/api/label-templates") return new Response(JSON.stringify({ templates: [] }), { status: 200 });
        return new Response(JSON.stringify({}), { status: 200 });
      })
    );

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/settings?tab=printing"]}>
          <HelpProvider>
            <SettingsPage user={{ id: 1, email: "admin@example.com", role: "admin", created_at: "", updated_at: "" }} />
          </HelpProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    // Type unsaved input in Printer name field
    const printerInput = screen.getByPlaceholderText("Printer name") as HTMLInputElement;
    fireEvent.change(printerInput, { target: { value: "Kitchen Zebra" } });
    expect(printerInput.value).toBe("Kitchen Zebra");

    // Click Learn more on Label Printers card
    const learnMoreBtn = document.querySelector('button[data-help-screen="settings/printers"]') as HTMLButtonElement;
    expect(learnMoreBtn).not.toBeNull();
    fireEvent.click(learnMoreBtn);

    const drawer = await screen.findByTestId("contextual-help-drawer");
    expect(drawer.className).toContain("pb-[env(safe-area-inset-bottom)]");
    expect(drawer.className).toContain("lg:pb-0");
    await waitFor(() => {
      expect(drawer.textContent).toContain("Label printing and visual label designer");
    });
    expect(drawer.textContent).toContain("Offline User Guide");
    expect(within(drawer).getByRole("link", { name: "Open User Guide" })).toHaveAttribute("href", "/help");

    // Close contextual help and confirm unsaved input is preserved
    fireEvent.click(screen.getByRole("button", { name: "Close contextual help" }));
    expect(screen.queryByTestId("contextual-help-drawer")).not.toBeInTheDocument();
    expect(printerInput.value).toBe("Kitchen Zebra");
  });
});
