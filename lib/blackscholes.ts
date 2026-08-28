// Black-Scholes options pricing (simplified for educational use)
// For education only. Not financial advice.

// Standard normal CDF (Abramowitz & Stegun approximation)
function normCDF(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t;
  return 0.5 * (1 + sign * y);
}

// Standard normal PDF
function normPDF(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

// Black-Scholes call price
export function bsCall(S: number, K: number, T: number, r: number, sigma: number): number {
  if (T <= 0) return Math.max(0, S - K);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  return S * normCDF(d1) - K * Math.exp(-r * T) * normCDF(d2);
}

// Black-Scholes put price
export function bsPut(S: number, K: number, T: number, r: number, sigma: number): number {
  if (T <= 0) return Math.max(0, K - S);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  return K * Math.exp(-r * T) * normCDF(-d2) - S * normCDF(-d1);
}

// Calculate theoretical value of a leg at a given price and time
export function legTheoreticalValue(
  type: "call" | "put",
  position: "long" | "short",
  strike: number,
  S: number,
  T: number,
  r: number,
  sigma: number
): number {
  const price = type === "call" ? bsCall(S, strike, T, r, sigma) : bsPut(S, strike, T, r, sigma);
  return position === "long" ? price : -price;
}

// Calculate total theoretical P/L for a position at a given price
export function theoreticalPayoff(
  legs: import("@/lib/payoff").Leg[],
  spot: number,
  T: number,
  r: number = 0.05,
  sigma: number = 0.25
): number {
  // Total theoretical value = sum of leg values - total premium paid/received
  // Premium is already embedded in the leg's premium field
  const totalValue = legs.reduce((sum, leg) => {
    return sum + legTheoreticalValue(
      leg.type, leg.position, leg.strike, spot, T, r, sigma
    ) * leg.quantity;
  }, 0);

  // Subtract net premium (what was paid/collected at entry)
  const netPremium = legs.reduce((sum, leg) => {
    return sum + (leg.position === "long" ? -leg.premium : leg.premium) * leg.quantity;
  }, 0);

  // Theoretical P/L = current theoretical value of position - initial cost
  // But the theoretical value already includes the premium, so we need:
  // P/L = (theoretical value of options at current spot) - (price paid for options)
  // For long: P/L = theoreticalPrice(strike) - premium
  // For short: P/L = premium - theoreticalPrice(strike)

  const totalPL = legs.reduce((sum, leg) => {
    const tv = legTheoreticalValue(leg.type, leg.position, leg.strike, spot, T, r, sigma) * leg.quantity;
    // For long: we paid 'premium', now it's worth 'tv', so P/L = tv - premium
    // For short: we collected 'premium', now we owe 'tv', so P/L = premium - tv (but tv is negative for short)
    // Actually legTheoreticalValue returns the signed value already
    // Long: returns +price, short: returns -price
    // So for long: P/L = tv - premium (tv is positive, premium was paid)
    // For short: P/L = premium + tv (tv is negative because short, premium was collected)
    // = premium - |tv|
    return sum + (leg.position === "long"
      ? (tv - leg.premium * leg.quantity)
      : (leg.premium * leg.quantity + tv));
  }, 0);

  return totalPL;
}
