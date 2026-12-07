import {
  Manrope_400Regular,
  Manrope_600SemiBold,
  Manrope_700Bold,
  useFonts,
} from "@expo-google-fonts/manrope";
import { Stack } from "expo-router";
import * as Network from "expo-network";
import { useEffect } from "react";
import { ActivityIndicator, AppState, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AuthProvider, useAuth } from "../src/auth";
import { flushPending } from "../src/offline";
import { colors } from "../src/theme";

function SyncWhenOnline() {
  const { token } = useAuth();

  useEffect(() => {
    if (!token) {
      return;
    }
    const send = () => {
      void flushPending();
    };
    send();
    const network = Network.addNetworkStateListener((state) => {
      if (state.isConnected) {
        send();
      }
    });
    const app = AppState.addEventListener("change", (status) => {
      if (status === "active") {
        send();
      }
    });
    return () => {
      network.remove();
      app.remove();
    };
  }, [token]);

  return null;
}

export default function RootLayout() {
  const [fontsReady] = useFonts({
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  if (!fontsReady) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.green} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <SyncWhenOnline />
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }} />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
