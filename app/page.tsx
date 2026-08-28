"use client";

import { useState, useMemo } from "react";
import { Leg, presets, generatePayoffCurve, getStrategyMetrics, totalPayoff } from "@/lib/payoff";
import PayoffChart from "@/components/PayoffChart";

export default function Home() {
  const [presetKey, setPresetKey] = useState<string>("longCall");
  const [legs, setLegs] = useState<Leg[]>(presets.longCall.legs);
  const [spotPrice, setSpotPrice] = useState<number>(presets.longCall.spot);
  const [hoverData, setHoverData] = useState<{ price: number; payoff: number } | null>(null);

  // Price range for chart (spot +/- 30%)
  const priceRange: [number, number] = useMemo(() => {
    const range = spotPrice * 0.4;
    return [Math.max(0, spotPrice - range), spotPrice + range];
  }, [spotPrice]);

  const curve = useMemo(
    () => generatePayoffCurve(legs, priceRange[0], priceRange[1], 200),
    [legs, priceRange]
  );

  const metrics = useMemo(
    () => getStrategyMetrics(legs, priceRange),
    [legs, priceRange]
  );

  const currentPL = useMemo(
    () => totalPayoff(legs, spotPrice),
    [legs, spotPrice]
  );

  // Display P/L: use hover if hovering, otherwise spot
  const displayPrice = hoverData && hoverData.price > 0 ? hoverData.price : spotPrice;
  const displayPL = hoverData && hoverData.price > 0 ? hoverData.payoff : currentPL;

  const loadPreset = (key: string) => {
    setPresetKey(key);
    setLegs(presets[key].legs.map((l) => ({ ...l })));
    setSpotPrice(presets[key].spot);
  };

  const updateLeg = (index: number, field: keyof Leg, value: number) => {
    setLegs((prev) =>
      prev.map((l, i) => (i === index ? { ...l, [field]: value } : l))
    );
  };

  const presetKeys = Object.keys(presets);

  return (
    <main className="min-h-screen p-4 md:p-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="text-center mb-6">
        <h1 className="text-3xl md:text-4xl font-bold mb-2" style={{ color: "var(--gold)" }}>
          Options Payoff Diagram
        </h1>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Pick a strategy, adjust the sliders, see exactly where you make and lose money
        </p>
      </div>

      {/* Disclaimer */}
      <div
        className="text-center text-xs mb-6 p-3 rounded-lg"
        style={{ background: "var(--card)", color: "var(--muted)", border: "1px solid var(--border)" }}
      >
        ⚠️ For education only. Not financial advice. Options involve risk and may not be suitable for all investors.
      </div>

      {/* Strategy selector */}
      <div className="flex flex-wrap gap-2 justify-center mb-6">
        {presetKeys.map((key) => (
          <button
            key={key}
            onClick={() => loadPreset(key)}
            className="px-4 py-2 rounded-lg text-sm transition-all"
            style={
              presetKey === key
                ? { background: "linear-gradient(135deg, var(--gold), var(--orange))", color: "var(--bg)", fontWeight: 700 }
                : { background: "var(--card)", color: "var(--text)", border: "1px solid var(--border)" }
            }
          >
            {presets[key].name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart */}
        <div className="lg:col-span-2">
          <div
            className="rounded-xl p-4 md:p-6"
            style={{ background: "var(--card)", border: "1px solid var(--border)" }}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold" style={{ color: "var(--orange)" }}>
                {metrics.name}
              </h2>
              <div className="text-right">
                <div className="text-xs" style={{ color: "var(--muted)" }}>
                  {hoverData && hoverData.price > 0 ? "At cursor:" : "At spot:"} ${displayPrice.toFixed(2)}
                </div>
                <div
                  className="text-xl font-bold"
                  style={{ color: displayPL >= 0 ? "var(--green)" : "var(--red)" }}
                >
                  {displayPL >= 0 ? "+" : ""}${displayPL.toFixed(2)}
                </div>
              </div>
            </div>

            <div style={{ aspectRatio: "2 / 1", minHeight: "300px" }}>
              <PayoffChart
                curve={curve}
                spotPrice={spotPrice}
                breakevens={metrics.breakevens}
                onHover={(price, payoff) => {
                  if (price > 0) {
                    setHoverData({ price, payoff });
                  } else {
                    setHoverData(null);
                  }
                }}
              />
            </div>

            <p className="text-xs mt-3" style={{ color: "var(--muted)" }}>
              {metrics.description}
            </p>
          </div>
        </div>

        {/* Controls + Metrics */}
        <div className="space-y-4">
          {/* Spot price slider */}
          <div
            className="rounded-xl p-4"
            style={{ background: "var(--card)", border: "1px solid var(--border)" }}
          >
            <label className="block text-sm mb-2" style={{ color: "var(--gold)" }}>
              Stock Price (Spot): ${spotPrice}
            </label>
            <input
              type="range"
              min={50}
              max={200}
              step={1}
              value={spotPrice}
              onChange={(e) => setSpotPrice(Number(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Legs */}
          <div
            className="rounded-xl p-4"
            style={{ background: "var(--card)", border: "1px solid var(--border)" }}
          >
            <h3 className="text-sm font-bold mb-3" style={{ color: "var(--gold)" }}>
              Position Legs
            </h3>
            <div className="space-y-4">
              {legs.map((leg, i) => (
                <div
                  key={i}
                  className="p-3 rounded-lg"
                  style={{ background: "var(--bg)", border: "1px solid var(--border)" }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold" style={{ color: "var(--text)" }}>
                      Leg {i + 1}: {leg.position === "long" ? "LONG" : "SHORT"} {leg.type.toUpperCase()}
                    </span>
                    <span
                      className="text-xs px-2 py-0.5 rounded"
                      style={{
                        background: leg.position === "long" ? "rgba(74, 222, 128, 0.15)" : "rgba(248, 113, 113, 0.15)",
                        color: leg.position === "long" ? "var(--green)" : "var(--red)",
                      }}
                    >
                      {leg.position === "long" ? "BUY" : "SELL"}
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-xs" style={{ color: "var(--muted)" }}>
                        Strike: ${leg.strike}
                      </label>
                      <input
                        type="range"
                        min={50}
                        max={200}
                        step={5}
                        value={leg.strike}
                        onChange={(e) => updateLeg(i, "strike", Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                    <div>
                      <label className="text-xs" style={{ color: "var(--muted)" }}>
                        Premium: ${leg.premium.toFixed(2)}
                      </label>
                      <input
                        type="range"
                        min={0.5}
                        max={20}
                        step={0.5}
                        value={leg.premium}
                        onChange={(e) => updateLeg(i, "premium", Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                    <div>
                      <label className="text-xs" style={{ color: "var(--muted)" }}>
                        Quantity: {leg.quantity}
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={10}
                        step={1}
                        value={leg.quantity}
                        onChange={(e) => updateLeg(i, "quantity", Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Key metrics */}
          <div
            className="rounded-xl p-4"
            style={{ background: "var(--card)", border: "1px solid var(--border)" }}
          >
            <h3 className="text-sm font-bold mb-3" style={{ color: "var(--gold)" }}>
              Key Metrics
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span style={{ color: "var(--muted)" }}>Max Profit:</span>
                <span style={{ color: "var(--green)", fontWeight: 600 }}>
                  {metrics.maxProfit === null ? "Unlimited" : `$${metrics.maxProfit}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: "var(--muted)" }}>Max Loss:</span>
                <span style={{ color: "var(--red)", fontWeight: 600 }}>
                  {metrics.maxLoss === null ? "Unlimited" : `$${metrics.maxLoss}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: "var(--muted)" }}>Breakeven(s):</span>
                <span style={{ color: "var(--orange)", fontWeight: 600 }}>
                  {metrics.breakevens.length > 0
                    ? metrics.breakevens.map((b) => `$${b}`).join(", ")
                    : "N/A"}
                </span>
              </div>
            </div>
          </div>

          {/* Legend */}
          <div
            className="rounded-xl p-4"
            style={{ background: "var(--card)", border: "1px solid var(--border)" }}
          >
            <h3 className="text-sm font-bold mb-2" style={{ color: "var(--gold)" }}>
              How to Read This
            </h3>
            <div className="space-y-2 text-xs" style={{ color: "var(--muted)" }}>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded" style={{ background: "rgba(74, 222, 128, 0.3)" }} />
                Green = profit zone
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded" style={{ background: "rgba(248, 113, 113, 0.3)" }} />
                Red = loss zone
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-0.5" style={{ background: "var(--gold)" }} />
                Gold line = payoff curve
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-0.5" style={{ background: "var(--orange)" }} />
                Orange = breakeven price(s)
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="text-center text-xs mt-8 pb-4" style={{ color: "var(--muted)" }}>
        Options Payoff Diagram — Interactive Demo · For education only
      </footer>
    </main>
  );
}
