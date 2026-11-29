import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Clipboard from 'expo-clipboard';
import { backend, demo, Language, languages, names, MAX_TEXT, samples } from './src/translation';
import { useTranslation } from './src/useTranslation';

function Action({ label, accessibilityLabel = label, selected, onPress, disabled = false, secondary = false }: { label: string; accessibilityLabel?: string; selected?: boolean; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, secondary && styles.secondary, (disabled || pressed) && styles.dim]}><Text style={[styles.buttonText, secondary && styles.secondaryText]}>{label}</Text></Pressable>;
}
function Workflow() {
  const [{ source, target }, setPair] = useState<{ source: Language; target: Language }>({ source: 'en', target: 'si' });
  const [mode, setMode] = useState<'demo' | 'live'>('demo');
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const incoming = useTranslation();
  const reply = useTranslation();
  const editVersion = useRef(0);
  const provider = mode === 'demo' ? demo : backend(process.env.EXPO_PUBLIC_API_URL);
  useEffect(() => { if (notice) { const timer = setTimeout(() => setNotice(''), 3500); return () => clearTimeout(timer); } }, [notice]);
  const editMessage = (text: string) => { editVersion.current++; setMessage(text); incoming.invalidate(); setNotice(''); };
  const editDraft = (text: string) => { editVersion.current++; setDraft(text); reply.invalidate(); setNotice(''); };
  const resetResults = () => { editVersion.current++; incoming.invalidate(); reply.invalidate(); setNotice(''); };
  function selectLanguage(side: 'source' | 'target', language: Language) {
    const other = side === 'source' ? 'target' : 'source';
    const pair = { source, target };
    if (pair[side] === language) return;
    if (pair[other] === language) pair[other] = pair[side];
    pair[side] = language;
    setPair(pair);
    resetResults();
  }
  function selectMode(next: 'demo' | 'live') {
    if (next === mode) return;
    if (next === 'demo' && (source === 'ta' || target === 'ta')) setPair({ source: 'en', target: 'si' });
    setMode(next);
    resetResults();
  }
  async function paste() {
    const version = editVersion.current;
    try {
      const text = await Clipboard.getStringAsync();
      if (version !== editVersion.current) return;
      editMessage(text);
      if (!text) setNotice('Clipboard is empty. Copy a message first.');
    } catch { setNotice('Could not read the clipboard. You can paste into the message field.'); }
  }
  async function copy() {
    if (!reply.result) return;
    const version = editVersion.current;
    try { await Clipboard.setStringAsync(reply.result.text); if (version === editVersion.current) setNotice('Translated reply copied. Paste it into your chat.'); }
    catch { setNotice('Could not copy. Please try again.'); }
  }
  return <SafeAreaView style={styles.safe}><StatusBar style="dark" /><KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
    <Text style={styles.eyebrow}>A LITTLE CLOSER, IN ANY LANGUAGE</Text>
    <Text style={styles.title}>LanTransate</Text><Text style={styles.subtitle}>Read their words. Find yours.</Text>
    <View style={styles.row}><Action secondary={mode !== 'demo'} label="Demo mode" onPress={() => selectMode('demo')} /><Action secondary={mode !== 'live'} label="Live mode" onPress={() => selectMode('live')} /></View>
    <Text style={styles.hint}>{mode === 'demo' ? 'Demo · English ↔ Sinhala samples only. Select Live mode for Tamil.' : 'Live · Your backend sends text to its configured translation provider.'}</Text>
    <View style={styles.card}>
      <Text style={styles.step}>01 / READ A MESSAGE</Text><Text style={styles.heading}>What did they say?</Text>
      {(['source', 'target'] as const).map(side => {
        const label = side === 'source' ? 'From' : 'To';
        return <React.Fragment key={side}>
          <Text style={styles.label}>{label}</Text>
          <View style={styles.row}>{languages.map(language => (
            <Action key={language} label={names[language]} accessibilityLabel={`${label} ${names[language]}`}
              selected={(side === 'source' ? source : target) === language}
              secondary={(side === 'source' ? source : target) !== language}
              disabled={mode === 'demo' && language === 'ta'} onPress={() => selectLanguage(side, language)} />
          ))}</View>
        </React.Fragment>;
      })}
      <Text style={styles.label}>Incoming message · {names[source]}</Text>
      <TextInput accessibilityLabel="Incoming message" multiline textAlignVertical="top" style={styles.input} value={message} onChangeText={editMessage} placeholder="Paste or type their message…" placeholderTextColor="#65736F" />
      <Text style={styles.hint}>{message.length} / {MAX_TEXT} characters</Text>
      <View style={styles.row}><Action secondary label="Paste" onPress={paste} />{mode === 'demo' && source !== 'ta' && target !== 'ta' && <Action secondary label="Load sample pair" onPress={() => { editMessage(samples[0][source]); editDraft(samples[1][target]); }} />}</View>
      <Action label={incoming.loading ? 'Translating…' : incoming.error ? 'Retry translation' : 'Translate message'} disabled={incoming.loading} onPress={() => { void incoming.run(provider, { text: message, source, target }); }} />
      {incoming.loading && <ActivityIndicator accessibilityLabel="Translating incoming message" color="#146751" />}
      {!!incoming.error && <Text accessibilityRole="alert" style={styles.error}>{incoming.error}</Text>}
      {incoming.result && <View style={styles.result}><Text style={styles.step}>{incoming.result.mode.toUpperCase()} TRANSLATION · {names[target]}</Text><Text selectable style={styles.translation}>{incoming.result.text}</Text></View>}
    </View>
    <View style={styles.card}>
      <Text style={styles.step}>02 / WRITE BACK</Text><Text style={styles.heading}>Say it your way</Text>
      <Text style={styles.label}>{names[target]} → {names[source]}</Text>
      <TextInput accessibilityLabel="Your reply draft" multiline textAlignVertical="top" style={styles.input} value={draft} onChangeText={editDraft} placeholder={`Write a reply in ${names[target]}…`} placeholderTextColor="#65736F" />
      <Text style={styles.hint}>{draft.length} / {MAX_TEXT} characters</Text>
      <Action label={reply.loading ? 'Translating…' : reply.error ? 'Retry reply translation' : 'Translate Reply'} disabled={reply.loading} onPress={() => { void reply.run(provider, { text: draft, source: target, target: source }); }} />
      {reply.loading && <ActivityIndicator accessibilityLabel="Translating reply" color="#146751" />}
      {!!reply.error && <Text accessibilityRole="alert" style={styles.error}>{reply.error}</Text>}
      {reply.result && <View style={styles.result}><Text style={styles.step}>{reply.result.mode.toUpperCase()} REPLY · {names[source]}</Text><Text selectable style={styles.translation}>{reply.result.text}</Text></View>}
      <Action secondary label="Copy Reply" disabled={!reply.result} onPress={copy} />
      <Text style={styles.hint}>Review the translation, then copy and send it in your original chat app.</Text>
    </View>
    <Text style={styles.footer}>Messages stay in this session. Copied replies remain in your system clipboard. Translation can miss tone—review before sending.</Text>
  </ScrollView>{!!notice && <View style={styles.toast}><Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text></View>}</KeyboardAvoidingView></SafeAreaView>;
}
export default function App() { return <SafeAreaProvider><Workflow /></SafeAreaProvider>; }
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F2F5EF' }, content: { padding: 20, gap: 16, paddingBottom: 40, maxWidth: 640, width: '100%', alignSelf: 'center' },
  eyebrow: { color: '#426558', fontSize: 10, letterSpacing: 1.6, marginTop: 14, fontWeight: '700' }, title: { fontSize: 36, fontWeight: '800', color: '#163E32' }, subtitle: { fontSize: 18, color: '#53645D', marginTop: -10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, gap: 13, borderWidth: 1, borderColor: '#DCE5DC' },
  step: { color: '#426558', fontSize: 11, fontWeight: '700', letterSpacing: 1 }, heading: { fontSize: 24, fontWeight: '700', color: '#163E32' }, label: { fontSize: 15, fontWeight: '600', color: '#254B3D' },
  input: { minHeight: 120, borderWidth: 1, borderColor: '#9AAFA1', borderRadius: 12, padding: 14, fontSize: 18, lineHeight: 29, color: '#163E32', backgroundColor: '#FAFCF9' }, hint: { color: '#53645D', fontSize: 13, lineHeight: 20 },
  button: { backgroundColor: '#146751', paddingVertical: 14, paddingHorizontal: 18, borderRadius: 12, minHeight: 48, justifyContent: 'center' }, secondary: { backgroundColor: '#E8F0E9' }, buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15, textAlign: 'center' }, secondaryText: { color: '#164C3B' }, dim: { opacity: 0.45 },
  result: { backgroundColor: '#EFF6EA', padding: 16, borderRadius: 12, gap: 10 }, translation: { fontSize: 19, lineHeight: 31, color: '#163E32' }, error: { color: '#A02A21', fontSize: 14, lineHeight: 22 }, toast: { padding: 14, backgroundColor: '#E8F0E9', borderTopWidth: 1, borderColor: '#9AAFA1' }, notice: { color: '#146751', fontWeight: '600', lineHeight: 23 }, footer: { color: '#53645D', fontSize: 12, lineHeight: 19 },
});
