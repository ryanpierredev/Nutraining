import { useState } from 'react';
import { Text, View } from 'react-native';
import { useSession } from '../lib/session';
import { useResource } from '../lib/resource';
import { ApiError, canManagePlan, dateLabel, message, today, type PlanKind } from '../lib/api';
import ClientPicker from './ClientPicker';
import { FeaturePortrait } from './FeatureArtwork';
import WorkoutSheet from './WorkoutSheet';
import PlanForm, { type Plan, type PlanDraft } from './PlanForm';
import { Button, Card, Copy, Empty, Heading, Loading, Notice, Page, confirmAction, useTheme } from './ui';
type Result = { plans: Plan[]; logs: { planId: string; itemIndex: number }[] };
export default function PlanScreen({ kind }: { kind: PlanKind }) {
  return <Page title={kind === 'workout' ? 'Treino' : 'Dieta'} subtitle={`Rotina de hoje · ${dateLabel(today())}`} illustration={<FeaturePortrait feature={kind} />}>
    <ClientPicker kind={kind}>{subject => <PlanList key={subject.id} kind={kind} target={subject.id} own={subject.own} name={subject.name} />}</ClientPicker>
  </Page>;
}
function PlanList({ kind, target, own, name }: { kind: PlanKind; target: string; own: boolean; name: string }) {
  const { user, call } = useSession();
  const { s } = useTheme();
  const workout = kind === 'workout';
  const admin = user?.role === 'admin';
  const canManage = canManagePlan(user?.role, kind);
  const date = today();
  const planPath = `app/plans?kind=${kind}&day=${date}&userId=${target}`;
  const resource = useResource<Result>(planPath);
  const [showArchived, setShowArchived] = useState(false);
  const archived = useResource<Result>(workout && showArchived ? `${planPath}&archived=1` : null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Plan>();
  const [busy, setBusy] = useState(false); const [notice, setNotice] = useState('');
  const recipient = own ? 'Este plano é para você.' : `Destinatário: ${name}.`;
  async function save(draft: PlanDraft, plan?: Plan) {
    const { title, notes, items, isFixed } = draft;
    if (plan) {
      try {
        await call(`app/plans/${plan.id}`, { method: 'PATCH', body: { title, notes, items, revision: plan.revision } });
      } catch (failure) {
        if (failure instanceof ApiError && failure.status === 409) await resource.reload();
        throw failure;
      }
    } else {
      await call('app/plans', { method: 'POST', body: { kind, userId: target, title, notes, items, isFixed } });
    }
    await resource.reload();
    setCreating(false);
    setEditing(undefined);
    setNotice(plan ? 'Alterações salvas.' : workout ? 'Treino salvo.' : 'Plano alimentar salvo.');
  }
  async function toggle(plan: Plan, itemIndex: number) {
    if (busy) return; setBusy(true); setNotice('');
    const completed = !resource.data?.logs.some(log => log.planId === plan.id && log.itemIndex === itemIndex);
    try { await call(`app/plans/${plan.id}/log`, { method: 'PUT', body: { day: date, itemIndex, completed, itemKey: plan.items[itemIndex]?.itemKey } }); await resource.reload(); }
    catch (failure) { setNotice(message(failure)); } finally { setBusy(false); }
  }
  async function archive(id: string) {
    if (busy || !canManage) return; setBusy(true); setNotice('');
    try {
      await call(`app/plans/${id}`, { method: 'DELETE' });
      await resource.reload();
      if (workout && showArchived) await archived.reload();
    }
    catch (failure) { setNotice(message(failure)); } finally { setBusy(false); }
  }
  async function setPlanFixed(plan: Plan) {
    if (busy) return;
    setBusy(true); setNotice('');
    try {
      await call(`app/plans/${plan.id}/fixed`, { method: 'PUT', body: { isFixed: !plan.isFixed } });
      await resource.reload();
    } catch (failure) { setNotice(message(failure)); } finally { setBusy(false); }
  }
  const done = (id: string, index: number) => resource.data?.logs.some(log => log.planId === id && log.itemIndex === index);
  const managedByUser = (plan: Plan) => canManage && (plan.createdBy === user?.id || admin);
  function editButton(plan: Plan) {
    return managedByUser(plan) && <Button title={workout ? 'Editar treino' : 'Editar dieta'} icon="edit-2" secondary disabled={busy || creating || !!editing}
      onPress={() => { setEditing(plan); setNotice(''); }} />;
  }
  function editingForm(plan: Plan) {
    return <PlanForm key={plan.id} kind={kind} plan={plan} recipient={recipient} canFix={admin}
      onSubmit={draft => save(draft, plan)} onClose={() => setEditing(undefined)} />;
  }
  function controls(plan: Plan) {
    const logCount = (resource.data?.logs ?? []).filter(log => log.planId === plan.id).length;
    return <>
      {!own && <Copy>{logCount} registro(s) do aluno hoje.</Copy>}
      {admin && <Button title={plan.isFixed ? 'Desafixar plano' : workout ? 'Fixar este treino' : 'Fixar esta dieta'} secondary icon="bookmark" disabled={busy} onPress={() => void setPlanFixed(plan)} />}
      {managedByUser(plan) && <Button title="Arquivar plano" secondary disabled={busy} onPress={() => confirmAction('Arquivar plano?', plan.title + ' sairá da lista de planos ativos.', 'Arquivar', () => void archive(plan.id))} />}
    </>;
  }
  const newPlanLabel = workout ? '+ Criar treino' : '+ Criar plano alimentar';
  const emptyDetail = canManage
    ? own ? 'Crie um plano para começar.' : `Crie o primeiro plano de ${name}.`
    : `Quando um ${workout ? 'personal' : 'nutricionista'} ou administrador cadastrar um plano para você, ele aparecerá aqui.`;
  return <>
    {canManage && !creating && <Button title={newPlanLabel} secondary disabled={busy || !!editing} onPress={() => { setCreating(true); setNotice(''); }} />}
    {canManage && creating && <PlanForm kind={kind} recipient={recipient} canFix={admin} onSubmit={save} onClose={() => setCreating(false)} />}
    <Notice>{notice}</Notice>
    {resource.loading && <Loading />}<Notice>{resource.error}</Notice>
    {!!resource.error && <Button title="Tentar novamente" secondary onPress={() => void resource.reload()} />}
    {!resource.loading && resource.data?.plans.length === 0 && <Empty title={workout ? 'Nenhum treino cadastrado' : 'Nenhum plano alimentar cadastrado'} detail={emptyDetail} />}
    {workout ? <>
      {resource.data?.plans.map(plan => editing?.id === plan.id ? editingForm(editing) : <WorkoutSheet key={plan.id} plan={plan} date={date} canLog={own} editAction={editButton(plan)}>
        {own && <Button title={done(plan.id, -1) ? '✓ Treino concluído hoje · desfazer' : 'Concluir treino de hoje'} secondary={!!done(plan.id, -1)} disabled={busy} onPress={() => void toggle(plan, -1)} />}
        {controls(plan)}
      </WorkoutSheet>)}
      <Button title={showArchived ? 'Ocultar treinos arquivados' : 'Ver treinos arquivados'} secondary onPress={() => setShowArchived(value => !value)} />
      {showArchived && <>
        {archived.loading && <Loading />}<Notice>{archived.error}</Notice>
        {!!archived.error && <Button title="Recarregar treinos arquivados" secondary onPress={() => void archived.reload()} />}
        {archived.data?.plans.length === 0 && <Copy>Nenhum treino arquivado.</Copy>}
        {archived.data?.plans.map(plan => <WorkoutSheet key={plan.id} plan={plan} date={date} canLog={false} />)}
      </>}
    </> : resource.data?.plans.map(plan => editing?.id === plan.id ? editingForm(editing) : <Card key={plan.id} accent={plan.isFixed}>
      <View style={s.row}>{plan.isFixed && <View style={s.chip}><Text style={s.chipText}>DIETA FIXA</Text></View>}<Text style={s.chipText}>{plan.items.length} REFEIÇÕES</Text></View>
      <Heading>{plan.title}</Heading>{editButton(plan)}<Copy>Por {plan.authorName}</Copy>{!!plan.notes && <Copy>{plan.notes}</Copy>}
      {plan.items.map((item, index) => <View key={item.itemKey ?? index} style={s.divider}>
        <Text style={s.label}>{item.time} · {item.name}</Text>
        <Copy>{item.foods}</Copy>
        {own && <Button title={done(plan.id, index) ? '✓ Refeição registrada · desfazer' : 'Registrar refeição de hoje'} secondary={!!done(plan.id, index)} disabled={busy} onPress={() => void toggle(plan, index)} />}
      </View>)}
      {controls(plan)}
    </Card>)}
  </>;
}
