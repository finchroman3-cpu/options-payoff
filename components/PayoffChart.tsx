"use client";

import { useMemo, useState, useRef } from "react";
import { PayoffPoint } from "@/lib/payoff";
import { theoreticalPayoff } from "@/lib/blackscholes";
import { Leg } from "@/lib/payoff";

interface PayoffChartProps {
  curve: PayoffPoint[]; // expiration payoff
  spotPrice: number;
  breakevens: number[];
  legs: Leg[];
  daysToExpiry: number;
  impliedVol: number;
  width?: number;
  height?: number;
  onHover?: (price: number, expPayoff: number, theoPayoff: number) => void;
}

export default function PayoffChart({
  curve,
  spotPrice,
  breakevens,
  legs,
  daysToExpiry,
  impliedVol,
  width = 800,
  height = 420,
  onHover,
}: PayoffChartProps) {
  const [hoverData, setHoverData] = useState<{ price: number; exp: number; theo: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const padding = { top: 40, right: 30, bottom: 50, left: 60 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;

  // Generate theoretical curve
  const theoCurve = useMemo(() => {
    const T = daysToExpiry / 365;
    const r = 0.05;
    const sigma = impliedVol;
    const step = (curve[1]?.price - curve[0]?.price) || 1;
    return curve.map((p) => ({
      price: p.price,
      payoff: theoreticalPayoff(legs, p.price, T, r, sigma),
    }));
  }, [curve, legs, daysToExpiry, impliedVol]);

  const { xScale, yScale, minPayoff, maxPayoff, minPrice, maxPrice, zeroY } = useMemo(() => {
    const prices = curve.map((p) => p.price);
    const allPayoffs = [...curve.map((p) => p.payoff), ...theoCurve.map((p) => p.payoff)];
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const minPayoff = Math.min(...allPayoffs, 0);
    const maxPayoff = Math.max(...allPayoffs, 0);
    const range = maxPayoff - minPayoff || 1;

    const xScale = (price: number) =>
      padding.left + ((price - minPrice) / (maxPrice - minPrice || 1)) * innerW;
    const yScale = (payoff: number) =>
      padding.top + ((maxPayoff - payoff) / range) * innerH;
    const zeroY = yScale(0);

    return { xScale, yScale, minPayoff, maxPayoff, minPrice, maxPrice, zeroY };
  }, [curve, theoCurve, padding.left, padding.right, padding.top, padding.bottom, innerW, innerH]);

  const buildPath = (data: { price: number; payoff: number }[]) => {
    if (data.length === 0) return "";
    return data
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xScale(p.price).toFixed(1)} ${yScale(p.payoff).toFixed(1)}`)
      .join(" ");
  };

  const pathD = useMemo(() => buildPath(curve), [curve, xScale, yScale]);
  const theoPathD = useMemo(() => buildPath(theoCurve), [theoCurve, xScale, yScale]);

  const profitArea = useMemo(() => {
    if (curve.length === 0) return "";
    let d = "";
    let started = false;
    for (const p of curve) {
      if (p.payoff >= 0) {
        if (!started) { d += `M ${xScale(p.price).toFixed(1)} ${zeroY.toFixed(1)}`; started = true; }
        d += ` L ${xScale(p.price).toFixed(1)} ${yScale(p.payoff).toFixed(1)}`;
      } else if (started) {
        d += ` L ${xScale(p.price).toFixed(1)} ${zeroY.toFixed(1)}`;
        started = false;
      }
    }
    if (started) d += ` L ${xScale(curve[curve.length - 1].price).toFixed(1)} ${zeroY.toFixed(1)}`;
    d += " Z";
    return d;
  }, [curve, xScale, yScale, zeroY]);

  const lossArea = useMemo(() => {
    if (curve.length === 0) return "";
    let d = "";
    let started = false;
    for (const p of curve) {
      if (p.payoff < 0) {
        if (!started) { d += `M ${xScale(p.price).toFixed(1)} ${zeroY.toFixed(1)}`; started = true; }
        d += ` L ${xScale(p.price).toFixed(1)} ${yScale(p.payoff).toFixed(1)}`;
      } else if (started) {
        d += ` L ${xScale(p.price).toFixed(1)} ${zeroY.toFixed(1)}`;
        started = false;
      }
    }
    if (started) d += ` L ${xScale(curve[curve.length - 1].price).toFixed(1)} ${zeroY.toFixed(1)}`;
    d += " Z";
    return d;
  }, [curve, xScale, yScale, zeroY]);

  const yLabels = useMemo(() => {
    const labels: { value: number; y: number }[] = [];
    for (let i = 0; i <= 5; i++) {
      const value = minPayoff + ((maxPayoff - minPayoff) * i) / 5;
      labels.push({ value: Math.round(value), y: yScale(value) });
    }
    return labels;
  }, [minPayoff, maxPayoff, yScale]);

  const xLabels = useMemo(() => {
    const labels: { value: number; x: number }[] = [];
    for (let i = 0; i <= 10; i++) {
      const value = minPrice + ((maxPrice - minPrice) * i) / 10;
      labels.push({ value: Math.round(value), x: xScale(value) });
    }
    return labels;
  }, [minPrice, maxPrice, xScale]);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const svg = svgRef.current;
    const rect = svg.getBoundingClientRect();
    const scaleX = width / rect.width;
    const x = (e.clientX - rect.left) * scaleX;
    const price = minPrice + ((x - padding.left) / innerW) * (maxPrice - minPrice);
    if (price < minPrice || price > maxPrice) {
      setHoverData(null);
      if (onHover) onHover(0, 0, 0);
      return;
    }
    const closest = curve.reduce((prev, curr) =>
      Math.abs(curr.price - price) < Math.abs(prev.price - price) ? curr : prev
    );
    const theoPoint = theoCurve.reduce((prev, curr) =>
      Math.abs(curr.price - price) < Math.abs(prev.price - price) ? curr : prev
    );
    setHoverData({ price: closest.price, exp: closest.payoff, theo: theoPoint.payoff });
    if (onHover) onHover(closest.price, closest.payoff, theoPoint.payoff);
  };

  const handleMouseLeave = () => {
    setHoverData(null);
    if (onHover) onHover(0, 0, 0);
  };

  const hoverX = hoverData ? xScale(hoverData.price) : 0;
  const hoverY = hoverData ? yScale(hoverData.exp) : 0;
  const hoverTheoY = hoverData ? yScale(hoverData.theo) : 0;

  // Current spot theoretical P/L for overlay box
  const T = daysToExpiry / 365;
  const spotTheoPL = useMemo(() => theoreticalPayoff(legs, spotPrice, T, 0.05, impliedVol), [legs, spotPrice, T, impliedVol]);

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
      {/* Profit/Loss areas (based on expiration) */}
      <path d={profitArea} fill="rgba(74, 222, 128, 0.10)" />
      <path d={lossArea} fill="rgba(248, 113, 113, 0.10)" />

      {/* Zero line */}
      <line x1={padding.left} y1={zeroY} x2={width - padding.right} y2={zeroY}
        stroke="var(--muted)" strokeWidth="1" strokeDasharray="4 4" />
      <text x={padding.left - 8} y={zeroY - 4} fill="var(--muted)" fontSize="11" textAnchor="end">$0</text>

      {/* Spot price line */}
      <line x1={xScale(spotPrice)} y1={padding.top} x2={xScale(spotPrice)} y2={height - padding.bottom}
        stroke="var(--gold)" strokeWidth="1.5" strokeDasharray="6 3" opacity="0.5" />

      {/* Breakeven lines */}
      {breakevens.map((be, i) => (
        <g key={i}>
          <line x1={xScale(be)} y1={padding.top} x2={xScale(be)} y2={height - padding.bottom}
            stroke="var(--orange)" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
          <text x={xScale(be)} y={height - padding.bottom + 16} fill="var(--orange)" fontSize="9" textAnchor="middle">
            BE ${be}
          </text>
        </g>
      ))}

      {/* Theoretical curve (curved, smooth) */}
      <path d={theoPathD} fill="none" stroke="var(--orange)" strokeWidth="1.5" strokeDasharray="5 3" opacity="0.7" />

      {/* Expiration payoff curve (solid) */}
      <path d={pathD} fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinejoin="round" />

      {/* Legend */}
      <g transform={`translate(${width - padding.right - 180}, ${padding.top + 5})`}>
        <line x1="0" y1="0" x2="20" y2="0" stroke="var(--gold)" strokeWidth="2.5" />
        <text x="26" y="4" fill="var(--text)" fontSize="11">Expiration P/L</text>
        <line x1="0" y1="18" x2="20" y2="18" stroke="var(--orange)" strokeWidth="1.5" strokeDasharray="5 3" />
        <text x="26" y="22" fill="var(--text)" fontSize="11">Theoretical P/L</text>
      </g>

      {/* Hover crosshair + tooltip */}
      {hoverData && (
        <g style={{ pointerEvents: "none" }}>
          <line x1={hoverX} y1={padding.top} x2={hoverX} y2={height - padding.bottom}
            stroke="var(--text)" strokeWidth="0.5" opacity="0.3" />
          <line x1={padding.left} y1={hoverY} x2={width - padding.right} y2={hoverY}
            stroke="var(--text)" strokeWidth="0.5" opacity="0.2" />

          {/* Dot on expiration curve */}
          <circle cx={hoverX} cy={hoverY} r="5" fill={hoverData.exp >= 0 ? "var(--green)" : "var(--red)"}
            stroke="var(--bg)" strokeWidth="2" />
          {/* Dot on theoretical curve */}
          <circle cx={hoverX} cy={hoverTheoY} r="4" fill="var(--orange)" opacity="0.7"
            stroke="var(--bg)" strokeWidth="1.5" />

          {/* Data overlay box (top right) */}
          <g transform={`translate(${Math.min(hoverX + 10, width - 170)}, ${Math.max(padding.top, hoverY - 60)})`}>
            <rect x="0" y="0" width="160" height="72" rx="6"
              fill="var(--bg)" stroke="var(--border)" strokeWidth="1" opacity="0.95" />
            <text x="10" y="18" fill="var(--muted)" fontSize="11">Price: <tspan fill="var(--text)" fontWeight="700">${hoverData.price.toFixed(2)}</tspan></text>
            <text x="10" y="38" fill="var(--muted)" fontSize="11">Exp P/L: <tspan fill={hoverData.exp >= 0 ? "var(--green)" : "var(--red)"} fontWeight="700">{hoverData.exp >= 0 ? "+" : ""}${hoverData.exp.toFixed(2)}</tspan></text>
            <text x="10" y="56" fill="var(--muted)" fontSize="11">Theo P/L: <tspan fill={hoverData.theo >= 0 ? "var(--green)" : "var(--red)"} fontWeight="700">{hoverData.theo >= 0 ? "+" : ""}${hoverData.theo.toFixed(2)}</tspan></text>
          </g>
        </g>
      )}

      {/* Spot overlay box (always visible) */}
      <g transform={`translate(${padding.left + 8}, ${padding.top + 5})`}>
        <rect x="0" y="0" width="150" height="52" rx="6" fill="var(--bg)" stroke="var(--gold)" strokeWidth="1" opacity="0.8" />
        <text x="10" y="18" fill="var(--gold)" fontSize="11" fontWeight="700">Simulated Price</text>
        <text x="10" y="36" fill="var(--text)" fontSize="13" fontWeight="700">${spotPrice.toFixed(2)}</text>
        <text x="10" y="48" fill="var(--muted)" fontSize="9">Theo P/L: {spotTheoPL >= 0 ? "+" : ""}${spotTheoPL.toFixed(2)}</text>
      </g>

      {/* Axes */}
      <line x1={padding.left} y1={padding.top} x2={padding.left} y2={height - padding.bottom} stroke="var(--border)" strokeWidth="1" />
      {yLabels.map((l, i) => (
        <g key={i}>
          <line x1={padding.left - 5} y1={l.y} x2={padding.left} y2={l.y} stroke="var(--border)" />
          <text x={padding.left - 8} y={l.y + 4} fill="var(--muted)" fontSize="10" textAnchor="end">${l.value}</text>
        </g>
      ))}
      <text x={20} y={height / 2} fill="var(--text)" fontSize="12" textAnchor="middle"
        transform={`rotate(-90, 20, ${height / 2})`}>Profit / Loss</text>

      <line x1={padding.left} y1={height - padding.bottom} x2={width - padding.right} y2={height - padding.bottom} stroke="var(--border)" strokeWidth="1" />
      {xLabels.map((l, i) => (
        <g key={i}>
          <line x1={l.x} y1={height - padding.bottom} x2={l.x} y2={height - padding.bottom + 4} stroke="var(--border)" />
          <text x={l.x} y={height - padding.bottom + 32} fill="var(--muted)" fontSize="10" textAnchor="middle">${l.value}</text>
        </g>
      ))}
      <text x={width / 2} y={height - 4} fill="var(--text)" fontSize="12" textAnchor="middle">
        Stock Price → move cursor to explore
      </text>
    </svg>
  );
}
