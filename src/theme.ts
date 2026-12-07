import { Platform, type TextStyle, type ViewStyle } from "react-native";

export const colors = {
  bg: "#F8FAF9",
  card: "#FFFFFF",
  ink: "#1F2937",
  muted: "#6B7280",
  line: "#E5E7EB",
  green: "#16A36A",
  greenDark: "#123C35",
  mint: "#E8F5EE",
  blue: "#2563EB",
  warning: "#F59E0B",
  clay: "#F59E0B",
  danger: "#DC2626",
  white: "#FFFFFF",
};

export const fonts = {
  regular: "Manrope_400Regular",
  semibold: "Manrope_600SemiBold",
  bold: "Manrope_700Bold",
};

export const type = {
  regular: { fontFamily: fonts.regular } satisfies TextStyle,
  semibold: { fontFamily: fonts.semibold } satisfies TextStyle,
  bold: { fontFamily: fonts.bold } satisfies TextStyle,
};

export const shadow: ViewStyle = Platform.select({
  ios: {
    shadowColor: "#123C35",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  default: { elevation: 2 },
}) as ViewStyle;

export const radius = {
  card: 16,
  control: 14,
  chip: 12,
};
