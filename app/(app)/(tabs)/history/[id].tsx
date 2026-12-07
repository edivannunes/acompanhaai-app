import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { useResponsive } from "../../../../src/layout";
import { PurchaseDetail } from "../../../../src/purchase-detail";
import { Button, Screen } from "../../../../src/ui";

export default function SavedPurchaseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const layout = useResponsive();
  return (
    <Screen edges={["left", "right"]}>
      <View style={{ flex: 1 }}>
        <PurchaseDetail id={id ?? ""} />
      </View>
      <View style={{ paddingHorizontal: layout.gutter, paddingBottom: layout.space.lg }}>
        <Button label="Voltar ao início" onPress={() => router.navigate("/(app)/(tabs)")} />
      </View>
    </Screen>
  );
}
