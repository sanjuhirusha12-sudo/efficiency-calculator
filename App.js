import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Circle } from 'react-native-svg';

const STORAGE = {
  settings: 'effcalc_settings_v1',
  history: 'effcalc_history_v1',
};

const COLORS = {
  bg: '#07111F',
  panel: '#101E35',
  panel2: '#152741',
  border: '#223B60',
  blue: '#2CB6F5',
  blue2: '#0D568E',
  text: '#F5F8FC',
  muted: '#9BAAC0',
  red: '#FF4A45',
  amber: '#FFB72B',
  teal: '#14C9B1',
  green: '#32CE78',
};

const DEFAULT_SETTINGS = { hours: '8', smv: '15', target: '80' };

function n(value) {
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
}

function fmt(value, digits = 0) {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value || 0);
}

function ratingFor(eff) {
  if (eff >= 90) return { label: 'EXCELLENT', color: COLORS.green };
  if (eff >= 80) return { label: 'GOOD', color: COLORS.teal };
  if (eff >= 60) return { label: 'AVERAGE', color: COLORS.amber };
  return { label: 'POOR', color: COLORS.red };
}

function Gauge({ value }) {
  const size = 230;
  const stroke = 22;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const sweep = 0.72;
  const clamped = Math.max(0, Math.min(100, value || 0));
  const dash = c * sweep;
  const progress = dash * (clamped / 100);
  const rating = ratingFor(clamped);

  return (
    <View style={{ width: size, height: size * 0.82, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '140deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="#18263E" strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${dash} ${c}`} />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={rating.color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${progress} ${c}`} />
      </Svg>
      <Text style={[styles.gaugeValue, { color: rating.color }]}>{value ? `${fmt(value, 1)}%` : '--'}</Text>
      <Text style={styles.gaugeLabel}>{value ? rating.label : 'ENTER DATA'}</Text>
    </View>
  );
}

function Field({ label, value, onChangeText, suffix, placeholder, keyboardType = 'decimal-pad', wide }) {
  return (
    <View style={[styles.fieldWrap, wide && { width: '100%' }]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#75859B"
          keyboardType={keyboardType}
          selectionColor={COLORS.blue}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

function App() {
  const [tab, setTab] = useState('calculate');
  const [mode, setMode] = useState('achievement');
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [draftSettings, setDraftSettings] = useState(DEFAULT_SETTINGS);
  const [history, setHistory] = useState([]);
  const [line, setLine] = useState('');
  const [operators, setOperators] = useState('');
  const [hours, setHours] = useState(DEFAULT_SETTINGS.hours);
  const [smv, setSmv] = useState(DEFAULT_SETTINGS.smv);
  const [output, setOutput] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const s = await AsyncStorage.getItem(STORAGE.settings);
        const h = await AsyncStorage.getItem(STORAGE.history);
        if (s) {
          const parsed = JSON.parse(s);
          setSettings(parsed);
          setDraftSettings(parsed);
          setHours(parsed.hours);
          setSmv(parsed.smv);
        }
        if (h) setHistory(JSON.parse(h));
      } catch (e) {}
    })();
  }, []);

  const data = useMemo(() => {
    const op = n(operators);
    const hr = n(hours);
    const s = n(smv);
    const out = n(output);
    const availableMinutes = op * hr * 60;
    const hundredTarget = s > 0 ? availableMinutes / s : 0;
    const efficiency = availableMinutes > 0 && s > 0 ? (out * s / availableMinutes) * 100 : 0;
    return { op, hr, s, out, availableMinutes, hundredTarget, efficiency };
  }, [operators, hours, smv, output]);

  const forecastTargets = [55, 60, 65, 70, 75, 80, 85, 90, 100];

  const reset = () => {
    setLine('');
    setOperators('');
    setHours(settings.hours);
    setSmv(settings.smv);
    setOutput('');
  };

  const saveRecord = async () => {
    if (!data.op || !data.hr || !data.s || !data.out) {
      Alert.alert('Missing information', 'Please enter operators, hours, SMV and actual output.');
      return;
    }
    const record = {
      id: String(Date.now()),
      date: new Date().toISOString(),
      line: line.trim() || 'Unnamed line',
      operators: data.op,
      hours: data.hr,
      smv: data.s,
      output: data.out,
      target: Math.round(data.hundredTarget),
      efficiency: data.efficiency,
    };
    const updated = [record, ...history];
    setHistory(updated);
    await AsyncStorage.setItem(STORAGE.history, JSON.stringify(updated));
    Alert.alert('Saved', 'Efficiency record saved successfully.');
  };

  const saveSettings = async () => {
    if (!n(draftSettings.hours) || !n(draftSettings.smv) || !n(draftSettings.target)) {
      Alert.alert('Invalid settings', 'All default values must be greater than zero.');
      return;
    }
    setSettings(draftSettings);
    setHours(draftSettings.hours);
    setSmv(draftSettings.smv);
    await AsyncStorage.setItem(STORAGE.settings, JSON.stringify(draftSettings));
    Alert.alert('Saved', 'Default settings updated.');
  };

  const clearHistory = () => {
    Alert.alert('Clear history?', 'This will remove all saved records.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear', style: 'destructive', onPress: async () => {
          setHistory([]);
          await AsyncStorage.removeItem(STORAGE.history);
        }
      }
    ]);
  };

  const nextGoal = data.efficiency < 60 ? 60 : data.efficiency < 80 ? 80 : data.efficiency < 90 ? 90 : 100;
  const nextPieces = data.hundredTarget * nextGoal / 100;
  const gap = Math.max(0, Math.ceil(data.hundredTarget - data.out));
  const nextGap = Math.max(0, Math.ceil(nextPieces - data.out));

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {tab === 'calculate' && (
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.hero}>
              <View style={styles.titleRow}>
                <View>
                  <Text style={styles.brandSmall}>FACTORY TOOLS</Text>
                  <Text style={styles.title}>Efficiency Calculator</Text>
                </View>
                <TouchableOpacity style={styles.roundButton} onPress={reset}><Text style={styles.roundButtonText}>↻</Text></TouchableOpacity>
              </View>

              <View style={styles.segment}>
                <TouchableOpacity style={[styles.segmentItem, mode === 'forecast' && styles.segmentActive]} onPress={() => setMode('forecast')}>
                  <Text style={[styles.segmentText, mode === 'forecast' && styles.segmentTextActive]}>↗ Forecast</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.segmentItem, mode === 'achievement' && styles.segmentActive]} onPress={() => setMode('achievement')}>
                  <Text style={[styles.segmentText, mode === 'achievement' && styles.segmentTextActive]}>✓ Achievement</Text>
                </TouchableOpacity>
              </View>

              {mode === 'achievement' ? (
                <>
                  <Gauge value={data.efficiency} />
                  <View style={styles.statsRow}>
                    <Stat value={data.hundredTarget ? fmt(Math.round(data.hundredTarget)) : '--'} label="TARGET (PCS)" />
                    <Stat value={data.availableMinutes ? fmt(data.availableMinutes) : '--'} label="AVAIL. MINS" />
                    <Stat value={data.out ? fmt(data.out) : '--'} label="ACTUAL (PCS)" />
                  </View>
                </>
              ) : (
                <View style={styles.forecastHero}>
                  <Text style={styles.forecastIcon}>↗</Text>
                  <Text style={styles.forecastTitle}>Production Forecast</Text>
                  <Text style={styles.forecastSub}>Pieces needed to hit each efficiency target</Text>
                  <View style={styles.statsRow}>
                    <Stat value={data.hundredTarget ? fmt(Math.round(data.hundredTarget)) : '--'} label="100% TARGET" />
                    <Stat value={data.availableMinutes ? fmt(data.availableMinutes) : '--'} label="AVAIL. MINS" />
                    <Stat value={data.op ? fmt(data.op) : '--'} label="OPERATORS" />
                  </View>
                </View>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>LINE DETAILS</Text>
              <Field label="LINE / SECTION NAME" value={line} onChangeText={setLine} placeholder="Optional (e.g. Line A)" keyboardType="default" wide />
              <View style={styles.twoCol}>
                <Field label="OPERATORS" value={operators} onChangeText={setOperators} placeholder="e.g. 30" suffix="ppl" />
                <Field label="WORKING HOURS" value={hours} onChangeText={setHours} placeholder="8" suffix="hrs" />
              </View>
              <Field label="SMV — STANDARD MINUTE VALUE" value={smv} onChangeText={setSmv} placeholder="15" suffix="min" wide />
              {mode === 'achievement' && (
                <>
                  <View style={styles.divider} />
                  <Text style={styles.sectionTitle}>ACTUAL PRODUCTION</Text>
                  <Field label="ACTUAL OUTPUT" value={output} onChangeText={setOutput} placeholder="Pieces produced today" suffix="pcs" wide />
                </>
              )}
            </View>

            {mode === 'achievement' ? (
              <>
                {data.efficiency > 0 && (
                  <View style={[styles.summaryCard, { borderLeftColor: ratingFor(data.efficiency).color }]}>
                    <Text style={styles.summaryTitle}>✓ Achievement Summary</Text>
                    <View style={styles.summaryBody}>
                      <View style={[styles.scoreBox, { backgroundColor: ratingFor(data.efficiency).color + '18' }]}>
                        <Text style={[styles.score, { color: ratingFor(data.efficiency).color }]}>{fmt(data.efficiency, 1)}%</Text>
                        <Text style={[styles.scoreLabel, { color: ratingFor(data.efficiency).color }]}>{ratingFor(data.efficiency).label}</Text>
                      </View>
                      <View style={{ flex: 1, gap: 10 }}>
                        <SummaryLine label="Output gap" value={`${fmt(gap)} pcs`} color={COLORS.red} />
                        <SummaryLine label="100% target" value={`${fmt(Math.round(data.hundredTarget))} pcs`} />
                        <SummaryLine label={`Next goal (${nextGoal}%)`} value={`+${fmt(nextGap)} pcs`} color={COLORS.amber} />
                      </View>
                    </View>
                  </View>
                )}
                <TouchableOpacity style={[styles.primaryButton, !data.efficiency && styles.disabled]} onPress={saveRecord} disabled={!data.efficiency}>
                  <Text style={styles.primaryButtonText}>▣  Save Record</Text>
                </TouchableOpacity>
                <Text style={styles.formula}>Efficiency = (Output × SMV) ÷ (Operators × Hours × 60) × 100</Text>
              </>
            ) : (
              <View style={styles.forecastCard}>
                <View style={styles.tableHeader}><Text style={styles.tableHead}>TARGET</Text><Text style={styles.tableHead}>PIECES NEEDED</Text><Text style={styles.tableHead}>PER HOUR</Text></View>
                {data.hundredTarget ? forecastTargets.map((target) => {
                  const pieces = Math.ceil(data.hundredTarget * target / 100);
                  const perHour = Math.ceil(pieces / data.hr);
                  const color = target < 60 ? COLORS.red : target < 80 ? COLORS.amber : target < 90 ? COLORS.teal : COLORS.green;
                  return (
                    <View key={target} style={styles.tableRow}>
                      <View style={[styles.targetBar, { backgroundColor: color }]} />
                      <Text style={[styles.targetPct, { color }]}>{target}%</Text>
                      <Text style={styles.pieces}>{fmt(pieces)} <Text style={styles.unit}>pcs</Text></Text>
                      <Text style={styles.perHour}>{fmt(perHour)}/hr</Text>
                    </View>
                  );
                }) : <Text style={styles.emptySmall}>Enter line details to generate the forecast.</Text>}
              </View>
            )}
          </ScrollView>
        )}

        {tab === 'history' && (
          <ScrollView contentContainerStyle={styles.scroll}>
            <Text style={styles.pageTitle}>History</Text>
            {history.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>◷</Text>
                <Text style={styles.emptyTitle}>No Records Yet</Text>
                <Text style={styles.emptyText}>Calculate efficiency and save records to view them here.</Text>
              </View>
            ) : history.map((item) => {
              const rating = ratingFor(item.efficiency);
              return (
                <View style={styles.historyCard} key={item.id}>
                  <View style={styles.historyTop}>
                    <View><Text style={styles.historyLine}>{item.line}</Text><Text style={styles.historyDate}>{new Date(item.date).toLocaleString()}</Text></View>
                    <Text style={[styles.historyEff, { color: rating.color }]}>{fmt(item.efficiency, 1)}%</Text>
                  </View>
                  <View style={styles.historyGrid}>
                    <Mini label="Output" value={`${fmt(item.output)} pcs`} />
                    <Mini label="Operators" value={fmt(item.operators)} />
                    <Mini label="Hours" value={fmt(item.hours, 1)} />
                    <Mini label="SMV" value={fmt(item.smv, 2)} />
                  </View>
                </View>
              );
            })}
          </ScrollView>
        )}

        {tab === 'settings' && (
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <Text style={styles.pageTitle}>Settings</Text>
            <View style={styles.card}>
              <Field label="DEFAULT WORKING HOURS" value={draftSettings.hours} onChangeText={(v) => setDraftSettings({ ...draftSettings, hours: v })} suffix="hrs" wide />
              <Field label="DEFAULT SMV (STANDARD MINUTE VALUE)" value={draftSettings.smv} onChangeText={(v) => setDraftSettings({ ...draftSettings, smv: v })} suffix="min" wide />
              <Field label="TARGET EFFICIENCY" value={draftSettings.target} onChangeText={(v) => setDraftSettings({ ...draftSettings, target: v })} suffix="%" wide />
              <TouchableOpacity style={styles.primaryButton} onPress={saveSettings}><Text style={styles.primaryButtonText}>✓  Save Defaults</Text></TouchableOpacity>
            </View>
            <Text style={styles.sectionTitleOutside}>EFFICIENCY FORMULA</Text>
            <View style={styles.infoCard}>
              <Text style={styles.infoFormula}>●  Efficiency (%) = (Output × SMV) ÷ (Operators × Hours × 60) × 100</Text>
              <View style={styles.legendRow}>
                <Legend color={COLORS.green} top="90%+" bottom="Excellent" />
                <Legend color={COLORS.teal} top="80–90%" bottom="Good" />
                <Legend color={COLORS.amber} top="60–80%" bottom="Average" />
                <Legend color={COLORS.red} top="< 60%" bottom="Poor" />
              </View>
            </View>
            <Text style={styles.sectionTitleOutside}>DATA</Text>
            <View style={styles.infoCard}>
              <Text style={styles.recordsText}>▤  {history.length} record{history.length === 1 ? '' : 's'} saved</Text>
              <TouchableOpacity style={styles.dangerButton} onPress={clearHistory}><Text style={styles.dangerText}>♲  Clear All History</Text></TouchableOpacity>
            </View>
          </ScrollView>
        )}

        <View style={styles.nav}>
          <NavItem active={tab === 'calculate'} icon="▥" label="Calculate" onPress={() => setTab('calculate')} />
          <NavItem active={tab === 'history'} icon="◷" label="History" onPress={() => setTab('history')} />
          <NavItem active={tab === 'settings'} icon="⚙" label="Settings" onPress={() => setTab('settings')} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const Stat = ({ value, label }) => <View style={styles.stat}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>;
