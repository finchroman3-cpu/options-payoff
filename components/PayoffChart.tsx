"use client";

import { useMemo } from "react";
import { PayoffPoint } from "@/lib/payoff";

interface PayoffChartProps {
  curve: PayoffPoint[];
  spotPrice: number;
  breakevens: number[];
  width?: number;
  height?: number;
}

export default function PayoffChart({
  curve,
  spotPrice,
  breakevens,
  width = 800,
  height = 400,
}: PayoffChartProps) {
  const padding = { top: 20, right: 30, bottom: 50, left: 60 };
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

  // Build SVG path for the payoff curve
  const pathD = useMemo(() => {
    if (curve.length === 0) return "";
    return curve
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xScale(p.price).toFixed(1)} ${yScale(p.payoff).toFixed(1)}`)
      .join(" ");
  }, [curve, xScale, yScale]);

  // Build filled areas for profit (green) and loss (red)
  const profitArea = useMemo(() => {
    if (curve.length === 0) return "";
    let d = "";
    let started = false;
    for (const p of curve) {
      if (p.payoff >= 0) {
        if (!started) {
          // Start from zero line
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

  // Y-axis labels
  const yLabels = useMemo(() => {
    const labels: { value: number; y: number }[] = [];
    const steps = 5;
    for (let i = 0; i <= steps; i++) {
      const value = minPayoff + ((maxPayoff - minPayoff) * i) / steps;
      labels.push({ value: Math.round(value), y: yScale(value) });
    }
    return labels;
  }, [minPayoff, maxPayoff, yScale]);

  // X-axis labels
  const xLabels = useMemo(() => {
    const labels: { value: number; x: number }[] = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const value = minPrice + ((maxPrice - minPrice) * i) / steps;
      labels.push({ value: Math.round(value), x: xScale(value) });
    }
    return labels;
  }, [minPrice, maxPrice, xScale]);

  return (
    <svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${width} ${height}`}
      style={{ maxWidth: "100%", height: "auto" }}
    >
      {/* Profit area (green) */}
      <path d={profitArea} fill="rgba(74, 222, 128, 0.12)" />

      {/* Loss area (red) */}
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
        opacity="0.6"
      />
      <text
        x={xScale(spotPrice)}
        y={padding.top - 6}
        fill="var(--gold)"
        fontSize="11"
        textAnchor="middle"
        fontWeight="600"
      >
        Spot: ${spotPrice}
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
            opacity="0.7"
          />
          <text
            x={xScale(be)}
            y={height - padding.bottom + 16}
            fill="var(--orange)"
            fontSize="10"
            textAnchor="middle"
          >
            BE: ${be}
          </text>
        </g>
      ))}

      {/* Payoff curve */}
      <path d={pathD} fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinejoin="round" />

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
          <line
            x1={padding.left - 5}
            y1={l.y}
            x2={padding.left}
            y2={l.y}
            stroke="var(--border)"
          />
          <text
            x={padding.left - 8}
            y={l.y + 4}
            fill="var(--muted)"
            fontSize="10"
            textAnchor="end"
          >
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
          <line
            x1={l.x}
            y1={height - padding.bottom}
            x2={l.x}
            y2={height - padding.bottom + 4}
            stroke="var(--border)"
          />
          <text
            x={l.x}
            y={height - padding.bottom + 32}
            fill="var(--muted)"
            fontSize="10"
            textAnchor="middle"
          >
            ${l.value}
          </text>
        </g>
      ))}
      <text
        x={width / 2}
        y={height - 4}
        fill="var(--text)"
        fontSize="12"
        textAnchor="middle"
      >
        Stock Price at Expiration
      </text>
    </svg>
  );
}
