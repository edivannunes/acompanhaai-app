import { useWindowDimensions } from "react-native";

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export type SizeClass = "compact" | "regular" | "expanded" | "tablet" | "wide";

export function sizeClass(width: number): SizeClass {
  if (width <= 360) {
    return "compact";
  }
  if (width <= 430) {
    return "regular";
  }
  if (width <= 599) {
    return "expanded";
  }
  if (width <= 839) {
    return "tablet";
  }
  return "wide";
}

export function useResponsive() {
  const { width, height, fontScale } = useWindowDimensions();
  const size = sizeClass(width);
  const tablet = width >= 600;
  const gutter = width <= 360 ? space.lg : width <= 430 ? 20 : width < 600 ? space.xl : space.xl;
  const maxContent = width >= 840 ? 960 : 720;
  const type = {
    title: tablet ? (width >= 840 ? 32 : 28) : size === "compact" ? 24 : size === "expanded" ? 28 : 26,
    section: tablet ? 22 : size === "compact" ? 18 : 20,
    body: tablet ? 16 : size === "compact" ? 14 : 16,
    aux: tablet ? 14 : size === "compact" ? 12 : 13,
    total: tablet ? (width >= 840 ? 36 : 34) : size === "compact" ? 28 : size === "expanded" ? 32 : 30,
    button: tablet || size !== "compact" ? 16 : 14,
  };
  return { width, height, fontScale, size, tablet, gutter, maxContent, type, space, columns: tablet ? 2 : 1 };
}
