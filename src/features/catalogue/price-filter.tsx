"use client";

import {useState} from "react";
import {RangeSlider} from "@/components/lightswind/range-slider";
import {parsePricePaise} from "@/lib/validation/discovery";

const currency = new Intl.NumberFormat("en-IN", {style: "currency", currency: "INR"});

function displayPrice(paise: number) {
  return currency.format(paise / 100);
}

function inputPrice(paise: number) {
  const fraction = paise % 100;
  return String(Math.floor(paise / 100)) + (fraction ? "." + String(fraction).padStart(2, "0") : "");
}

export function PriceFilter({catalogueMaximum, initialMin, initialMax}: {
  catalogueMaximum: number;
  initialMin: string;
  initialMax: string;
}) {
  const [minimum, setMinimum] = useState(initialMin);
  const [maximum, setMaximum] = useState(initialMax);
  const [ceiling, setCeiling] = useState(Math.max(catalogueMaximum, parsePricePaise(initialMin) ?? 0, parsePricePaise(initialMax) ?? 0));
  const low = parsePricePaise(minimum) ?? 0;
  const high = parsePricePaise(maximum) ?? ceiling;

  function updatePrice(value: string, setPrice: (value: string) => void) {
    setPrice(value);
    const parsed = parsePricePaise(value);
    if (parsed !== null) setCeiling(previous => Math.max(previous, parsed));
  }

  return (
    <div className="grid min-w-0 gap-2 sm:col-span-2">
      {catalogueMaximum > 0 && (
        <RangeSlider
          label="Price range"
          thumbLabels={["Minimum price", "Maximum price"]}
          value={[Math.min(low, high), high]}
          min={0}
          max={ceiling}
          step={ceiling < 1000 ? 1 : 100}
          disabled={low > high}
          variant="rose"
          showValue
          showTooltip="never"
          formatTooltip={displayPrice}
          onValueChange={range => {
            if (!Array.isArray(range)) return;
            if (range[0] !== low) setMinimum(inputPrice(range[0]));
            if (range[1] !== high) setMaximum(inputPrice(range[1]));
          }}
        />
      )}
      <div className="grid min-w-0 grid-cols-2 gap-2">
        <label>Min ₹
          <input type="number" inputMode="decimal" min="0" step="0.01" name="min" value={minimum}
            onChange={event => updatePrice(event.currentTarget.value, setMinimum)} />
        </label>
        <label>Max ₹
          <input type="number" inputMode="decimal" min="0" step="0.01" name="max" value={maximum}
            onChange={event => updatePrice(event.currentTarget.value, setMaximum)} />
        </label>
      </div>
    </div>
  );
}
