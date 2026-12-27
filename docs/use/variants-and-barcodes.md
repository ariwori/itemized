---
title: Variants and barcodes
summary: Group brands and package sizes under one product, attach multiple barcodes, and merge duplicate products.
audience: user
entry_point: use
order: 4
capabilities:
  - variant-and-barcode-management
screens:
  - dialog/merge-products
---

![Product detail page displaying variants, attached barcodes, and individual stock items](../assets/product-detail.png)

Products represent the generic household item you track (such as *Tomatoes, Diced*), while **Variants** represent specific brands or package sizes (such as *Muir Glen 14.5 oz* or *Kirkland Organic 14.5 oz*).

## Adding variants and barcodes

1. Open any product's detail page (`/products/:id`).
2. Under **Variants**, add a variant name (brand, flavor, or size).
3. Attach one or more retail UPC/EAN barcodes to that variant. When you scan any attached barcode in **Scan**, itemized automatically selects both the product and the exact variant.

You can also assign or change the variant on existing in-stock items using the bulk selection bar on the Product detail page.

For products used unit by unit, count stock in individual units. If both packages contain the same product variant, assign both barcodes to that variant. An egg box barcode can suggest 10 eggs and a six-box case barcode can suggest 60. **Consume by quantity** then deducts individual eggs.

Use variant names to distinguish choices such as Plain 250 mL and Strawberry 250 mL. Assign each flavor its own barcode. Under **Measurement → Count**, choose a specific unit such as bottle, bag, box, or roll. Photo intake can suggest both the number and the printed unit, and unit prices compare purchases with the same count unit.

In **Add Item**, open **Photo intake** to read packaging with **Local OCR** or configured **AI vision**. A unique match for the flavor and package size is preselected. Review the variant, expiration date, and shelf life, then select **Apply** before saving the item.

## Merging duplicate products

If you accidentally created two products for the same item (for example, *Black Beans* and *Beans, Black*):

1. On any desktop or mobile list view, select the checkboxes for two or more products.
2. Open **More** in the bulk actions bar and click **Merge** to open the **Merge Products** dialog.
3. Choose the target product to keep and confirm.

Itemized moves all items, variants, and barcodes from the merged products into the target product without losing purchase history.
