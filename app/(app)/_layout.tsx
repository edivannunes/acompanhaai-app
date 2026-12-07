import { Stack } from "expo-router";
import { colors, fonts } from "../../src/theme";

export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.greenDark,
        headerTitleStyle: { fontFamily: fonts.semibold, color: colors.greenDark },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="scan" options={{ headerShown: false, presentation: "fullScreenModal" }} />
      <Stack.Screen name="confirm" options={{ title: "Confirmar produto", presentation: "modal" }} />
      <Stack.Screen name="product/[barcode]" options={{ title: "Onde comprei" }} />
    </Stack>
  );
}
