import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function fmt(n: number | undefined | null, decimals = 2): string {
  if (n == null) return "—"
  return n.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

export function fmtCurrency(n: number | undefined | null): string {
  if (n == null) return "—"
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

export function statusColor(s: string): string {
  const map: Record<string, string> = {
    active: "bg-green-100 text-green-800",
    on_hold: "bg-yellow-100 text-yellow-800",
    closed: "bg-gray-100 text-gray-600",
    open: "bg-red-100 text-red-800",
    monitoring: "bg-yellow-100 text-yellow-800",
    draft: "bg-blue-100 text-blue-800",
    approved: "bg-green-100 text-green-800",
    rejected: "bg-red-100 text-red-800",
    high: "bg-red-100 text-red-800",
    critical: "bg-red-200 text-red-900",
    medium: "bg-yellow-100 text-yellow-800",
    low: "bg-green-100 text-green-800",
    pass: "bg-green-100 text-green-800",
    fail: "bg-red-100 text-red-800",
    pending: "bg-gray-100 text-gray-600",
  }
  return map[s] ?? "bg-gray-100 text-gray-600"
}

export function cpiColor(cpi: number | undefined | null): string {
  if (cpi == null) return "text-gray-400"
  if (cpi >= 1.0) return "text-green-600"
  if (cpi >= 0.9) return "text-yellow-600"
  return "text-red-600"
}
