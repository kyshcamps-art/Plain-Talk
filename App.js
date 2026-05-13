import { StatusBar } from 'expo-status-bar';
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView, Swipeable } from 'react-native-gesture-handler';

const { width: SW, height: SH } = Dimensions.get('window');

const C = {
  bg: '#09090F',
  card: '#13131F',
  cardAlt: '#1C1C2E',
  accent: '#6366F1',
  accentLight: '#A5B4FC',
  text: '#F8FAFC',
  muted: '#64748B',
  mutedDark: '#334155',
  border: '#1E1E3A',
  danger: '#EF4444',
};

const CONFETTI_COLORS = ['#6366F1', '#A5B4FC', '#EC4899', '#F59E0B', '#10B981', '#3B82F6', '#F97316', '#8B5CF6'];

const LOADING_LINES = [
  'no cap, reading this rn 👀',
  'ok wait this is a lot 😭',
  'decoding the government speak...',
  'making this make sense fr fr...',
  'lowkey processing, one sec...',
];

const PROMPT = `You're helping a young person understand an important document.
Explain it simply and directly. Use plain English — no jargon.

Format your response with EXACTLY these four headers (bold, on their own line):

**What is this?**
1–2 sentences.

**What does it actually mean for you?**
Bullet points, plain English.

**What do you need to do?**
Bullet points. If nothing, say "Nothing right now."

**Bottom line:**
One sentence.

Keep the whole response under 400 words.`;

// ── Confetti ────────────────────────────────────────────────────────────────
const NUM_PARTICLES = 30;

function Confetti({ visible }) {
  const particles = useRef(
    Array.from({ length: NUM_PARTICLES }, () => ({
      x: new Animated.Value(0),
      y: new Animated.Value(0),
      opacity: new Animated.Value(0),
      rotate: new Animated.Value(0),
      scale: new Animated.Value(1),
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      size: 8 + Math.random() * 8,
      vx: (Math.random() - 0.5) * SW * 0.9,
      vy: -(Math.random() * SH * 0.55 + 80),
    }))
  ).current;

  useEffect(() => {
    if (!visible) return;
    particles.forEach(p => {
      p.x.setValue(0);
      p.y.setValue(0);
      p.opacity.setValue(1);
      p.rotate.setValue(0);
      p.scale.setValue(1);
    });

    Animated.parallel(
      particles.map(p =>
        Animated.parallel([
          Animated.timing(p.x, { toValue: p.vx, duration: 1200, useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(p.y, { toValue: p.vy, duration: 600, useNativeDriver: true }),
            Animated.timing(p.y, { toValue: p.vy + SH * 0.5, duration: 700, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.delay(600),
            Animated.timing(p.opacity, { toValue: 0, duration: 500, useNativeDriver: true }),
          ]),
          Animated.timing(p.rotate, { toValue: (Math.random() > 0.5 ? 1 : -1) * 720, duration: 1300, useNativeDriver: true }),
        ])
      )
    ).start();
  }, [visible]);

  if (!visible) return null;

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
      {particles.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: SW / 2,
            top: SH * 0.45,
            width: p.size,
            height: p.size,
            borderRadius: Math.random() > 0.5 ? p.size / 2 : 2,
            backgroundColor: p.color,
            opacity: p.opacity,
            transform: [
              { translateX: p.x },
              { translateY: p.y },
              { rotate: p.rotate.interpolate({ inputRange: [0, 720], outputRange: ['0deg', '720deg'] }) },
              { scale: p.scale },
            ],
          }}
        />
      ))}
    </View>
  );
}

