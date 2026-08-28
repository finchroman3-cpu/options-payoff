// Options payoff calculation engine
// For education only. Not financial advice.

export type OptionType = "call" | "put";
export type Position = "long" | "short";

export interface Leg {
  type: OptionType;
  position: Position;
  strike: number;
  premium: number;
  quantity: number;
}

export interface PayoffPoint {
  price: number;
  payoff: number;
}

export interface StrategyMetrics {
  maxProfit: number | null;
  maxLoss: number | null;
  breakevens: number[];
  name: string;
  description: string;
}

// Calculate payoff for a single leg at a given price
export function legPayoff(leg: Leg, price: number): number {
  let intrinsic: number;
  if (leg.type === "call") {
    intrinsic = Math.max(0, price - leg.strike);
  } else {
    intrinsic = Math.max(0, leg.strike - price);
  }
  
  // Long = pay premium, Short = collect premium
  const premiumCost = leg.position === "long" ? -leg.premium : leg.premium;
  
  return (intrinsic + premiumCost) * leg.quantity;
}

// Calculate total payoff for all legs at a given price
export function totalPayoff(legs: Leg[], price: number): number {
  return legs.reduce((sum, leg) => sum + legPayoff(leg, price), 0);
}

// Generate payoff curve across a price range
export function generatePayoffCurve(
  legs: Leg[],
  minPrice: number,
  maxPrice: number,
  steps: number = 200
): PayoffPoint[] {
  const points: PayoffPoint[] = [];
  const step = (maxPrice - minPrice) / steps;
  for (let i = 0; i <= steps; i++) {
    const price = minPrice + step * i;
    points.push({ price, payoff: totalPayoff(legs, price) });
  }
  return points;
}

// Calculate strategy metrics
export function getStrategyMetrics(legs: Leg[], priceRange: [number, number]): StrategyMetrics {
  const [minPrice, maxPrice] = priceRange;
  const curve = generatePayoffCurve(legs, minPrice, maxPrice, 1000);
  
  // Find breakevens (where payoff crosses zero)
  const breakevens: number[] = [];
  for (let i = 1; i < curve.length; i++) {
    const prev = curve[i - 1];
    const curr = curve[i];
    if ((prev.payoff < 0 && curr.payoff >= 0) || (prev.payoff > 0 && curr.payoff <= 0)) {
      // Interpolate
      const ratio = Math.abs(prev.payoff) / (Math.abs(prev.payoff) + Math.abs(curr.payoff));
      const be = prev.price + (curr.price - prev.price) * ratio;
      breakevens.push(Math.round(be * 100) / 100);
    }
  }

  // Max profit / loss
  // For long positions, max loss is limited to premium paid
  // For short positions, max profit is limited to premium collected
  // We'll calculate from the curve within the price range
  const allPayoffs = curve.map(p => p.payoff);
  const maxProfit = Math.max(...allPayoffs);
  const maxLoss = Math.min(...allPayoffs);

  // Check if profit/loss is potentially unlimited
  const leftPayoff = curve[0].payoff;
  const rightPayoff = curve[curve.length - 1].payoff;
  
  const profitUnlimited = rightPayoff > maxProfit * 0.95 && legs.some(l => l.type === "call" && l.position === "long");
  const lossUnlimited = rightPayoff < maxLoss * 0.95 && legs.some(l => l.type === "call" && l.position === "short");
  
  return {
    maxProfit: profitUnlimited ? null : Math.round(maxProfit * 100) / 100,
    maxLoss: lossUnlimited ? null : Math.round(maxLoss * 100) / 100,
    breakevens: [...new Set(breakevens)],
    name: getStrategyName(legs),
    description: getStrategyDescription(legs),
  };
}

