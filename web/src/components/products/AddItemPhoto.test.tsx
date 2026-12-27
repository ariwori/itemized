import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Product, Variant } from "../../api";
import { readProductText } from "../../utils/productOcr";
import { AddItemModal } from "./AddItemModal";

vi.mock("../../utils/productOcr", () => ({ readProductText: vi.fn() }));
vi.mock("../../utils/imageResize", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../utils/imageResize")>(),
  downscaleImage: async (file: File) => file,
}));

const dimensions = {
  volume_value: null, volume_unit: "ml", weight_value: null, weight_unit: null,
  length_value: null, length_unit: null, count_value: null, count_unit: null,
};
const product = {
  ...dimensions, id: 1, name: "酸奶", category_id: 1, default_location_id: 2,
  label_print_mode: "none", use_item_measurements: true,
} as Product;
const location = { id: 2, name: "Fridge", hierarchy_name: "Fridge", parent_id: null, is_freezer: false };
const variant = (id: number, name: string, size: number): Variant => ({
  ...dimensions, id, name, product_id: 1, volume_value: size, barcodes: [],
});
const variants = [
  variant(10, "草莓味", 250),
  variant(11, "草莓味", 500),
  variant(12, "原味", 250),
];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Add Item photo review", () => {
  it.each([
    ["Local OCR", "250", "ml"],
    ["AI vision", "0.25", "l"],
  ])("applies confirmed %s results to the purchase form before saving", async (method, amount, unit) => {
    const requests: { path: string; data: unknown }[] = [];
    const response = (data: unknown) => new Response(JSON.stringify(data));
    vi.stubGlobal("URL", class extends URL {
      static createObjectURL() { return "blob:packaging"; }
      static revokeObjectURL() {}
    });
    vi.mocked(readProductText).mockResolvedValue([["草莓味酸奶 250毫升", "有效期至 2027-02-28", "保质期 6个月"]]);
    vi.stubGlobal("fetch", vi.fn(async (path: string, init?: RequestInit) => {
      if (path === "/api/auth/status") {
        return response({ receipt_scan_enabled: true, printers_enabled: false, currency_code: "CNY" });
      }
      if (path === "/api/workflows/purchase/recognize-photos") {
        requests.push({ path, data: (init?.body as FormData).getAll("files").length });
        return response({ flavor: "草莓", package_size: "0.25 L", expiration_date: "2027-02-28", shelf_life_value: 6, shelf_life_unit: "months" });
      }
      if (path === "/api/workflows/purchase") {
        requests.push({ path, data: JSON.parse(String(init?.body)) });
        return response({ items: [{ id: 33 }], product });
      }
      return response({});
    }));

    const onAdded = vi.fn();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AddItemModal product={product} variants={variants} locations={[location]} stores={[]}
            itemCustomFields={[]} productCustomFields={[]} onClose={() => {}} onAdded={onAdded}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByRole("combobox", { name: "Existing variant" })).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Photo intake" }));
    const review = screen.getByRole("region", { name: "Photo intake" });
    const picker = review.querySelector<HTMLInputElement>("input[multiple]")!;
    fireEvent.change(picker, { target: { files: [new File(["test"], "package.png", { type: "image/png" })] } });
    const recognize = within(review).getByRole("button", { name: method });
    await waitFor(() => expect(recognize).toBeEnabled());
    fireEvent.click(recognize);
    const variantPicker = await within(review).findByRole("combobox", { name: "Variant to apply" });
    expect(variantPicker).toHaveValue("10");
    const chosenVariant = method === "AI vision" ? 12 : 10;
    if (chosenVariant !== 10) fireEvent.change(variantPicker, { target: { value: String(chosenVariant) } });
    expect(requests.filter(({ path }) => path === "/api/workflows/purchase")).toHaveLength(0);

    fireEvent.click(within(review).getByRole("button", { name: "Apply" }));
    expect(screen.getByRole("combobox", { name: "Existing variant" })).toHaveValue(String(chosenVariant));
    expect(screen.getByText(/Shelf life.*6 months/)).toBeInTheDocument();
    expect(requests.filter(({ path }) => path === "/api/workflows/purchase")).toHaveLength(0);
    fireEvent.click(within(screen.getByTestId("add-item-modal-footer")).getByRole("button", { name: "Add Item" }));

    await waitFor(() => expect(onAdded).toHaveBeenCalledWith({ count: 1, printWarnings: undefined }));
    expect(requests.at(-1)).toMatchObject({
      path: "/api/workflows/purchase",
      data: {
        product_id: 1, variant_id: chosenVariant, due_on_date: "2027-02-28",
        volume_value: Number(amount), volume_unit: unit, shelf_life: { value: 6, unit: "months" },
      },
    });
    const visionRequests = requests.filter(({ path }) => path.endsWith("/recognize-photos"));
    expect(visionRequests).toHaveLength(method === "AI vision" ? 1 : 0);
    if (method === "Local OCR") expect(readProductText).toHaveBeenCalledOnce();
  });
});
