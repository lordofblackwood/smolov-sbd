import { useState } from "react";
import type { Lift, Settings, WeekFeeling, WeekReview } from "../domain/types";
import { calculateWorkingWeight, LIFTS, LIFT_LABELS } from "../domain/program";
import { createWeekReview, WEEK_FEELING_ADJUSTMENTS, type TrainingSession, type TrainingStep } from "../domain/sequence";
import { weightText } from "../ui";
import { Icon } from "./Icon";

const labels: Record<WeekFeeling, string> = { easy: "Easy · +15 lb", good: "Good · +10 lb", decent: "Decent · +5 lb", ok: "OK · no change", hard: "Hard · −5 lb" };
const offsetText = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value)} lb`;

export function WeekCheckIn({ weekId, session, previousOffsetsLb, previousWeek, sessions, settings, onConfirm, onProgram }: {
  weekId: string;
  session: TrainingSession;
  previousOffsetsLb: Record<Lift, number>;
  previousWeek: Extract<TrainingStep, { kind: "review" }>["previousWeek"];
  sessions: readonly TrainingSession[];
  settings: Settings;
  onConfirm: (review: WeekReview) => void;
  onProgram: () => void;
}) {
  const [feelings, setFeelings] = useState<Partial<Record<Lift, WeekFeeling>>>({});
  const [error, setError] = useState("");
  const hasAllFeelings = LIFTS.every(lift => Boolean(feelings[lift]));
  const weekPreview = sessions.filter(item => item.weekId === weekId).map(item => ({
    number: item.sessionNumber,
    blocks: item.blocks.filter(block => block.percent !== undefined).map(block => {
      const feeling = feelings[block.lift];
      const beforeOffset = previousOffsetsLb[block.lift];
      const before = calculateWorkingWeight({ ...block, offsetLb: beforeOffset }, settings);
      const after = feeling ? calculateWorkingWeight({
        ...block, offsetLb: beforeOffset + WEEK_FEELING_ADJUSTMENTS[feeling],
      }, settings) : null;
      return { block, before, after };
    }),
  }));
  const allBlocks = weekPreview.flatMap(item => item.blocks);
  const invalidLifts = hasAllFeelings ? LIFTS.filter(lift => allBlocks.some(
    ({ block, after }) => block.lift === lift && after !== null && after <= 0,
  )) : [];
  const ready = hasAllFeelings && !invalidLifts.length;
  return (
    <>
      <section className="training-heading"><div><h1>How did last week feel?</h1><span className="phase-tag volume-1">Cycle {session.cycle} · Week {session.week}</span></div></section>
      <p className="subtitle">Choose for each lift before starting the new week.</p>
      <section className="panel week-check-in">
        {LIFTS.map(lift => {
          const recap = previousWeek[lift];
          const feeling = feelings[lift];
          const beforeOffset = previousOffsetsLb[lift];
          const afterOffset = beforeOffset + (feeling ? WEEK_FEELING_ADJUSTMENTS[feeling] : 0);
          const first = allBlocks.find(({ block }) => block.lift === lift);
          return (
            <div className="week-lift" key={lift}>
              <label>{LIFT_LABELS[lift]} last week<select value={feeling ?? ""} onChange={e => setFeelings(current => ({ ...current, [lift]: e.target.value as WeekFeeling }))}>
                <option value="" disabled>Choose how it felt</option>
                {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></label>
              <p className="muted small">
                Last week: {recap.performedReps} working reps logged · {recap.plannedReps} planned.
                {recap.extraReps > 0 && ` Completed sets included ${recap.extraReps} extra ${recap.extraReps === 1 ? "rep" : "reps"}.`}
                {recap.failedSets > 0 && ` ${recap.failedSets} failed ${recap.failedSets === 1 ? "set" : "sets"}.`}
              </p>
              <div className="week-adjustment" aria-live="polite"><span>Weekly offset</span><strong>{offsetText(beforeOffset)} → {feeling ? offsetText(afterOffset) : "Choose above"}</strong></div>
              {first && feeling ? <p className="muted small">First {LIFT_LABELS[lift].toLowerCase()} prescription ({first.block.percent}% TM): {weightText(first.before)} → {weightText(first.after)} {settings.unit}</p> : null}
            </div>
          );
        })}
        <details className="week-preview">
          <summary>Preview all {weekPreview.length} workouts</summary>
          {weekPreview.map(item => (
            <div key={item.number} className="week-preview-session">
              <h3>Workout {item.number}</h3>
              {item.blocks.map(({ block, after }) => (
                <p key={block.id}>
                  {LIFT_LABELS[block.lift]} · {block.sets} × {block.reps} · {after === null
                    ? (feelings[block.lift] ? "Training max needed" : "Choose a feeling above")
                    : after <= 0 ? "Adjust this lift’s selection" : `${weightText(after)} ${settings.unit}`}
                </p>
              ))}
            </div>
          ))}
        </details>
        <p className="muted small preview-note">Adjustments are in pounds, accumulate from the previous week, and apply before your usual plate rounding. Kilogram targets use the converted adjustment. Your confirmed training maxes stay in place.</p>
        {invalidLifts.length ? <p className="error" role="alert">This adjustment leaves no positive {invalidLifts.map(lift => LIFT_LABELS[lift].toLowerCase()).join(" or ")} target. Choose a smaller reduction or review your training max in Settings.</p> : null}
        {settings.unit === "lb" ? <p className="muted small preview-note">Pound targets have a 45 lb empty-bar minimum.</p> : null}
        {error ? <p className="error" role="alert">{error}</p> : null}
        <button className="primary full" disabled={!ready} onClick={() => {
          if (!ready) { setError("Choose how each lift felt."); return; }
          try { onConfirm(createWeekReview(weekId, feelings as Record<Lift, WeekFeeling>, previousOffsetsLb)); } catch (e) { setError((e as Error).message); }
        }}>Confirm week adjustments <Icon name="arrow" /></button>
      </section>
      <button className="text-button" onClick={onProgram}>View full program</button>
    </>
  );
}