function getStrategyName(legs: Leg[]): string {
  if (legs.length === 1) {
    const l = legs[0];
    return `${l.position === "long" ? "Long" : "Short"} ${l.type === "call" ? "Call" : "Put"}`;
  }
  if (legs.length === 2) {
    const calls = legs.filter(l => l.type === "call");
    const puts = legs.filter(l => l.type === "put");
    if (calls.length === 2) {
      const sorted = [...calls].sort((a, b) => a.strike - b.strike);
      return sorted[0].position === "long" && sorted[1].position === "short" ? "Bull Call Spread" : "Bear Call Spread";
    }
    if (puts.length === 2) {
      const sorted = [...puts].sort((a, b) => a.strike - b.strike);
      return sorted[0].position === "short" && sorted[1].position === "long" ? "Bear Put Spread" : "Bull Put Spread";
    }
    return "Straddle";
  }
  if (legs.length === 4) {
    const calls = legs.filter(l => l.type === "call");
    const puts = legs.filter(l => l.type === "put");
    if (calls.length === 2 && puts.length === 2) return "Iron Condor";
  }
  return "Custom Strategy";
}

function getStrategyDescription(legs: Leg[]): string {
  if (legs.length === 1) {
    const l = legs[0];
    if (l.position === "long" && l.type === "call") return "You want the stock to go up. Max loss = premium paid. Max profit = unlimited.";
    if (l.position === "long" && l.type === "put") return "You want the stock to go down. Max loss = premium paid. Max profit = strike - premium.";
    if (l.position === "short" && l.type === "call") return "You collected premium and hope the stock stays flat or goes down. Max profit = premium. Max loss = unlimited.";
    if (l.position === "short" && l.type === "put") return "You collected premium and hope the stock stays flat or goes up. Max profit = premium. Max loss = strike - premium.";
  }
  return "Multi-leg strategy. See the diagram for profit/loss zones.";
}

// Preset strategies
export const presets: Record<string, { name: string; legs: Leg[]; spot: number }> = {
  longCall: {
    name: "Long Call",
    spot: 100,
    legs: [{ type: "call", position: "long", strike: 105, premium: 3, quantity: 1 }],
  },
  longPut: {
    name: "Long Put",
    spot: 100,
    legs: [{ type: "put", position: "long", strike: 95, premium: 2.5, quantity: 1 }],
  },
  shortCall: {
    name: "Short Call",
    spot: 100,
    legs: [{ type: "call", position: "short", strike: 105, premium: 3, quantity: 1 }],
  },
  shortPut: {
    name: "Short Put",
    spot: 100,
    legs: [{ type: "put", position: "short", strike: 95, premium: 2.5, quantity: 1 }],
  },
  bullCallSpread: {
    name: "Bull Call Spread",
    spot: 100,
    legs: [
      { type: "call", position: "long", strike: 100, premium: 5, quantity: 1 },
      { type: "call", position: "short", strike: 110, premium: 2, quantity: 1 },
    ],
  },
  bearPutSpread: {
    name: "Bear Put Spread",
    spot: 100,
    legs: [
      { type: "put", position: "long", strike: 100, premium: 5, quantity: 1 },
      { type: "put", position: "short", strike: 90, premium: 2, quantity: 1 },
    ],
  },
  longStraddle: {
    name: "Long Straddle",
    spot: 100,
    legs: [
      { type: "call", position: "long", strike: 100, premium: 4, quantity: 1 },
      { type: "put", position: "long", strike: 100, premium: 3, quantity: 1 },
    ],
  },
  ironCondor: {
    name: "Iron Condor",
    spot: 100,
    legs: [
      { type: "put", position: "long", strike: 85, premium: 0.5, quantity: 1 },
      { type: "put", position: "short", strike: 90, premium: 1.5, quantity: 1 },
      { type: "call", position: "short", strike: 110, premium: 1.5, quantity: 1 },
      { type: "call", position: "long", strike: 115, premium: 0.5, quantity: 1 },
    ],
  },
  coveredCall: {
    name: "Covered Call",
    spot: 100,
    legs: [
      { type: "call", position: "short", strike: 105, premium: 3, quantity: 1 },
    ],
  },
};
