import { Stack } from "expo-router";
import { colors, fonts } from "../../../../src/theme";

export default function HistoryLayout() {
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
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="[id]" options={{ title: "Compra salva", headerBackTitle: "Histórico" }} />
    </Stack>
  );
}
