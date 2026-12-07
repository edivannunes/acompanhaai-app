import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GitCompare, History, ListChecks, Package, ShoppingCart } from "../../../src/icons";
import { useResponsive } from "../../../src/layout";
import { colors, fonts } from "../../../src/theme";

export default function TabsLayout() {
  const { tablet, type } = useResponsive();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: tablet ? "left" : "bottom",
        tabBarVariant: tablet ? "material" : "uikit",
        tabBarLabelPosition: tablet ? "beside-icon" : "below-icon",
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: tablet
          ? { backgroundColor: colors.card, borderRightColor: colors.line, width: 220 }
          : {
              backgroundColor: colors.card,
              borderTopColor: colors.line,
              minHeight: 56 + insets.bottom,
              paddingTop: 6,
              paddingBottom: Math.max(insets.bottom, 8),
            },
        tabBarLabelStyle: { fontSize: type.aux, fontFamily: fonts.bold, fontWeight: "700" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Compra", tabBarIcon: ({ color, size }) => <ShoppingCart color={String(color)} size={size} /> }} />
      <Tabs.Screen
        name="history"
        listeners={({ navigation }) => ({
          tabPress: (event) => {
            const state = navigation.getState();
            const history = state.routes.find((route: { name: string }) => route.name === "history");
            const nestedIndex = history?.state && "index" in history.state ? history.state.index : 0;
            if (typeof nestedIndex === "number" && nestedIndex > 0) {
              event.preventDefault();
              navigation.navigate("history", { screen: "index" });
            }
          },
        })}
        options={{
          title: "Histórico",
          popToTopOnBlur: true,
          tabBarIcon: ({ color, size }) => <History color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen name="lists" options={{ title: "Listas", tabBarIcon: ({ color, size }) => <ListChecks color={String(color)} size={size} /> }} />
      <Tabs.Screen name="products" options={{ title: "Produtos", tabBarIcon: ({ color, size }) => <Package color={String(color)} size={size} /> }} />
      <Tabs.Screen name="compare" options={{ title: "Comparar", tabBarIcon: ({ color, size }) => <GitCompare color={String(color)} size={size} /> }} />
    </Tabs>
  );
}
