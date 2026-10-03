import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppNavigation } from "../components/app-navigation";
import { AuthField, AuthButton, AuthMessage } from "../components/auth-ui";
import { Brand } from "../constants/brand";
import { JournalLayout, Spacing } from "../constants/theme";
import { useAuth } from "../hooks/use-auth";
import { blurBeforeNavigation, useScreenFocus } from "../hooks/use-screen-focus";
import { searchPeople } from "../lib/feed-read";
import type { DirectoryIdentity } from '../types/social';

export default function PeoplePage() {
  const { user } = useAuth();
  const screenFocus = useScreenFocus();
  const [search, setSearch] = useState("");
  const [people, setPeople] = useState<DirectoryIdentity[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    setPeople([]); setError(false); setLoading(!!search.trim());
    if (!search.trim() || !user) return () => request.abort();
    const timer = setTimeout(() => {
      void searchPeople(search, user.id, request.signal).then(data => { if (!request.signal.aborted) setPeople(data); })
        .catch(() => { if (!request.signal.aborted) setError(true); })
        .finally(() => { if (!request.signal.aborted) setLoading(false); });
    }, 300);
    return () => { clearTimeout(timer); request.abort(); };
  }, [search, user?.id, attempt]);
  return <SafeAreaView {...screenFocus} style={styles.screen}>
    <View style={styles.content}>
      <Pressable accessibilityRole="button" onPress={() => { blurBeforeNavigation(); if (router.canGoBack()) router.back(); else router.replace("/"); }} style={styles.back}><Text style={styles.link}>‹ Back</Text></Pressable>
      <Text accessibilityRole="header" style={styles.title}>Find your people.</Text>
      <Text style={styles.note}>Follow public journals, or send a Family request to become friends.</Text>
      <AuthField label="Search usernames" placeholder="Try a friend's username" value={search} onChangeText={setSearch} maxLength={30} returnKeyType="search" />
      {loading && <ActivityIndicator color={Brand.azure} accessibilityLabel="Finding people" />}
      {error && <><AuthMessage error>People could not load. Check your connection.</AuthMessage><AuthButton title="Retry search" secondary onPress={() => setAttempt(value => value + 1)} /></>}
      <FlatList data={people} keyExtractor={person => person.userId} keyboardShouldPersistTaps="handled"
        ListEmptyComponent={!loading && !error ? <Text style={styles.note}>{search.trim() ? "No matching username. Try another name." : "Search for someone you know, or meet drivers through Community."}</Text> : null}
        renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={`Open @${item.username}'s journal`} style={styles.person}
          onPress={() => { blurBeforeNavigation(); router.push({ pathname: "/profile/[userId]", params: { userId: item.userId } }); }}>
          <View style={styles.avatar}><Text style={styles.initial}>{(item.displayName || item.username).charAt(0).toUpperCase()}</Text></View>
          <View style={styles.flex}><Text style={styles.name}>{item.displayName || item.username}</Text><Text style={styles.note}>@{item.username}</Text></View>
          <Text style={styles.link}>{item.canViewJournal ? 'View journal →' : 'Family-only · Connect →'}</Text>
        </Pressable>} />
    </View><AppNavigation active={null} />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.background }, flex: { flex: 1 },
  content: { flex: 1, padding: Spacing.three, width: "100%", maxWidth: JournalLayout.contentWidth, alignSelf: "center" },
  back: { minHeight: 48, justifyContent: "center" }, link: { color: Brand.azure, fontSize: 13, fontWeight: "600" },
  title: { color: Brand.cream, fontSize: 30, fontWeight: "700", marginVertical: Spacing.three },
  note: { color: Brand.muted, fontSize: 13, lineHeight: 21, marginBottom: Spacing.two },
  person: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: Spacing.two, paddingVertical: Spacing.three, borderBottomWidth: 1, borderBottomColor: Brand.border },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: Brand.panel, alignItems: "center", justifyContent: "center" },
  initial: { color: Brand.cream, fontSize: 18 }, name: { color: Brand.cream, fontSize: 16, fontWeight: "600" },
});