// ── Markdown ─────────────────────────────────────────────────────────────────
function parseMarkdown(text) {
  return text.split('\n').filter(l => l.trim()).map((line, i) => {
    if (/^\*\*.*\*\*$/.test(line.trim()))
      return <Text key={i} style={s.mdHeader}>{line.replace(/\*\*/g, '')}</Text>;
    if (/^[-•]/.test(line.trim()))
      return <Text key={i} style={s.mdBullet}>{'• ' + line.trim().replace(/^[-•]\s*/, '')}</Text>;
    return <Text key={i} style={s.mdText}>{line}</Text>;
  });
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ── Swipeable history card ───────────────────────────────────────────────────
function SwipeableHistoryCard({ item, onPress, onDelete }) {
  const swipeRef = useRef(null);

  function renderRightActions(_, dragX) {
    const scale = dragX.interpolate({ inputRange: [-80, 0], outputRange: [1, 0.8], extrapolate: 'clamp' });
    return (
      <TouchableOpacity style={s.deleteAction} onPress={() => { swipeRef.current?.close(); onDelete(item.id); }}>
        <Animated.Text style={[s.deleteActionText, { transform: [{ scale }] }]}>🗑{'\n'}Delete</Animated.Text>
      </TouchableOpacity>
    );
  }

  return (
    <Swipeable ref={swipeRef} renderRightActions={renderRightActions} rightThreshold={40} overshootRight={false}>
      <TouchableOpacity style={s.historyCard} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onPress(item); }} activeOpacity={0.75}>
        <Text style={s.historyIcon}>{item.fileType === 'image' ? '📷' : '📄'}</Text>
        <View style={{ flex: 1 }}>
          <Text style={s.historyName} numberOfLines={1}>{item.name}</Text>
          <Text style={s.historyDate}>{formatDate(item.date)}</Text>
        </View>
        <Text style={s.historyChevron}>›</Text>
      </TouchableOpacity>
    </Swipeable>
  );
}

// ── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState('home');
  const [apiKey, setApiKey] = useState('');
  const [keyDraft, setKeyDraft] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [pdf, setPdf] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [viewing, setViewing] = useState(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const soundRef = useRef(null);

  useEffect(() => {
    AsyncStorage.getItem('anth_key').then(k => {
      if (k) { setApiKey(k); setKeyDraft(k); }
      else setShowKey(true);
    });
    loadHistory();
    Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
    return () => { soundRef.current?.unloadAsync(); };
  }, []);

  async function playSuccess() {
    try {
      if (soundRef.current) await soundRef.current.unloadAsync();
      const { sound } = await Audio.Sound.createAsync(require('./assets/success.wav'));
      soundRef.current = sound;
      await sound.playAsync();
    } catch {}
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  async function loadHistory() {
    const raw = await AsyncStorage.getItem('plain_talk_history');
    if (raw) setHistory(JSON.parse(raw));
  }

  async function saveToHistory(name, fileType, resultText) {
    const item = { id: Date.now().toString(), name, fileType, result: resultText, date: new Date().toISOString() };
    const updated = [item, ...history].slice(0, 50);
    setHistory(updated);
    await AsyncStorage.setItem('plain_talk_history', JSON.stringify(updated));
  }

  async function deleteHistoryItem(id) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const updated = history.filter(h => h.id !== id);
    setHistory(updated);
    await AsyncStorage.setItem('plain_talk_history', JSON.stringify(updated));
    if (viewing?.id === id) setViewing(null);
  }

  async function saveKey() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const trimmed = keyDraft.trim();
    if (!trimmed) return;
    await AsyncStorage.setItem('anth_key', trimmed);
    setApiKey(trimmed);
    setShowKey(false);
  }

  async function pickPDF() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (!res.canceled && res.assets?.[0]) { setPdf({ ...res.assets[0], fileType: 'pdf' }); setResult(null); }
  }

  async function pickImage() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert('Permission needed', 'Allow access to your photo library.'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, base64: true });
    if (!res.canceled && res.assets?.[0]) {
      const a = res.assets[0];
      setPdf({ uri: a.uri, name: a.fileName || 'image.jpg', base64: a.base64, mimeType: a.mimeType || 'image/jpeg', fileType: 'image' });
      setResult(null);
    }
  }

  async function decode() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!apiKey) { Alert.alert('Need API key', 'Enter your Anthropic API key first.'); setShowKey(true); return; }
    if (!pdf) return;
    setLoading(true);
    setLoadingMsg(LOADING_LINES[Math.floor(Math.random() * LOADING_LINES.length)]);
    try {
      const isImage = pdf.fileType === 'image';
      const b64 = isImage ? pdf.base64 : await FileSystem.readAsStringAsync(pdf.uri, { encoding: 'base64' });
      const contentBlock = isImage
        ? { type: 'image', source: { type: 'base64', media_type: pdf.mimeType || 'image/jpeg', data: b64 } }
        : { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: b64 } };
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-beta': 'pdfs-2024-09-25' },
        body: JSON.stringify({ model: 'claude-haiku-4-5-20251001', max_tokens: 1024, messages: [{ role: 'user', content: [contentBlock, { type: 'text', text: PROMPT }] }] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'API error');
      const text = data.content[0].text;
      setResult(text);
      await saveToHistory(pdf.name, pdf.fileType, text);
      // 🎉 Celebrate!
      await playSuccess();
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 2000);
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Something went wrong', err.message);
    } finally {
      setLoading(false);
    }
  }

  function renderScreen() {
    // ── History detail ────────────────────────────────────────────
    if (viewing) {
      return (
        <ScrollView contentContainerStyle={s.scroll}>
          <TouchableOpacity style={{ marginBottom: 24 }} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setViewing(null); }}>
            <Text style={s.backText}>← History</Text>
          </TouchableOpacity>
          <Text style={s.resultHeading}>here's the deal ✨</Text>
          <Text style={s.historyItemMeta}>{viewing.fileType === 'image' ? '📷' : '📄'}  {viewing.name}{'  ·  '}{formatDate(viewing.date)}</Text>
          <View style={s.resultBox}>{parseMarkdown(viewing.result)}</View>
          <TouchableOpacity
            style={s.btnDeleteOutline}
            onPress={() => Alert.alert('Delete?', 'Remove this from history?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete', style: 'destructive', onPress: () => deleteHistoryItem(viewing.id) },
            ])}
          >
            <Text style={s.btnDeleteOutlineText}>🗑  Delete from history</Text>
          </TouchableOpacity>
        </ScrollView>
      );
    }

    // ── History list ──────────────────────────────────────────────
    if (tab === 'history') {
      return (
        <ScrollView contentContainerStyle={s.scroll}>
          <View style={s.tabHeader}>
            <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setTab('home'); }}>
              <Text style={s.backText}>← Back</Text>
            </TouchableOpacity>
            <Text style={s.tabTitle}>History</Text>
            <View style={{ width: 56 }} />
          </View>
          {history.length === 0 ? (
            <View style={s.emptyBox}>
              <Text style={s.emptyIcon}>📭</Text>
              <Text style={s.emptyText}>No docs decoded yet</Text>
              <Text style={s.emptyMuted}>Your decoded documents will show up here</Text>
            </View>
          ) : (
            history.map(item => (
              <SwipeableHistoryCard key={item.id} item={item} onPress={setViewing} onDelete={deleteHistoryItem} />
            ))
          )}
        </ScrollView>
      );
    }

    // ── Home ──────────────────────────────────────────────────────
    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={{ paddingBottom: 60 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          {/* Hero */}
          <LinearGradient colors={['#1a1040', '#09090F']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={s.hero}>
            <View style={s.heroTop}>
              <View style={s.logoRow}>
                <LinearGradient colors={['#6366F1', '#8B5CF6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.logoBadge}>
                  <Text style={{ fontSize: 18 }}>📄</Text>
                </LinearGradient>
                <Text style={s.logoText}>Plain Talk</Text>
              </View>
              <TouchableOpacity style={s.historyPill} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setTab('history'); }}>
                <Text style={s.historyPillText}>{history.length > 0 ? `📋  ${history.length} docs` : '📋  History'}</Text>
              </TouchableOpacity>
            </View>
            <Text style={s.heroTitle}>Confusing doc?{'\n'}<Text style={s.heroAccent}>We'll translate it.</Text></Text>
            <Text style={s.heroSub}>Upload any PDF or photo and get a plain-English breakdown in seconds.</Text>
          </LinearGradient>

          <View style={s.body}>

            {/* API Key */}
            <TouchableOpacity style={s.keyRow} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowKey(v => !v); }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 16 }}>🔑</Text>
                <Text style={s.keyRowLabel}>{apiKey ? 'API key saved ✓' : 'Set API key (required)'}</Text>
              </View>
              <Text style={s.chevron}>{showKey ? '▲' : '▼'}</Text>
            </TouchableOpacity>

            {showKey && (
              <View style={s.keyBox}>
                <TextInput
                  style={[s.keyInput, { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }]}
                  placeholder="sk-ant-api03-..."
                  placeholderTextColor={C.muted}
                  value={keyDraft}
                  onChangeText={setKeyDraft}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <TouchableOpacity onPress={saveKey}>
                  <LinearGradient colors={['#6366F1', '#8B5CF6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.btnSave}>
                    <Text style={s.btnSaveText}>Save Key</Text>
                  </LinearGradient>
                </TouchableOpacity>
                <Text style={s.keyHint}>Get yours at console.anthropic.com — stays on your device only.</Text>
              </View>
            )}

            {/* Upload */}
            <Text style={s.sectionLabel}>Upload a document</Text>

            {pdf ? (
              <TouchableOpacity onPress={pickPDF} activeOpacity={0.8}>
                <LinearGradient colors={['#1e1b4b', '#0f0f1a']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.uploadSelected}>
                  <Text style={{ fontSize: 38, marginBottom: 10 }}>{pdf.fileType === 'image' ? '📷' : '📄'}</Text>
                  <Text style={s.uploadSelectedName} numberOfLines={2}>{pdf.name}</Text>
                  <Text style={s.uploadSelectedChange}>tap to change</Text>
                </LinearGradient>
              </TouchableOpacity>
            ) : (
              <View style={s.uploadRow}>
                <TouchableOpacity style={{ flex: 1 }} onPress={pickPDF} activeOpacity={0.8}>
                  <LinearGradient colors={['#1e1040', '#13131F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.uploadCard}>
                    <View style={s.uploadIconWrap}><Text style={{ fontSize: 24 }}>📄</Text></View>
                    <Text style={s.uploadCardLabel}>PDF file</Text>
                    <Text style={s.uploadCardSub}>tap to browse</Text>
                  </LinearGradient>
                </TouchableOpacity>
                <TouchableOpacity style={{ flex: 1 }} onPress={pickImage} activeOpacity={0.8}>
                  <LinearGradient colors={['#0f1e35', '#13131F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.uploadCard}>
                    <View style={[s.uploadIconWrap, { backgroundColor: '#0c1e35' }]}><Text style={{ fontSize: 24 }}>📷</Text></View>
                    <Text style={s.uploadCardLabel}>Camera roll</Text>
                    <Text style={s.uploadCardSub}>tap to browse</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            )}

            {/* Decode */}
            {pdf && !loading && (
              <TouchableOpacity onPress={decode} activeOpacity={0.85} style={{ marginBottom: 16 }}>
                <LinearGradient colors={['#6366F1', '#8B5CF6', '#7C3AED']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.btnDecode}>
                  <Text style={s.btnDecodeText}>decode this 🧠</Text>
                </LinearGradient>
              </TouchableOpacity>
            )}

            {/* Loading */}
            {loading && (
              <View style={s.loadingBox}>
                <ActivityIndicator color={C.accentLight} size="large" />
                <Text style={s.loadingText}>{loadingMsg}</Text>
              </View>
            )}

            {/* Result */}
            {result && (
              <View style={s.resultBox}>
                <Text style={s.resultHeading}>here's the deal ✨</Text>
                {parseMarkdown(result)}
                <TouchableOpacity style={s.btnReset} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setPdf(null); setResult(null); }}>
                  <Text style={s.btnResetText}>← decode another</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Works great for */}
            {!pdf && !result && (
              <View style={{ marginTop: 28 }}>
                <Text style={s.sectionLabel}>Works great for</Text>
                <View style={{ gap: 10 }}>
                  {[
                    { icon: '🏠', label: 'Lease agreements', desc: "Know what you're signing" },
                    { icon: '🏦', label: 'Bank & financial letters', desc: 'Skip the fine print confusion' },
                    { icon: '🏥', label: 'Medical forms', desc: 'Understand your health docs' },
                    { icon: '💼', label: 'Job contracts', desc: 'Know your rights at work' },
                    { icon: '⚖️', label: 'Legal notices', desc: 'No law degree needed' },
                  ].map(item => (
                    <View key={item.label} style={s.exampleRow}>
                      <Text style={s.exampleRowIcon}>{item.icon}</Text>
                      <View>
                        <Text style={s.exampleRowLabel}>{item.label}</Text>
                        <Text style={s.exampleRowDesc}>{item.desc}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={s.root}>
        <StatusBar style="light" />
        {renderScreen()}
        <Confetti visible={showConfetti} />
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingBottom: 60 },
  body: { paddingHorizontal: 20, paddingBottom: 60 },

  hero: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 36 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoBadge: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  logoText: { fontSize: 18, fontWeight: '800', color: C.text, letterSpacing: -0.3 },
  historyPill: { backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 100, paddingHorizontal: 14, paddingVertical: 8 },
  historyPillText: { color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: '600' },
  heroTitle: { fontSize: 36, fontWeight: '900', color: C.text, lineHeight: 42, letterSpacing: -0.8, marginBottom: 12 },
  heroAccent: { color: C.accentLight },
  heroSub: { fontSize: 14, color: C.muted, lineHeight: 20 },

  keyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: C.border, marginBottom: 8, marginTop: 20 },
  keyRowLabel: { fontSize: 14, color: C.text, fontWeight: '600' },
  chevron: { fontSize: 11, color: C.muted },
  keyBox: { backgroundColor: C.card, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: C.border },
  keyInput: { backgroundColor: C.cardAlt, borderRadius: 12, padding: 13, fontSize: 13, color: C.text, borderWidth: 1, borderColor: C.border, marginBottom: 12 },
  btnSave: { borderRadius: 12, padding: 13, alignItems: 'center', marginBottom: 12 },
  btnSaveText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  keyHint: { fontSize: 11, color: C.muted, textAlign: 'center' },

  sectionLabel: { fontSize: 11, color: C.muted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 12, marginTop: 4 },
  uploadRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  uploadCard: { borderRadius: 24, paddingVertical: 28, alignItems: 'center', borderWidth: 1, borderColor: '#2d2d50' },
  uploadIconWrap: { width: 52, height: 52, borderRadius: 16, backgroundColor: '#1e1b4b', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  uploadCardLabel: { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 2 },
  uploadCardSub: { fontSize: 11, color: C.muted },
  uploadSelected: { borderRadius: 24, padding: 32, alignItems: 'center', borderWidth: 1.5, borderColor: C.accent, marginBottom: 16 },
  uploadSelectedName: { fontSize: 14, fontWeight: '600', color: C.accentLight, textAlign: 'center', marginBottom: 4 },
  uploadSelectedChange: { fontSize: 11, color: C.muted },

  btnDecode: { borderRadius: 20, padding: 18, alignItems: 'center', shadowColor: '#6366F1', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.45, shadowRadius: 16, elevation: 10 },
  btnDecodeText: { color: '#fff', fontSize: 17, fontWeight: '900', letterSpacing: -0.3 },

  loadingBox: { alignItems: 'center', paddingVertical: 36 },
  loadingText: { marginTop: 16, fontSize: 14, color: C.muted, fontStyle: 'italic' },

  resultBox: { backgroundColor: C.card, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: C.border, marginBottom: 16 },
  resultHeading: { fontSize: 20, fontWeight: '800', color: C.text, marginBottom: 16 },
  historyItemMeta: { fontSize: 13, color: C.muted, marginBottom: 16 },
  mdHeader: { fontSize: 14, fontWeight: '800', color: C.accentLight, marginTop: 14, marginBottom: 5 },
  mdBullet: { fontSize: 14, color: C.text, lineHeight: 22, marginBottom: 3, paddingLeft: 4 },
  mdText: { fontSize: 14, color: C.text, lineHeight: 22, marginBottom: 3 },
  btnReset: { marginTop: 20, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: C.border, alignItems: 'center' },
  btnResetText: { color: C.muted, fontWeight: '600', fontSize: 14 },

  exampleRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: C.border, gap: 14 },
  exampleRowIcon: { fontSize: 22, width: 30, textAlign: 'center' },
  exampleRowLabel: { fontSize: 14, fontWeight: '600', color: C.text, marginBottom: 1 },
  exampleRowDesc: { fontSize: 12, color: C.muted },

  tabHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  tabTitle: { fontSize: 20, fontWeight: '800', color: C.text },
  backText: { color: C.accentLight, fontSize: 15, fontWeight: '600' },
  historyCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  historyIcon: { fontSize: 26, marginRight: 14 },
  historyName: { fontSize: 14, fontWeight: '600', color: C.text, marginBottom: 3 },
  historyDate: { fontSize: 12, color: C.muted },
  historyChevron: { fontSize: 20, color: C.mutedDark },
  deleteAction: { backgroundColor: C.danger, justifyContent: 'center', alignItems: 'center', width: 76, borderRadius: 18, marginBottom: 10 },
  deleteActionText: { color: '#fff', fontWeight: '700', fontSize: 12, textAlign: 'center' },
  emptyBox: { alignItems: 'center', paddingVertical: 64 },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyText: { fontSize: 18, fontWeight: '700', color: C.text, marginBottom: 8 },
  emptyMuted: { fontSize: 14, color: C.muted, textAlign: 'center' },

  btnDeleteOutline: { padding: 14, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(239,68,68,0.4)', alignItems: 'center', marginTop: 8 },
  btnDeleteOutlineText: { color: C.danger, fontWeight: '600', fontSize: 14 },
});
