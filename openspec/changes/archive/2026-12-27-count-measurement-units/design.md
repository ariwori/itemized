Count measurements reuse the existing value and unit fields across products, variants, shopping cart entries, and stock items. Unit IDs are stored independently of language and translated at display time. Barcode ratios and the number of stock units entered on a purchase use the existing quantity fields.

Photo intake shares one measurement parser between local OCR and AI suggestions. A unit is applied only when the text identifies a supported measurement. A standalone local OCR count can be used if the photo does not supply an explicit size label and only one measurement is found.

Each count unit forms its own comparison basis for unit prices and absolute depletion rates. No ratio between packaging levels is inferred from the unit names.
