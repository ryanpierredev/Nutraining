import { useRef, useState } from 'react';
import { View } from 'react-native';
import { message, type PlanKind } from '../lib/api';
import { Button, Card, Choice, Copy, Field, Heading, Notice, useTheme } from './ui';

export type PlanItem = { itemKey: number; name: string; sets?: number; reps?: string; restSeconds?: number; time?: string; foods?: string };
export type Plan = {
  id: string; createdBy: string; isFixed: boolean; title: string; notes: string; authorName: string;
  revision: number; items: PlanItem[];
};
type ItemDraft = {
  localId: number; itemKey?: number; name: string; sets: string; reps: string; restSeconds: string; time: string; foods: string;
};
export type PlanDraft = { title: string; notes: string; isFixed: boolean; items: (Omit<PlanItem, 'itemKey'> & { itemKey?: number })[] };
const blankItem = (localId: number): ItemDraft => ({
  localId, name: '', sets: '3', reps: '10 a 12', restSeconds: '60', time: '08:00', foods: '',
});

export default function PlanForm({ kind, plan, recipient, canFix, onSubmit, onClose }: {
  kind: PlanKind; plan?: Plan; recipient: string; canFix: boolean; onClose: () => void;
  onSubmit: (draft: PlanDraft) => Promise<void>;
}) {
  const { s } = useTheme();
  const workout = kind === 'workout';
  const fixedLabel = workout ? 'Treino fixo' : 'Dieta fixa';
  const [title, setTitle] = useState(plan?.title ?? '');
  const [notes, setNotes] = useState(plan?.notes ?? '');
  const [fixed, setFixed] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [items, setItems] = useState<ItemDraft[]>(() => plan ? plan.items.map((item, index) => ({
    ...blankItem(index), itemKey: item.itemKey, name: item.name,
    sets: item.sets === undefined ? '' : String(item.sets),
    reps: item.reps ?? '', restSeconds: item.restSeconds === undefined ? '' : String(item.restSeconds),
    time: item.time ?? '', foods: item.foods ?? '',
  })) : [blankItem(0)]);
  const nextId = useRef(items.length);
  function change(localId: number, field: 'name' | 'sets' | 'reps' | 'restSeconds' | 'time' | 'foods', value: string) {
    setItems(previous => previous.map(item => item.localId === localId ? { ...item, [field]: value } : item));
  }
  function addItem() {
    const item = blankItem(nextId.current++);
    setItems(previous => [...previous, item]);
  }
  async function save() {
    if (busy) return;
    if (title.trim().length < 2 || items.some(item => item.name.trim().length < 2 || (workout ? !item.reps.trim() : item.foods.trim().length < 2))) {
      setError('Preencha o título e os dados de todos os itens.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSubmit({ title, notes, isFixed: canFix && fixed, items: items.map(item => {
        const identity = { itemKey: item.itemKey, name: item.name };
        return workout
          ? { ...identity, sets: Number(item.sets), reps: item.reps, restSeconds: Number(item.restSeconds) }
          : { ...identity, time: item.time, foods: item.foods };
      }) });
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  }

  return <Card>
    <Heading>{plan ? (workout ? 'Editar treino' : 'Editar dieta') : (workout ? 'Novo treino' : 'Novo plano alimentar')}</Heading>
    <Copy>{recipient}</Copy>
    {plan && workout && <Copy>Para substituir um exercício por outro, remova o antigo e adicione o novo. As cargas antigas ficam no histórico.</Copy>}
    {!plan && canFix && <>
      <View style={s.row}>
        <Choice title={fixedLabel} selected={fixed} onPress={() => setFixed(true)} disabled={busy} />
        <Choice title="Plano adicional" selected={!fixed} onPress={() => setFixed(false)} disabled={busy} />
      </View>
      {fixed && <Copy>Fica em destaque todos os dias até você trocar. O plano anterior continua disponível.</Copy>}
    </>}
    <Field label="Título" value={title} onChangeText={setTitle} maxLength={100} editable={!busy} placeholder={workout ? 'Ex.: Treino A · membros superiores' : 'Ex.: Rotina da semana'} />
    <Field label="Orientações (opcional)" value={notes} onChangeText={setNotes} maxLength={2000} multiline editable={!busy} />
    {items.map((item, index) => <View key={item.localId} style={s.divider}>
      <Heading>{workout ? 'Exercício' : 'Refeição'} {index + 1}</Heading>
      <Field label={workout ? 'Nome do exercício' : 'Nome da refeição'} value={item.name} onChangeText={v => change(item.localId, 'name', v)} maxLength={100} editable={!busy} />
      {workout ? <>
        <Field label="Séries (1 a 20)" value={item.sets} onChangeText={v => change(item.localId, 'sets', v)} keyboardType="number-pad" maxLength={2} editable={!busy} />
        <Field label="Repetições ou duração" value={item.reps} onChangeText={v => change(item.localId, 'reps', v)} maxLength={40} editable={!busy} />
        <Field label="Descanso em segundos (0 a 600)" value={item.restSeconds} onChangeText={v => change(item.localId, 'restSeconds', v)} keyboardType="number-pad" maxLength={3} editable={!busy} />
      </> : <>
        <Field label="Horário (HH:MM)" value={item.time} onChangeText={v => change(item.localId, 'time', v)} maxLength={5} editable={!busy} />
        <Field label="Alimentos e porções" value={item.foods} onChangeText={v => change(item.localId, 'foods', v)} maxLength={1000} multiline editable={!busy} placeholder="Descreva a refeição e as quantidades." />
      </>}
      {items.length > 1 && <Button title={`Remover item ${index + 1}`} secondary disabled={busy} onPress={() => setItems(previous => previous.filter(value => value.localId !== item.localId))} />}
    </View>)}
    <Button title={workout ? '+ Adicionar exercício' : '+ Adicionar refeição'} secondary disabled={busy || items.length >= 30} onPress={addItem} />
    <Notice>{error}</Notice>
    <Button title={busy ? 'Salvando...' : plan ? 'Salvar alterações' : 'Salvar plano'} disabled={busy} onPress={() => void save()} />
    <Button title="Cancelar" secondary disabled={busy} onPress={onClose} />
  </Card>;
}
