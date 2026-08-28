"use client";

import { useMemo, useState, useRef } from "react";
import { PayoffPoint } from "@/lib/payoff";

interface PayoffChartProps {
  curve: PayoffPoint[];
  spotPrice: number;
  breakevens: number[];
  width?: number;
  height?: number;
  onHover?: (price: number, payoff: number) => void;
}

export default function PayoffChart({
  curve,
  spotPrice,
  breakevens,
  width = 800,
  height = 400,
  onHover,
}: PayoffChartProps) {
  const [hoverPrice, setHoverPrice] = useState<number | null>(null);
  const [hoverPayoff, setHoverPayoff] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const padding = { top: 30, right: 30, bottom: 50, left: 60 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;

  const { xScale, yScale, minPayoff, maxPayoff, minPrice, maxPrice, zeroY } = useMemo(() => {
    const prices = curve.map((p) => p.price);
    const payoffs = curve.map((p) => p.payoff);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const minPayoff = Math.min(...payoffs, 0);
    const maxPayoff = Math.max(...payoffs, 0);
    const range = maxPayoff - minPayoff || 1;

    const xScale = (price: number) =>
      padding.left + ((price - minPrice) / (maxPrice - minPrice || 1)) * innerW;

    const yScale = (payoff: number) =>
      padding.top + ((maxPayoff - payoff) / range) * innerH;

    const zeroY = yScale(0);

    return { xScale, yScale, minPayoff, maxPayoff, minPrice, maxPrice, zeroY };
  }, [curve, padding.left, padding.right, padding.top, padding.bottom, innerW, innerH]);

  const pathD = useMemo(() => {
    if (curve.length === 0) return "";
    return curve
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xScale(p.price).toFixed(1)} ${yScale(p.payoff).toFixed(1)}`)
      .join(" ");
  }, [curve, xScale, yScale]);

  const profitArea = useMemo(() => {
    if (curve.length === 0) return "";
    let d = "";
    let started = false;
    for (const p of curve) {
      if (p.payoff >= 0) {
        if (!started) {
          d += `M ${xScale(p.price).toFixed(1)} ${zeroY.toFixed(1)}`;
          started = true;
        }
        d += ` L ${xScale(p.price).toFixed(1)} ${yScale(p.payoff).toFixed(1)}`;
      } else if (started) {
        d += ` L ${xScale(p.price).toFixed(1)} ${zeroY.toFixed(1)}`;
        started = false;
      }
    }
    if (started) {
      d += ` L ${xScale(curve[curve.length - 1].price).toFixed(1)} ${zeroY.toFixed(1)}`;
    }
    d += " Z";
    return d;
  }, [curve, xScale, yScale, zeroY]);

  const lossArea = useMemo(() => {
    if (curve.length === 0) return "";
    let d = "";
    let started = false;
    for (const p of curve) {
      if (p.payoff < 0) {
        if (!started) {
          d += `M ${xScale(p.price).toFixed(1)} ${zeroY.toFixed(1)}`;
          started = true;
        }
        d += ` L ${xScale(p.price).toFixed(1)} ${yScale(p.payoff).toFixed(1)}`;
      } else if (started) {
        d += ` L ${xScale(p.price).toFixed(1)} ${zeroY.toFixed(1)}`;
        started = false;
      }
    }
    if (started) {
      d += ` L ${xScale(curve[curve.length - 1].price).toFixed(1)} ${zeroY.toFixed(1)}`;
    }
    d += " Z";
    return d;
  }, [curve, xScale, yScale, zeroY]);

  const yLabels = useMemo(() => {
    const labels: { value: number; y: number }[] = [];
    const steps = 5;
    for (let i = 0; i <= steps; i++) {
      const value = minPayoff + ((maxPayoff - minPayoff) * i) / steps;
      labels.push({ value: Math.round(value), y: yScale(value) });
    }
    return labels;
  }, [minPayoff, maxPayoff, yScale]);

  const xLabels = useMemo(() => {
    const labels: { value: number; x: number }[] = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const value = minPrice + ((maxPrice - minPrice) * i) / steps;
      labels.push({ value: Math.round(value), x: xScale(value) });
    }
    return labels;
  }, [minPrice, maxPrice, xScale]);

  // Handle mouse hover — find the closest price point
  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const svg = svgRef.current;
    const rect = svg.getBoundingClientRect();
    const scaleX = width / rect.width;
    const x = (e.clientX - rect.left) * scaleX;

    // Convert x to price
    const price = minPrice + ((x - padding.left) / innerW) * (maxPrice - minPrice);

    if (price < minPrice || price > maxPrice) {
      setHoverPrice(null);
      setHoverPayoff(null);
      if (onHover) onHover(0, 0);
      return;
    }

    // Find closest curve point
    const closest = curve.reduce((prev, curr) =>
      Math.abs(curr.price - price) < Math.abs(prev.price - price) ? curr : prev
    );

    setHoverPrice(closest.price);
    setHoverPayoff(closest.payoff);
    if (onHover) onHover(closest.price, closest.payoff);
  };

  const handleMouseLeave = () => {
    setHoverPrice(null);
    setHoverPayoff(null);
    if (onHover) onHover(0, 0);
  };

  const hoverX = hoverPrice !== null ? xScale(hoverPrice) : 0;
  const hoverY = hoverPayoff !== null ? yScale(hoverPayoff) : 0;

  return (
    <svg
      ref={svgRef}
      width="100%"
      height="100%"
      viewBox={`0 0 ${width} ${height}`}
      style={{ maxWidth: "100%", height: "auto" }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {/* Profit area */}
      <path d={profitArea} fill="rgba(74, 222, 128, 0.12)" />

      {/* Loss area */}
      <path d={lossArea} fill="rgba(248, 113, 113, 0.12)" />

      {/* Zero line */}
      <line
        x1={padding.left}
        y1={zeroY}
        x2={width - padding.right}
        y2={zeroY}
        stroke="var(--muted)"
        strokeWidth="1"
        strokeDasharray="4 4"
      />
      <text x={padding.left - 8} y={zeroY - 4} fill="var(--muted)" fontSize="11" textAnchor="end">
        $0
      </text>

      {/* Spot price line */}
      <line
        x1={xScale(spotPrice)}
        y1={padding.top}
        x2={xScale(spotPrice)}
        y2={height - padding.bottom}
        stroke="var(--gold)"
        strokeWidth="1.5"
        strokeDasharray="6 3"
        opacity="0.5"
      />
      <text
        x={xScale(spotPrice)}
        y={padding.top - 8}
        fill="var(--gold)"
        fontSize="10"
        textAnchor="middle"
        fontWeight="600"
      >
        Spot ${spotPrice}
      </text>

      {/* Breakeven lines */}
      {breakevens.map((be, i) => (
        <g key={i}>
          <line
            x1={xScale(be)}
            y1={padding.top}
            x2={xScale(be)}
            y2={height - padding.bottom}
            stroke="var(--orange)"
            strokeWidth="1"
            strokeDasharray="3 3"
            opacity="0.6"
          />
          <text
            x={xScale(be)}
            y={height - padding.bottom + 16}
            fill="var(--orange)"
            fontSize="9"
            textAnchor="middle"
          >
            BE ${be}
          </text>
        </g>
      ))}

      {/* Payoff curve */}
      <path d={pathD} fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinejoin="round" />

      {/* Hover crosshair + tooltip */}
      {hoverPrice !== null && hoverPayoff !== null && (
        <g style={{ pointerEvents: "none" }}>
          {/* Vertical crosshair line */}
          <line
            x1={hoverX}
            y1={padding.top}
            x2={hoverX}
            y2={height - padding.bottom}
            stroke="var(--text)"
            strokeWidth="0.5"
            opacity="0.4"
          />
          {/* Horizontal crosshair line */}
          <line
            x1={padding.left}
            y1={hoverY}
            x2={width - padding.right}
            y2={hoverY}
            stroke="var(--text)"
            strokeWidth="0.5"
            opacity="0.3"
          />
          {/* Hover dot on curve */}
          <circle
            cx={hoverX}
            cy={hoverY}
            r="6"
            fill={hoverPayoff >= 0 ? "var(--green)" : "var(--red)"}
            stroke="var(--bg)"
            strokeWidth="2"
            style={{ filter: `drop-shadow(0 0 6px ${hoverPayoff >= 0 ? "rgba(74,222,128,0.5)" : "rgba(248,113,113,0.5)"})` }}
          />
          {/* Tooltip box */}
          <g
            transform={`translate(${Math.min(hoverX + 12, width - 130)}, ${Math.max(hoverY - 30, padding.top)})`}
          >
            <rect
              x="0"
              y="0"
              width="120"
              height="44"
              rx="6"
              fill="var(--bg)"
              stroke="var(--border)"
              strokeWidth="1"
              opacity="0.95"
            />
            <text x="8" y="17" fill="var(--muted)" fontSize="10">
              Price: <tspan fill="var(--text)" fontWeight="600">${hoverPrice.toFixed(2)}</tspan>
            </text>
            <text x="8" y="34" fill="var(--muted)" fontSize="10">
              P/L:{" "}
              <tspan
                fill={hoverPayoff >= 0 ? "var(--green)" : "var(--red)"}
                fontWeight="700"
              >
                {hoverPayoff >= 0 ? "+" : ""}${hoverPayoff.toFixed(2)}
              </tspan>
            </text>
          </g>
        </g>
      )}

      {/* Y-axis */}
      <line
        x1={padding.left}
        y1={padding.top}
        x2={padding.left}
        y2={height - padding.bottom}
        stroke="var(--border)"
        strokeWidth="1"
      />
      {yLabels.map((l, i) => (
        <g key={i}>
          <line x1={padding.left - 5} y1={l.y} x2={padding.left} y2={l.y} stroke="var(--border)" />
          <text x={padding.left - 8} y={l.y + 4} fill="var(--muted)" fontSize="10" textAnchor="end">
            ${l.value}
          </text>
        </g>
      ))}
      <text
        x={20}
        y={height / 2}
        fill="var(--text)"
        fontSize="12"
        textAnchor="middle"
        transform={`rotate(-90, 20, ${height / 2})`}
      >
        Profit / Loss
      </text>

      {/* X-axis */}
      <line
        x1={padding.left}
        y1={height - padding.bottom}
        x2={width - padding.right}
        y2={height - padding.bottom}
        stroke="var(--border)"
        strokeWidth="1"
      />
      {xLabels.map((l, i) => (
        <g key={i}>
          <line x1={l.x} y1={height - padding.bottom} x2={l.x} y2={height - padding.bottom + 4} stroke="var(--border)" />
          <text x={l.x} y={height - padding.bottom + 32} fill="var(--muted)" fontSize="10" textAnchor="middle">
            ${l.value}
          </text>
        </g>
      ))}
      <text x={width / 2} y={height - 4} fill="var(--text)" fontSize="12" textAnchor="middle">
        Stock Price at Expiration → move cursor to explore
      </text>
    </svg>
  );
}
