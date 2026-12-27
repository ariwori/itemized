## MODIFIED Requirements

### Requirement: Normalized unit-price calculation from measurements
For priced purchases, the system SHALL use the first positive measurement on the item, variant, or product, in that order. The unit price SHALL use the mapped product unit when it is compatible, including a unit-only default, or the entry's mapped unit otherwise. Weight, volume, and length units SHALL convert within their dimension. Count prices SHALL compare only within the same count unit.

#### Scenario: Comparing different package sizes in weight units
- **WHEN** a product with default `16 oz` has a `16 oz` variant bought for `$4.00` (`400` minor units) and a `2 lb` (`32 oz`) variant bought for `$6.40` (`640` minor units)
- **THEN** the computed unit prices normalize to `$0.25 / oz` and `$0.20 / oz` respectively

#### Scenario: Normalizing to a human-scale product default unit
- **WHEN** a product has a default measurement of `1 lb` and variants `1 lb` bought for `$7.49` (`749` minor units) and `3 lb` bought for `$17.99` (`1799` minor units)
- **THEN** the computed unit prices normalize to `$7.49 / lb` (`unit_price_unit: "lb"`) and `~$6.00 / lb` (`unit_price_unit: "lb"`) respectively

#### Scenario: Resolving unit price from per-item measurement and unit-only product default
- **WHEN** a product has `use_item_measurements = true` with a unit-only default of `lb` (`weight_value: null, weight_unit: "lb"`) and an item has `weight_value = 1.44, weight_unit = "lb"` and `price_cents = 287` (and another item has `weight_value = 680, weight_unit = "g"` and `price_cents = 299`)
- **THEN** effective measurement resolves `item -> variant -> product`, yielding `~$1.99 / lb` (`unit_price_unit: "lb"`) for the `1.44 lb` item and anchoring the `680 g` item to `"lb"` (`unit_price_unit: "lb"`)

#### Scenario: Item measurement overrides variant and product measurements
- **WHEN** an item has `weight_value = 1.25, weight_unit = "lb"` on a variant with `weight_value = 1, weight_unit = "lb"`
- **THEN** unit-price calculation uses the item's `1.25 lb` measurement rather than the variant's `1 lb`

#### Scenario: Normalizing smaller variants to a larger product default unit
- **WHEN** a product has a default measurement of `1 gal` and a `64 fl_oz` variant bought for `$2.50` (`250` minor units)
- **THEN** the computed unit price normalizes to `$5.00 / gal` (`unit_price_unit: "gal"`)

#### Scenario: Scaling tiny measurement units to readable denominators
- **WHEN** a product, variant, or item measurement uses tiny units such as `500 g` at `$4.00`, `750 ml` at `$12.00`, `50 cm` at `$5.00`, `24 in` at `$4.00`, or `6 tsp` (`1 fl_oz`) at `$2.00`
- **THEN** the computed unit prices scale to `$0.80 / 100 g` (`"100g"`), `$1.60 / 100 ml` (`"100ml"`), `$10.00 / m` (`"m"`), `$2.00 / ft` (`"ft"`), and `$2.00 / fl oz` (`"fl_oz"`) respectively

#### Scenario: Anchoring cross-system variants to the product default unit
- **WHEN** a product has a default measurement of `16 oz` and a `500 g` (`~17.637 oz`) variant is bought for `$4.00` (`400` minor units)
- **THEN** the computed unit price normalizes to the product's default unit (`~$0.2268 / oz`, `unit_price_unit: "oz"`) rather than `"100g"`

#### Scenario: Falling back to the entry's mapped unit when no product default is set
- **WHEN** a product has no default measurement and a `2 lb` variant is bought for `$6.40` (`640` minor units) while a `16 oz` variant is bought for `$4.00` (`400` minor units)
- **THEN** the `2 lb` entry normalizes to `$3.20 / lb` (`unit_price_unit: "lb"`) and the `16 oz` entry normalizes to `$0.25 / oz` (`unit_price_unit: "oz"`)

#### Scenario: Comparing different pack sizes in count units
- **WHEN** a product's `12 ct` variant was bought for `$3.60` (`360` minor units) and an `18 ct` variant was bought for `$4.50` (`450` minor units)
- **THEN** the computed unit prices normalize to `$0.30 / ct` and `$0.25 / ct` (`unit_price_unit: "ct"`) respectively

#### Scenario: Converting unit prices across imperial and metric units of the same dimension
- **WHEN** a product with no default measurement has a `16 oz` (`453.59237 g`) purchase at `$4.00` (`$0.25 / oz`) and a `500 g` purchase at `$4.00` (`$0.80 / 100 g`), or when converting `$0.25 / oz` to `"lb"`
- **THEN** converting the `16 oz` unit price to `100g` yields `~$0.8818 / 100g` and converting to `"lb"` yields `$4.00 / lb` (and likewise between any same-dimension volume or length units) so all entries compare on the same axis

#### Scenario: Cross-dimension conversions remain incomparable
- **WHEN** one purchase has a weight unit (`oz`, `lb`, or `100g`) and another has a volume (`fl_oz`, `gal`, or `100ml`), length (`ft` or `m`), or count (`ct`) unit
- **THEN** conversion is rejected as incomparable without falling back to an assumed density or ratio

#### Scenario: Missing or zero measurement omits unit price
- **WHEN** neither the item, its variant, nor its product defines a positive measurement (including a unit-only product default with no item or variant value)
- **THEN** the price history entry exposes `unit_price_cents: null` and `unit_price_unit: null` without error

#### Scenario: A price per bottle stays separate from a price per box

- **WHEN** a product has a default count unit of box and a purchase measures six bottles
- **THEN** its normalized price is expressed per bottle
- **AND** the price per bottle cannot be converted to a price per box
