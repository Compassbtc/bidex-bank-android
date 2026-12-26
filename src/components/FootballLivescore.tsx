import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, SectionList, Text, TextInput, View } from "react-native";
import { colors } from "@/lib/theme";
import { s } from "@/components/ui";

type Match = {
  home?: string; away?: string; home_logo?: string; away_logo?: string;
  home_score?: number | string | null; away_score?: number | string | null;
  status?: string; status_text?: string; time?: string; slug?: string;
  league_name?: string; country_name?: string; is_live?: boolean;
};
type Board = { live: Match[]; finished: Match[]; warning: string | null };
const textOf = (v: unknown): string | undefined => {
  if (typeof v === "string" && v.trim()) return v.trim();
  if (typeof v === "number") return String(v);
  if (v && typeof v === "object" && !Array.isArray(v)) {
    const r = v as Record<string, unknown>;
    for (const k of ["name", "title", "display_name", "long", "short", "value"]) {
      const t = textOf(r[k]); if (t) return t;
    }
  }
  return undefined;
};
function normalize(payload: unknown): Match[] {
  const keys = ["matches", "fixtures", "data", "results", "events", "items", "live", "response"];
  const find = (v: unknown, depth = 0): unknown[] => {
    if (depth > 5 || !v || typeof v !== "object") return [];
    if (Array.isArray(v)) return v;
    const r = v as Record<string, unknown>;
    for (const k of keys) {
      if (Array.isArray(r[k])) return r[k] as unknown[];
      if (r[k] && typeof r[k] === "object") { const nested = find(r[k], depth + 1); if (nested.length) return nested; }
    }
    for (const child of Object.values(r)) { const nested = find(child, depth + 1); if (nested.length) return nested; }
    return [];
  };
  return find(payload).map((raw) => {
    const r = raw as Record<string, unknown>;
    return {
      home: textOf(r.home ?? r.home_team ?? r.homeTeam ?? r.home_name),
      away: textOf(r.away ?? r.away_team ?? r.awayTeam ?? r.away_name),
      home_logo: textOf(r.home_logo ?? r.homeLogo),
      away_logo: textOf(r.away_logo ?? r.awayLogo),
      home_score: (r.home_score ?? r.homeScore ?? r.score_home) as Match["home_score"],
      away_score: (r.away_score ?? r.awayScore ?? r.score_away) as Match["away_score"],
      status: textOf(r.status ?? r.state ?? r.match_status),
      status_text: textOf(r.status_text ?? r.statusText ?? r.status_detail),
      time: textOf(r.time ?? r.start_time ?? r.date),
      slug: textOf(r.slug ?? r.match_slug),
      league_name: textOf(r.league ?? r.competition ?? r.tournament),
      country_name: textOf(r.country_name ?? r.country),
      is_live: r.is_live === true || r.isLive === true || r.live === true,
    };
  }).filter((m) => m.home && m.away);
}
function nigeriaDate(offset: number) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  const d = new Date(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day)));
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
let cachedBoard: Board | null = null;
let cachedBoardAt = 0;
let boardRequest: Promise<Board> | null = null;

/** Warm the football feed before the authenticated tabs are displayed. */
export function prefetchFootballLivescore(): Promise<Board> {
  if (cachedBoard && Date.now() - cachedBoardAt < 25_000) return Promise.resolve(cachedBoard);
  if (boardRequest) return boardRequest;
  boardRequest = getBoard()
    .then((value) => {
      cachedBoard = value;
      cachedBoardAt = Date.now();
      return value;
    })
    .finally(() => { boardRequest = null; });
  return boardRequest;
}

