import { Stack } from "expo-router";
import { ActivityIndicator } from "react-native";
import { AuthProvider, useAuth } from "../hooks/use-auth";
import { AuthButton, AuthShell } from "../components/auth-ui";
import { Brand } from "../constants/brand";
import { canEnterApp } from "../lib/auth";
import { useFonts } from 'expo-font';
import { CarFontContext } from '../components/car-text';

export default function RootLayout() {
  const [loaded] = useFonts({ BarlowCondensedBold: require('../../assets/fonts/BarlowCondensed-Bold.ttf') });
  return <CarFontContext.Provider value={loaded}><AuthProvider><Navigation /></AuthProvider></CarFontContext.Provider>;
}

function Navigation() {
  const auth = useAuth();
  if (auth.initializing || auth.initializationError) return <AuthShell title="Your garage awaits." subtitle={auth.initializationError ? "We couldn't restore your session. Please try again." : "Restoring your session…"}>
    {auth.initializationError ? <AuthButton title="Try again" onPress={auth.retryInitialization} /> : <ActivityIndicator color={Brand.azure} />}
  </AuthShell>;
  const signedIn = canEnterApp(auth.user, auth.recovering);
  return <Stack key={auth.user?.id ?? 'guest'} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Brand.background } }}>
    <Stack.Protected guard={!signedIn && !auth.recovering}>
      <Stack.Screen name="login" /><Stack.Screen name="signup" /><Stack.Screen name="check-email" /><Stack.Screen name="forgot-password" />
    </Stack.Protected>
    <Stack.Protected guard={signedIn}>
      <Stack.Screen name="index" /><Stack.Screen name="profile/[userId]" /><Stack.Screen name="drive/new" /><Stack.Screen name="people" /><Stack.Screen name="connections" />
      <Stack.Screen name="car/search" /><Stack.Screen name="car/suggest" /><Stack.Screen name="car/[carId]" />
    </Stack.Protected>
    <Stack.Protected guard={auth.recovering && Boolean(auth.session)}><Stack.Screen name="reset-password" /></Stack.Protected>
    <Stack.Screen name="auth/callback" />
  </Stack>;
}
