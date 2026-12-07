import { Link, router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text } from "react-native";
import { api } from "../../src/api";
import { useAuth } from "../../src/auth";
import { useResponsive } from "../../src/layout";
import { colors, fonts } from "../../src/theme";
import type { AuthResponse } from "../../src/types";
import { Button, Field, FormError, Screen, Title } from "../../src/ui";

export default function LoginScreen() {
  const { signIn, baseUrl, setBaseUrl } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [server, setServer] = useState(baseUrl);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const layout = useResponsive();

  async function submit() {
    setError("");
    setLoading(true);
    try {
      await setBaseUrl(server.trim());
      const auth = await api<AuthResponse>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      await signIn(auth, server.trim());
      router.replace("/(app)/(tabs)");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível entrar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: layout.gutter, gap: layout.space.md, paddingBottom: layout.space.xxxl }]} keyboardShouldPersistTaps="handled">
          <Title
            kicker="acompanhaAi"
            title="O total antes do caixa."
            subtitle="Escaneie o código, lance o preço da gôndola e acompanhe a compra enquanto ela acontece."
          />
          <Field label="E-mail" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
          <Field label="Senha" secureTextEntry value={password} onChangeText={setPassword} />
          <Field
            label="Servidor da API"
            autoCapitalize="none"
            autoCorrect={false}
            value={server}
            onChangeText={setServer}
          />
          <Text style={styles.hint}>No celular físico, use o IP do computador, por exemplo http://192.168.0.10:8080.</Text>
          <FormError message={error} />
          <Button label="Entrar" onPress={submit} loading={loading} />
          <Link href="/(auth)/register" style={styles.link}>
            Criar uma conta
          </Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 22, gap: 14, paddingBottom: 40 },
  hint: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  error: { color: colors.danger, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  link: { color: colors.blue, fontFamily: fonts.bold, fontSize: 16, fontWeight: "700", textAlign: "center", paddingVertical: 8 },
});
