import { useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";
import { Platform, View } from "react-native";

// Release focus before the navigator hides the outgoing screen on web.
export function blurBeforeNavigation() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  const activeElement = document.activeElement;
  if (activeElement instanceof HTMLElement) activeElement.blur();
}

export function useScreenFocus() {
  const ref = useRef<View>(null);

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== "web") return;

    // Wait until the navigator has made the destination visible.
    const frame = requestAnimationFrame(() => {
      const element = ref.current as unknown as HTMLElement | null;
      element?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, []));

  return { ref, ...(Platform.OS === "web" ? { tabIndex: -1 as const } : {}) };
}