async function getBoard(): Promise<Board> {
  const today = nigeriaDate(0), yesterday = nigeriaDate(-1);
  const jobs = [
    { group: "live" as const, status: "live", date: today },
    { group: "finished" as const, status: "finished", date: today },
    { group: "finished" as const, status: "finished", date: yesterday },
  ];
  const board: Board = { live: [], finished: [], warning: null };
  const errors: string[] = [];
  await Promise.all(jobs.map(async (job) => {
    try {
      const url = "https://sportscore.com/api/v1/fixtures/?" + new URLSearchParams({
        sport: "football", date: job.date, status: job.status, limit: "200", src: "app.bidexbank.com",
      }).toString();
      const response = await fetch(url, { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("HTTP " + response.status);
      board[job.group].push(...normalize(await response.json()));
    } catch (e) { errors.push(job.status + " " + job.date + ": " + (e instanceof Error ? e.message : "feed unavailable")); }
  }));
  if (errors.length === jobs.length) throw new Error("Football scores are temporarily unavailable. Please try again.");
  const unique = (items: Match[]) => [...new Map(items.map((m) => [m.slug || [m.time, m.home, m.away].join("|"), m])).values()];
  return { live: unique(board.live), finished: unique(board.finished), warning: errors.length ? errors.join("; ") : null };
}
const label = { color: colors.muted, fontSize: 11, fontWeight: "700" as const, letterSpacing: 1, textTransform: "uppercase" as const };
const card = { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 } as const;

export default function FootballLivescore() {
  const [tab, setTab] = useState<"live" | "finished">("live");
  const [board, setBoard] = useState<Board | null>(cachedBoard);
  const [loading, setLoading] = useState(cachedBoard === null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [selected, setSelected] = useState<Match | null>(null);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const loadingRef = useRef(false);

  const load = useCallback(async (manual = false) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    if (manual) setRefreshing(true); else if (!cachedBoard) setLoading(true);
    try {
      const next = manual ? await getBoard() : await prefetchFootballLivescore();
      cachedBoard = next;
      cachedBoardAt = Date.now();
      setBoard(next);
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load football scores."); }
    finally { loadingRef.current = false; setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { void load(); const timer = setInterval(() => { void load(true); }, 30000); return () => clearInterval(timer); }, [load]);

  useEffect(() => {
    if (!selected?.slug) { setDetail(null); return; }
    let active = true;
    const run = async () => {
      setDetailLoading(true); setDetailError("");
      try {
        const url = "https://sportscore.com/api/widget/match/?" + new URLSearchParams({ sport: "football", slug: selected.slug ?? "" }).toString();
        const response = await fetch(url, { headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error("Match details could not be loaded.");
        const value = await response.json() as Record<string, unknown>;
        if (active) setDetail(value);
      } catch (e) { if (active) setDetailError(e instanceof Error ? e.message : "Match details unavailable."); }
      finally { if (active) setDetailLoading(false); }
    };
    void run();
    const timer = setInterval(() => { void run(); }, 30000);
    return () => { active = false; clearInterval(timer); };
  }, [selected?.slug]);

  const items = useMemo(() => {
    const list = tab === "live" ? board?.live ?? [] : board?.finished ?? [];
    const q = query.trim().toLowerCase();
    return list.filter((m) => !q || [m.home, m.away, m.league_name, m.country_name].some((x) => String(x ?? "").toLowerCase().includes(q)));
  }, [board, tab, query]);


  const groupedItems = useMemo(() => {
    const groups = new Map<string, Match[]>();
    for (const match of items) {
      const name = match.league_name?.trim() || "Other competitions";
      const group = groups.get(name) ?? [];
      group.push(match);
      groups.set(name, group);
    }
    const order = (name: string) => {
      const v = name.toLowerCase();
      if (/champions league|europa league|conference league|libertadores|afc champions|caf champions/.test(v)) return 0;
      if (/premier league|la liga|serie a|bundesliga|ligue 1|eredivisie|primeira liga|mls|brasileirao|saudi pro league|nigerian premier|npfl/.test(v)) return 10;
      if (/championship|segunda|serie b|2 bundesliga|ligue 2/.test(v)) return 20;
      if (/league one|league two|serie c|3 liga|national league/.test(v)) return 30;
      return 40;
    };
    return [...groups.entries()].sort(([a], [b]) => order(a) - order(b) || a.localeCompare(b));
  }, [items]);

  const detailRows = useMemo(() => {
    if (!detail) return [];
    const root = (detail.match ?? detail.data ?? detail.fixture ?? detail) as Record<string, unknown>;
    const rows: { section: string; label: string; value: string }[] = [];
    for (const section of ["statistics", "stats", "events", "timeline", "players"]) {
      const value = root[section] ?? detail[section];
      const visit = (v: unknown, path: string, depth: number) => {
        if (depth > 3 || rows.length >= 60 || v == null) return;
        if (Array.isArray(v)) { v.forEach((x, i) => visit(x, path ? path + " " + (i + 1) : "Item " + (i + 1), depth + 1)); return; }
        if (typeof v === "object") { Object.entries(v as Record<string, unknown>).forEach(([k, x]) => visit(x, path ? path + " · " + k : k, depth + 1)); return; }
        if (String(v).trim()) rows.push({ section, label: path || "Detail", value: String(v) });
      };
      visit(value, "", 0);
    }
    return rows;
  }, [detail]);

  if (selected) {
    return (
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 14, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => setSelected(null)}><Text style={{ color: colors.primary, fontWeight: "700" }}>‹  Back to Livescore</Text></Pressable>
        <View style={card}>
          <Text style={label}>{selected.status_text || selected.status || "Match centre"}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <View style={{ flex: 1, alignItems: "center", gap: 6 }}>
              {selected.home_logo ? <Image source={{ uri: selected.home_logo }} style={{ width: 42, height: 42 }} resizeMode="contain" /> : null}
              <Text style={{ color: colors.text, fontWeight: "700", textAlign: "center" }}>{selected.home}</Text>
            </View>
            <Text style={{ color: colors.text, fontSize: 26, fontWeight: "800" }}>{selected.home_score ?? "–"} : {selected.away_score ?? "–"}</Text>
            <View style={{ flex: 1, alignItems: "center", gap: 6 }}>
              {selected.away_logo ? <Image source={{ uri: selected.away_logo }} style={{ width: 42, height: 42 }} resizeMode="contain" /> : null}
              <Text style={{ color: colors.text, fontWeight: "700", textAlign: "center" }}>{selected.away}</Text>
            </View>
          </View>
        </View>
        {detailLoading ? <ActivityIndicator color={colors.primary} /> : null}
        {detailError ? <Text style={{ color: colors.danger }}>{detailError}</Text> : null}
        {detailRows.length ? detailRows.map((r, i) => (
          <View key={r.section + i} style={card}>
            <Text style={label}>{r.section}</Text>
            <View style={s.row}><Text style={{ color: colors.muted, flex: 1 }}>{r.label}</Text><Text style={{ color: colors.text, fontWeight: "600", flex: 1, textAlign: "right" }}>{r.value}</Text></View>
          </View>
        )) : (!detailLoading && !detailError ? <Text style={s.muted}>Match statistics and events have not been published yet.</Text> : null)}
      </ScrollView>
    );
  }

  const listHeader = (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, transform: [{ translateY: -4 }] }}>
        <Pressable onPress={() => setSearchOpen((v) => !v)} style={{ height: 34, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.border, justifyContent: "center" }}>
          <Text style={{ color: colors.text, fontSize: 11, fontWeight: "700" }}>⌕  SEARCH</Text>
        </Pressable>
        {(["live", "finished"] as const).map((v) => <Pressable key={v} onPress={() => setTab(v)} style={{ height: 34, minWidth: 82, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: tab === v ? "#14532D" : colors.border, backgroundColor: tab === v ? "#14532D" : "transparent", alignItems: "center", justifyContent: "center" }}><Text style={{ color: tab === v ? "#fff" : colors.muted, fontWeight: "700", fontSize: 11, textTransform: "uppercase" }}>{v}</Text></Pressable>)}
      </View>
      {searchOpen ? <TextInput value={query} onChangeText={setQuery} placeholder={tab === "live" ? "Search live team or league" : "Search team or league"} placeholderTextColor={colors.muted} style={s.input} /> : null}
      {!loading && !error && items.length === 0 ? <Text style={[s.muted, { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 16 }]}>{query.trim() ? (tab === "live" ? "No live matches match your search." : "No finished matches match your search.") : tab === "live" ? "No live matches are being played right now." : "No finished matches are available for today or yesterday."}</Text> : null}
    </View>
  );

  return (
    <SectionList
      key={tab}
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 28 }}
      sections={groupedItems.map(([title, data]) => ({ title, data }))}
      keyExtractor={(m, index) => m.slug || [m.time, m.home, m.away, index].join("|")}
      ListHeaderComponent={listHeader}
      renderSectionHeader={({ section }) => (
        <View style={{ paddingTop: 16, paddingBottom: 8 }}>
          <Text style={{ color: colors.muted, fontSize: 10, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase", borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 8 }}>{section.title}</Text>
        </View>
      )}
      renderItem={({ item: m }) => (
        <Pressable onPress={() => setSelected({ ...m, slug: m.slug || (m.home && m.away ? m.home.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-vs-" + m.away.toLowerCase().replace(/[^a-z0-9]+/g, "-") : undefined) })} style={{ paddingVertical: 10, gap: 6 }}>
          <Text style={{ color: colors.muted, fontSize: 11, textAlign: "center" }}>{m.status_text || m.status || (m.time ? new Date(m.time).toLocaleString() : "Match")}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1, alignItems: "center", gap: 3 }}>
              {m.home_logo ? <Image source={{ uri: m.home_logo }} style={{ width: 26, height: 26 }} resizeMode="contain" /> : null}
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: "600", textAlign: "center" }}>{m.home || "Home"}</Text>
            </View>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"], minWidth: 76, flexShrink: 0, textAlign: "center" }}>{m.home_score ?? "–"}  :  {m.away_score ?? "–"}</Text>
            <View style={{ flex: 1, alignItems: "center", gap: 3 }}>
              {m.away_logo ? <Image source={{ uri: m.away_logo }} style={{ width: 26, height: 26 }} resizeMode="contain" /> : null}
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: "600", textAlign: "center" }}>{m.away || "Away"}</Text>
            </View>
          </View>
        </Pressable>
      )}
      ListFooterComponent={<View style={{ gap: 8, paddingTop: 14 }}>
        {board?.warning ? <Text style={{ color: colors.muted, fontSize: 11 }}>{board.warning}</Text> : null}
        <Text style={{ color: colors.muted, fontSize: 11, textAlign: "center" }}>Powered by SportScore</Text>
      </View>}
      ListEmptyComponent={loading ? <ActivityIndicator color={colors.primary} style={{ padding: 24 }} /> : undefined}
      refreshing={refreshing}
      onRefresh={() => { void load(true); }}
      removeClippedSubviews
      initialNumToRender={10}
      maxToRenderPerBatch={8}
      updateCellsBatchingPeriod={50}
      windowSize={7}
      stickySectionHeadersEnabled={false}
      keyboardShouldPersistTaps="handled"
    />
  );
}
