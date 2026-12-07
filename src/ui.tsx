import { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { useResponsive } from "./layout";
import { colors, fonts, shadow } from "./theme";

export function Screen({ children, edges = ["top", "left", "right"] }: { children: ReactNode; edges?: Edge[] }) {
  const { tablet, maxContent } = useResponsive();
  return (
    <SafeAreaView style={styles.screen} edges={edges}>
      <View style={[styles.frame, tablet && { maxWidth: maxContent }]}>{children}</View>
    </SafeAreaView>
  );
}

export function Title({ kicker, title, subtitle }: { kicker?: string; title: string; subtitle?: string }) {
  const { type, space } = useResponsive();
  return (
    <View style={{ gap: space.sm, marginBottom: space.lg }}>
      {kicker ? <Text style={[styles.kicker, { fontSize: type.aux }]}>{kicker}</Text> : null}
      <Text style={[styles.title, { fontSize: type.title }]}>{title}</Text>
      {subtitle ? <Text style={[styles.subtitle, { fontSize: type.body, lineHeight: type.body + 6 }]}>{subtitle}</Text> : null}
    </View>
  );
}

export function Button({
  label,
  onPress,
  disabled,
  tone = "primary",
  loading,
  prominent,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: "primary" | "secondary" | "danger";
  loading?: boolean;
  prominent?: boolean;
}) {
  const { tablet, type } = useResponsive();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { minHeight: prominent ? 60 : 48, alignSelf: tablet ? "flex-end" : "stretch", minWidth: tablet ? 240 : undefined },
        tone === "secondary" && styles.buttonSecondary,
        tone === "danger" && styles.buttonDanger,
        (disabled || loading) && styles.buttonDisabled,
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={tone === "secondary" ? colors.green : colors.white} />
      ) : (
        <Text style={[styles.buttonLabel, { fontSize: type.button }, tone === "secondary" && styles.buttonLabelSecondary]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, prominent, style, ...props }: { label: string; prominent?: boolean } & TextInputProps) {
  const { type, space } = useResponsive();
  return (
    <View style={{ gap: space.sm }}>
      <Text style={[styles.fieldLabel, { fontSize: type.aux }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={[styles.input, { fontSize: prominent ? type.section : type.body }, style]}
        {...props}
      />
    </View>
  );
}

export function FormError({ message }: { message: string }) {
  const { type } = useResponsive();
  if (!message) {
    return null;
  }
  return (
    <Text accessibilityRole="alert" style={[styles.error, { fontSize: type.aux }]}>
      Atenção. {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  frame: { flex: 1, width: "100%", alignSelf: "center" },
  kicker: { color: colors.green, fontFamily: fonts.bold, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" },
  title: { color: colors.greenDark, fontFamily: fonts.bold, fontWeight: "700", letterSpacing: -0.6 },
  subtitle: { color: colors.muted, fontFamily: fonts.regular },
  button: {
    borderRadius: 16,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  buttonSecondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, ...shadow },
  buttonDanger: { backgroundColor: colors.danger },
  buttonDisabled: { opacity: 0.55 },
  pressed: { opacity: 0.86 },
  buttonLabel: { color: colors.white, fontFamily: fonts.bold, fontWeight: "700" },
  buttonLabelSecondary: { color: colors.ink },
  fieldLabel: { color: colors.muted, fontFamily: fonts.semibold, fontWeight: "600" },
  input: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    color: colors.ink,
    fontFamily: fonts.regular,
  },
  error: { color: colors.danger, fontFamily: fonts.semibold, fontWeight: "600" },
});
