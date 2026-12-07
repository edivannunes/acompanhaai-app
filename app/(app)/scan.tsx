import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft, Zap } from "../../src/icons";
import { useResponsive } from "../../src/layout";
import { blockedScan, rememberScan } from "../../src/scan-guard";
import { colors, fonts } from "../../src/theme";
import { Button, Screen } from "../../src/ui";

export default function ScanScreen() {
  const { purchaseId } = useLocalSearchParams<{ purchaseId: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [locked, setLocked] = useState(false);
  const [manual, setManual] = useState("");
  const [torch, setTorch] = useState(false);
  const [held, setHeld] = useState(false);
  const [screenOn, setScreenOn] = useState(true);
  const [appActive, setAppActive] = useState(AppState.currentState === "active");
  const [invalid, setInvalid] = useState(false);
  const handled = useRef(false);
  const blocked = useRef(purchaseId ? blockedScan(purchaseId) : null);
  const released = useRef(blocked.current == null);
  const seenBlocked = useRef(false);
  const lastSeenBlocked = useRef(0);
  const cameraReadyAt = useRef<number | null>(null);
  const warned = useRef(false);
  const layout = useResponsive();
  const insets = useSafeAreaInsets();

  useFocusEffect(
    useCallback(() => {
      setScreenOn(true);
      return () => setScreenOn(false);
    }, []),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setAppActive(state === "active"));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (released.current || !blocked.current) {
        return;
      }
      const now = Date.now();
      const leftFrame = seenBlocked.current && now - lastSeenBlocked.current >= 1000;
      const absentSinceReady = !seenBlocked.current && cameraReadyAt.current != null && now - cameraReadyAt.current >= 1200;
      if (leftFrame || absentSinceReady) {
        released.current = true;
        setHeld(false);
      }
    }, 200);
    return () => clearInterval(timer);
  }, []);

  function open(barcode: string, fromScanner = false) {
    const code = barcode.trim();
    if (!purchaseId || handled.current) {
      return;
    }
    if (!/^[0-9A-Za-z]{8,32}$/.test(code)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (fromScanner && blocked.current && code === blocked.current && !released.current) {
      seenBlocked.current = true;
      lastSeenBlocked.current = Date.now();
      setHeld(true);
      if (!warned.current) {
        warned.current = true;
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
      return;
    }
    handled.current = true;
    setLocked(true);
    if (fromScanner) {
      rememberScan(purchaseId, code);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    router.replace({ pathname: "/confirm", params: { purchaseId, barcode: code } });
  }

  if (!permission) {
    return <View style={styles.fill} />;
  }

  if (!permission.granted) {
    return (
      <Screen edges={["top", "left", "right", "bottom"]}>
        <View style={[styles.permission, { paddingHorizontal: layout.gutter, gap: layout.space.md }]}>
          <Text style={[styles.title, { fontSize: layout.type.title }]}>A câmera lê o código da gôndola.</Text>
          <Text style={[styles.copy, { fontSize: layout.type.body }]}>A câmera abre só nesta tela, para ler o código do produto. Nenhuma foto é guardada. Sem a câmera, ainda dá para digitar o número abaixo das barras.</Text>
          <Button label="Permitir câmera" onPress={requestPermission} />
          <TextInput
            accessibilityLabel="Código de barras"
            value={manual}
            onChangeText={setManual}
            keyboardType="number-pad"
            placeholder="Digitar código"
            placeholderTextColor={colors.muted}
            style={[styles.input, { fontSize: layout.type.body }]}
          />
          <Button label="Buscar código" tone="secondary" onPress={() => open(manual)} />
          <Button label="Voltar" tone="secondary" onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }

  const visorWidth = layout.tablet ? Math.min(520, layout.width * 0.62) : layout.width;

  return (
    <View style={styles.fill}>
      <View style={[styles.stage, { width: visorWidth }]}>
        {screenOn && appActive && !locked ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128", "code39"] }}
            onCameraReady={() => {
              cameraReadyAt.current = Date.now();
            }}
            onBarcodeScanned={({ data }) => open(data, true)}
          />
        ) : null}
        <View style={styles.frameWrap} pointerEvents="none">
          <View style={[styles.frame, held && styles.frameHeld, { width: Math.min(280, visorWidth - layout.gutter * 2) }]} />
          <Text accessibilityLiveRegion="polite" style={[styles.frameText, held && styles.frameTextHeld, { fontSize: layout.type.body }]}>
            {invalid ? "Esse código não parece válido." : held ? "Este código acabou de ser lido. Afaste a câmera para ler de novo." : "Aponte para o código de barras"}
          </Text>
        </View>
        <View style={[styles.topBar, { top: insets.top + layout.space.sm, left: layout.space.lg, right: layout.space.lg }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => router.back()} style={styles.iconButton}>
            <ChevronLeft color={colors.white} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={torch ? "Desligar lanterna" : "Ligar lanterna"}
            onPress={() => setTorch((current) => !current)}
            style={[styles.iconButton, torch && styles.iconButtonOn]}
          >
            <Zap color={torch ? colors.greenDark : colors.white} />
          </Pressable>
        </View>
        <View style={[styles.bottom, { paddingHorizontal: layout.gutter, paddingBottom: insets.bottom + layout.space.lg, gap: layout.space.md }]}>
          <TextInput
            accessibilityLabel="Código de barras"
            value={manual}
            onChangeText={setManual}
            keyboardType="number-pad"
            placeholder="Ou digite o código"
            placeholderTextColor="#D9D3C7"
            style={[styles.overlayInput, { fontSize: layout.type.body }]}
          />
          <Button label="Usar código digitado" onPress={() => open(manual)} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: "#111", alignItems: "center" },
  stage: { flex: 1, overflow: "hidden" },
  permission: { flex: 1, justifyContent: "center" },
  title: { color: colors.greenDark, fontFamily: fonts.bold, fontWeight: "700" },
  copy: { color: colors.muted, fontFamily: fonts.regular, lineHeight: 22 },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 14, color: colors.ink, fontFamily: fonts.regular },
  frameWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  frame: { height: 150, borderWidth: 3, borderColor: colors.green, borderRadius: 16 },
  frameHeld: { borderColor: colors.warning },
  frameText: { color: colors.white, fontFamily: fonts.bold, fontWeight: "700", textAlign: "center", paddingHorizontal: 24 },
  frameTextHeld: { color: colors.warning },
  topBar: { position: "absolute", flexDirection: "row", justifyContent: "space-between" },
  iconButton: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(12, 18, 16, 0.55)" },
  iconButtonOn: { backgroundColor: colors.mint },
  bottom: { paddingTop: 16, backgroundColor: "rgba(12, 18, 16, 0.72)" },
  overlayInput: { minHeight: 52, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.12)", paddingHorizontal: 14, color: colors.white, fontFamily: fonts.regular },
});