const SummaryLine = ({ label, value, color = COLORS.text }) => <View style={styles.summaryLine}><Text style={styles.summaryKey}>{label}</Text><Text style={[styles.summaryVal, { color }]}>{value}</Text></View>;
const Mini = ({ label, value }) => <View style={styles.mini}><Text style={styles.miniLabel}>{label}</Text><Text style={styles.miniValue}>{value}</Text></View>;
const Legend = ({ color, top, bottom }) => <View style={styles.legend}><View style={[styles.legendDot, { backgroundColor: color }]} /><Text style={[styles.legendTop, { color }]}>{top}</Text><Text style={styles.legendBottom}>{bottom}</Text></View>;
const NavItem = ({ active, icon, label, onPress }) => <TouchableOpacity style={styles.navItem} onPress={onPress}><Text style={[styles.navIcon, active && { color: COLORS.blue }]}>{icon}</Text><Text style={[styles.navLabel, active && { color: COLORS.blue }]}>{label}</Text></TouchableOpacity>;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { paddingBottom: 115 },
  hero: { backgroundColor: '#073963', paddingHorizontal: 20, paddingTop: 24, paddingBottom: 28, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandSmall: { color: '#7ECDF2', fontSize: 11, letterSpacing: 2.2, fontWeight: '700' },
  title: { color: COLORS.text, fontSize: 27, fontWeight: '800', marginTop: 2 },
  roundButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF14', alignItems: 'center', justifyContent: 'center' },
  roundButtonText: { color: COLORS.text, fontSize: 30, lineHeight: 34 },
  segment: { flexDirection: 'row', backgroundColor: '#FFFFFF17', borderRadius: 16, marginTop: 24, padding: 5 },
  segmentItem: { flex: 1, paddingVertical: 13, alignItems: 'center', borderRadius: 12 },
  segmentActive: { backgroundColor: '#FFFFFF2E' },
  segmentText: { color: '#A6B8CB', fontSize: 16, fontWeight: '700' },
  segmentTextActive: { color: '#FFFFFF' },
  gaugeValue: { fontSize: 38, fontWeight: '900', marginTop: 18 },
  gaugeLabel: { color: COLORS.muted, letterSpacing: 4, fontSize: 13, marginTop: 8 },
  statsRow: { flexDirection: 'row', alignItems: 'stretch', marginTop: 12 },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4, borderRightWidth: 1, borderRightColor: '#FFFFFF22' },
  statValue: { color: COLORS.text, fontSize: 27, fontWeight: '900' },
  statLabel: { color: '#A3B1C3', fontSize: 11, letterSpacing: 1.1, marginTop: 5, textAlign: 'center' },
  forecastHero: { paddingTop: 30, alignItems: 'center' },
  forecastIcon: { color: '#3E79A8', fontSize: 48 },
  forecastTitle: { color: COLORS.text, fontSize: 28, fontWeight: '900', marginTop: 10 },
  forecastSub: { color: '#A6B4C7', fontSize: 15, marginTop: 8, marginBottom: 18, textAlign: 'center' },
  card: { backgroundColor: COLORS.panel, margin: 18, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: COLORS.border },
  sectionTitle: { color: '#A9B6C9', letterSpacing: 2.2, fontSize: 13, fontWeight: '800', marginBottom: 12 },
  sectionTitleOutside: { color: '#A9B6C9', letterSpacing: 2.2, fontSize: 13, fontWeight: '800', marginHorizontal: 22, marginTop: 6, marginBottom: 12 },
  fieldWrap: { width: '48%', marginBottom: 18 },
  fieldLabel: { color: '#AAB7CA', fontSize: 13, letterSpacing: 1.1, fontWeight: '700', marginBottom: 9 },
  inputRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#17243A', borderWidth: 1, borderColor: '#243D62', borderRadius: 15, paddingHorizontal: 14 },
  input: { flex: 1, color: COLORS.text, fontSize: 20, paddingVertical: 15 },
  suffix: { color: '#98A7BA', fontSize: 16 },
  twoCol: { flexDirection: 'row', justifyContent: 'space-between' },
  divider: { height: 1, backgroundColor: COLORS.border, marginHorizontal: -18, marginVertical: 18 },
  summaryCard: { marginHorizontal: 18, marginBottom: 16, backgroundColor: COLORS.panel, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border, borderLeftWidth: 6, overflow: 'hidden' },
  summaryTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  summaryBody: { flexDirection: 'row', gap: 16, padding: 16, alignItems: 'center' },
  scoreBox: { width: 130, paddingVertical: 20, borderRadius: 18, alignItems: 'center' },
  score: { fontSize: 32, fontWeight: '900' },
  scoreLabel: { marginTop: 8, fontSize: 12, letterSpacing: 2, fontWeight: '800' },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  summaryKey: { color: COLORS.muted, fontSize: 14 },
  summaryVal: { fontSize: 15, fontWeight: '800' },
  primaryButton: { marginHorizontal: 18, marginBottom: 16, backgroundColor: '#0C67A8', borderRadius: 18, paddingVertical: 18, alignItems: 'center' },
  primaryButtonText: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  disabled: { opacity: 0.35 },
  formula: { color: '#8E9DB1', fontSize: 13, textAlign: 'center', marginHorizontal: 35, lineHeight: 20 },
  forecastCard: { backgroundColor: COLORS.panel, margin: 18, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden' },
  tableHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  tableHead: { color: '#A4B1C4', fontSize: 11, fontWeight: '800', letterSpacing: 1.1 },
  tableRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: COLORS.border, paddingHorizontal: 18 },
  targetBar: { width: 5, height: 40, borderRadius: 3, marginRight: 12 },
  targetPct: { width: 58, fontSize: 18, fontWeight: '900' },
  pieces: { flex: 1, color: COLORS.text, fontSize: 25, fontWeight: '900' },
  unit: { color: COLORS.muted, fontSize: 14, fontWeight: '400' },
  perHour: { color: COLORS.muted, fontSize: 17, fontWeight: '800' },
  emptySmall: { color: COLORS.muted, padding: 28, textAlign: 'center' },
  pageTitle: { color: COLORS.text, fontSize: 36, fontWeight: '900', margin: 24, marginTop: 35 },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingTop: 150, paddingHorizontal: 50 },
  emptyIcon: { color: '#94A4BB', fontSize: 78 },
  emptyTitle: { color: COLORS.text, fontSize: 27, fontWeight: '800', marginTop: 25 },
  emptyText: { color: COLORS.muted, fontSize: 18, textAlign: 'center', lineHeight: 28, marginTop: 14 },
  historyCard: { backgroundColor: COLORS.panel, marginHorizontal: 18, marginBottom: 14, borderRadius: 18, padding: 17, borderWidth: 1, borderColor: COLORS.border },
  historyTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  historyLine: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  historyDate: { color: COLORS.muted, fontSize: 12, marginTop: 4 },
  historyEff: { fontSize: 28, fontWeight: '900' },
  historyGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 16, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 14 },
  mini: { width: '50%', marginBottom: 12 },
  miniLabel: { color: COLORS.muted, fontSize: 12 },
  miniValue: { color: COLORS.text, fontSize: 17, fontWeight: '700', marginTop: 3 },
  infoCard: { backgroundColor: COLORS.panel, marginHorizontal: 18, marginBottom: 18, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border, padding: 18 },
  infoFormula: { color: COLORS.text, fontSize: 17, lineHeight: 27 },
  legendRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 22, paddingTop: 18, borderTopWidth: 1, borderTopColor: COLORS.border },
  legend: { alignItems: 'center', flex: 1 },
  legendDot: { width: 11, height: 11, borderRadius: 6, marginBottom: 7 },
  legendTop: { fontSize: 13, fontWeight: '800' },
  legendBottom: { color: COLORS.muted, fontSize: 11, marginTop: 4 },
  recordsText: { color: COLORS.text, fontSize: 18, marginBottom: 18 },
  dangerButton: { borderWidth: 1, borderColor: '#F16B7A', borderRadius: 15, paddingVertical: 15, alignItems: 'center' },
  dangerText: { color: '#F16B7A', fontSize: 17, fontWeight: '800' },
  nav: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 82, flexDirection: 'row', backgroundColor: '#081321', borderTopWidth: 1, borderTopColor: '#172A45', paddingBottom: 7 },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  navIcon: { color: '#9AA9BD', fontSize: 27 },
  navLabel: { color: '#9AA9BD', fontSize: 12, marginTop: 4, fontWeight: '700' },
});

export default App;
