import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { dateLabel, measure, message } from '../lib/api';
import { useSession } from '../lib/session';
import { useResource } from '../lib/resource';
import { Button, Card, Copy, Field, Loading, Notice, useTheme } from './ui';

import type { Plan as Workout } from './PlanForm';

type ExerciseEntry = { itemIndex?: number; itemKey?: number; day: string; weightKg: number | null; repetitions?: number | null };
type RetiredExercise = { itemKey: number; name: string; loads: ExerciseEntry[] };

function entryLabel({ weightKg, repetitions }: ExerciseEntry) {
  const weight = weightKg == null ? '' : `${measure(weightKg)} kg`;
  const reps = repetitions == null ? '' : `${measure(repetitions)} ${repetitions === 1 ? 'repetição' : 'repetições'}`;
  return [weight, reps].filter(Boolean).join(' · ');
}

function ExerciseHistory({ history }: { history: ExerciseEntry[] }) {
  const { s } = useTheme();
  const [showHistory, setShowHistory] = useState(false);
  return <>
    <Button title={showHistory ? 'Ocultar histórico' : 'Ver histórico do exercício'} icon="clock" secondary onPress={() => setShowHistory(value => !value)} />
    {showHistory && <View style={s.divider}>
      {history.length ? history.map(entry => <View key={entry.day} style={s.spread}>
        <Text style={s.copy}>{dateLabel(entry.day)}</Text><Text style={[s.label, { flexShrink: 1 }]}>{entryLabel(entry)}</Text>
      </View>) : <Copy>Nenhum registro para este exercício.</Copy>}
    </View>}
  </>;
}

function ExerciseResults({ path, date, name, history, editable, itemKey, onSave }: {
  path: string; date: string; name: string; history: ExerciseEntry[]; editable: boolean; itemKey: number; onSave: () => Promise<void>;
}) {
  const { call } = useSession();
  const { s } = useTheme();
  const [weightDraft, setWeightDraft] = useState<string>();
  const [repsDraft, setRepsDraft] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const current = history.find(entry => entry.day === date);
  const last = history[0];
  const weightInput = weightDraft ?? (current?.weightKg == null ? '' : String(current.weightKg).replace('.', ','));
  const repsInput = repsDraft ?? (current?.repetitions == null ? '' : String(current.repetitions));

  async function save() {
    if (busy) return;
    const weightText = weightInput.trim();
    const repsText = repsInput.trim();
    if (!weightText && !repsText) return;
    const weightKg = weightText ? Number(weightText.replace(',', '.')) : null;
    const repetitions = repsText ? Number(repsText) : null;
    if (weightKg !== null && (!/^\d{1,4}(?:[.,]\d{1,2})?$/.test(weightText) || weightKg > 1000)) {
      setError('Informe a carga de 0 a 1.000 kg, com até duas casas decimais.');
      return;
    }
    if (repetitions !== null && (!/^\d{1,4}$/.test(repsText) || repetitions === 0)) {
      setError('Informe um número inteiro de repetições de 1 a 9.999.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const body = {
        day: date,
        itemKey,
        weightKg: weightDraft !== undefined || repetitions === null ? weightKg : undefined,
        repetitions: repsDraft !== undefined || weightKg === null ? repetitions : undefined,
      };
      const result = await call(path, { method: 'PUT', body });
      if (body.repetitions != null && result?.repetitions !== body.repetitions) {
        setError('A API precisa ser atualizada para salvar as repetições.');
        return;
      }
      await onSave();
      setWeightDraft(undefined);
      setRepsDraft(undefined);
      setSaved(true);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  }

  return <>
    {last && <Copy>Último registro: {entryLabel(last)} em {dateLabel(last.day)}</Copy>}
    {editable && <>
      <Field label={`Carga de hoje para ${name} (kg)`} keyboardType="decimal-pad" maxLength={7}
        value={weightInput} onChangeText={value => { setWeightDraft(value); setError(''); setSaved(false); }}
        placeholder="Ex.: 12,5" editable={!busy} />
      <Field label={`Repetições feitas hoje para ${name}`} keyboardType="number-pad" maxLength={4}
        value={repsInput} onChangeText={value => { setRepsDraft(value); setError(''); setSaved(false); }}
        placeholder="Ex.: 12" editable={!busy} />
      <View style={s.row}>
        <Button title={busy ? 'Salvando…' : 'Salvar registro'} secondary
          disabled={busy || (weightDraft === undefined && repsDraft === undefined) || (!weightInput.trim() && !repsInput.trim())} onPress={() => void save()} />
        {saved && <Text accessibilityLiveRegion="polite" style={s.chipText}>Registro salvo.</Text>}
      </View>
      <Notice>{error}</Notice>
    </>}
    <ExerciseHistory history={history} />
  </>;
}

function WorkoutDetails({ plan, date, canLog, children, editAction }: {
  plan: Workout; date: string; canLog: boolean; children?: ReactNode; editAction?: ReactNode;
}) {
  const { s } = useTheme();
  const path = `app/plans/${plan.id}/exercise-loads`;
  const resource = useResource<{ loads: ExerciseEntry[]; retired?: RetiredExercise[] }>(`${path}?includeRepetitions=1`);
  return <>
    {editAction}
    {plan.isFixed && <Text style={s.chipText}>TREINO FIXO</Text>}
    <Copy>Por {plan.authorName}</Copy>{!!plan.notes && <Copy>{plan.notes}</Copy>}
    {resource.loading && <Loading />}
    <Notice>{resource.error}</Notice>
    {!!resource.error && <Button title="Recarregar registros" secondary onPress={() => void resource.reload()} />}
    {plan.items.map((item, index) => <View key={item.itemKey ?? index} style={s.divider}>
      <Text style={s.label}>{index + 1}. {item.name}</Text>
      <Copy>Prescrição: {item.sets} séries · {item.reps} · descanso {item.restSeconds}s</Copy>
      {resource.data && <ExerciseResults
        key={date} name={item.name} date={date} path={`${path}/${index}`} editable={canLog} itemKey={item.itemKey ?? index}
        history={resource.data.loads.filter(load => (load.itemKey ?? load.itemIndex) === (item.itemKey ?? index))} onSave={resource.reload} />}
    </View>)}
    {!!resource.data?.retired?.length && <View style={s.divider}>
      <Text style={s.heading}>Histórico de exercícios removidos</Text>
      {resource.data.retired.map(item => <View key={item.itemKey} style={s.divider}>
        <Text style={s.label}>{item.name}</Text>
        <ExerciseHistory history={item.loads} />
      </View>)}
    </View>}
    {children}
  </>;
}

export default function WorkoutSheet({ plan, date, canLog, children, editAction }: {
  plan: Workout; date: string; canLog: boolean; children?: ReactNode; editAction?: ReactNode;
}) {
  const { s, colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  return <Card accent={plan.isFixed}>
    <Pressable accessibilityRole="button" accessibilityLabel={plan.title} aria-expanded={expanded}
      onPress={() => setExpanded(value => !value)} style={({ pressed }) => [s.spread, { minHeight: 32, opacity: pressed ? 0.65 : 1 }]}>
      <Text style={[s.heading, { flex: 1 }]}>{plan.title}</Text>
      <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.green} />
    </Pressable>
    {expanded && <WorkoutDetails key={plan.revision} plan={plan} date={date} canLog={canLog} editAction={editAction}>{children}</WorkoutDetails>}
  </Card>;
}
