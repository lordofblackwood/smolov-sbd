import { useState } from "react";
import type { LoggedSet, Workout } from "../domain/types";
import {
  formatDate,
  LIFT_LABELS,
  workoutSummary,
  todayDate,
} from "../domain/program";
import { weightText } from "../ui";
import { Icon } from "../components/Icon";
const sequenceLabel = (id?: string) => {
  const match = /^cycle-([12]):week-([123]):session-([1-6])$/.exec(id ?? "");
  return match ? `Cycle ${match[1]} · Week ${match[2]} · Workout ${match[3]}` : id?.startsWith("calibration:") ? "Initial calibration" : null;
};
export function History({
  workouts,
  onOpen,
  onRetry,
  onProgram,
  syncStatus,
  canEdit = true,
}: {
  workouts: Workout[];
  onOpen: (id: string) => void;
  onRetry: () => void;
  onProgram: () => void;
  syncStatus: string;
  canEdit?: boolean;
}) {
  const [outcome, setOutcome] = useState<LoggedSet["outcome"] | "all">("all");
  const sorted = [...workouts].sort((a, b) =>
    b.startedAt.localeCompare(a.startedAt),
  );
  const visible = outcome === "all" ? sorted : sorted.filter(w =>
    w.sets.some(set => set.outcome === outcome),
  );
  return (
    <>
      <div className="section-heading">
        <h1>Training history</h1>
        {workouts.length > 0 ? (
          <button
            className="icon-button"
            aria-label="Retry pending sync"
            title="Check and sync saved workouts"
            disabled={!canEdit}
            onClick={onRetry}
          >
            <Icon name="sync" />
          </button>
        ) : null}
      </div>
      <p className="subtitle">
        Your actual work, saved with its original targets.
      </p>
      {syncStatus ? <p role="status" className="muted small">{syncStatus}</p> : null}
      {sorted.length > 0 && (
        <label className="filter-label">Logged set outcome
          <select value={outcome} onChange={e => setOutcome(e.target.value as typeof outcome)}>
            <option value="all">All workouts and sets</option>
            <option value="failed">Failed sets</option>
            <option value="skipped">Skipped sets</option>
            <option value="complete">Completed sets</option>
          </select>
        </label>
      )}
      {!sorted.length ? (
        <section className="panel empty">
          <Icon name="history" size={36} />
          <h2>Your first session starts here.</h2>
          <p>
            Logged workouts will appear here. No example sessions are added.
          </p>
          <button className="secondary" onClick={onProgram}>
            View program
          </button>
        </section>
      ) : !visible.length ? (
        <p role="status">No logged sets match this outcome.</p>
      ) : (
        visible.map((w) => {
          const byTarget = new Map(w.sets.map(set => [set.targetId, set]));
          const targets = outcome === "all" ? w.targets :
            w.targets.filter(target => byTarget.get(target.id)?.outcome === outcome);
          const s = workoutSummary(w);
          return (
            <section className="panel history-session" key={w.id}>
              <div className="section-heading">
                <div>
                  <h2>
                    {formatDate(todayDate(new Date(w.startedAt)), {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </h2>
                  <p className="muted small">
                    {new Date(w.startedAt).toLocaleTimeString("en-US", {
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone: "America/New_York",
                    })}{" "}
                    · New York
                    {!w.programSessionId && todayDate(new Date(w.startedAt)) !== w.date
                      ? ` · Scheduled ${formatDate(w.date, { month: "short", day: "numeric" })}`
                      : ""}
                  </p>
                </div>
                <span className={"status " + w.status}>{w.status}</span>
              </div>
              {sequenceLabel(w.programSessionId) ? <p className="muted small">{sequenceLabel(w.programSessionId)}</p> : null}
              <p>
                {s.completedSets} complete · {s.failedSets} failed ·{" "}
                {s.skippedSets} skipped
                {s.remainingSets ? ` · ${s.remainingSets} unlogged` : ""}
              </p>
              <p className="muted">
                {s.completedReps} completed reps · {s.actualReps} performed reps
              </p>
              <details key={outcome} open={outcome !== "all" || undefined}>
                <summary>
                  {outcome === "all" ? `Planned vs performed · ${s.loggedSets}/${s.plannedSets}` :
                    `${targets.length} matching ${targets.length === 1 ? "set" : "sets"}`}
                </summary>
                <div className="history-sets">
                  {targets.map((t) => {
                    const actual = byTarget.get(t.id);
                    return (
                      <div key={t.id}>
                        <strong>
                          {LIFT_LABELS[t.lift]}{" "}
                          {t.kind === "warmup" ? "warm-up " : ""}#{t.setNumber}
                        </strong>
                        <span className="muted">
                          Target: {weightText(t.weight)} {t.unit} × {t.reps}
                          {t.rpeTarget ? ` · RPE ${t.rpeTarget}` : ""}
                        </span>
                        <span>
                          {actual
                            ? actual.outcome === "skipped"
                              ? "Skipped · 0 reps"
                              : `${weightText(actual.weight)} ${actual.unit} × ${actual.reps} · ${actual.outcome}${actual.rpe !== undefined ? ` · RPE ${actual.rpe}` : ""}`
                            : "Unlogged · no performed reps"}
                        </span>
                        {actual?.notes || actual?.pain ? (
                          <small>
                            {actual.pain ? "Pain / discomfort · " : ""}
                            {actual.notes}
                          </small>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </details>
              {w.notes ? <p className="small">{w.notes}</p> : null}
              <div className="history-sync">
                <Icon name="link" size={18} />
                <span className={"status " + w.sync.status}>
                  {w.sync.status === "needs-attention"
                    ? "Sync needs attention"
                    : w.sync.status === "local"
                      ? "Saved locally"
                      : w.sync.status}
                </span>
              </div>
              {w.sync.error ? (
                <p className="muted small">{w.sync.error}</p>
              ) : null}
              <button className="secondary full" disabled={!canEdit} onClick={() => onOpen(w.id)}>
                {w.status === "active"
                  ? "Resume workout"
                  : "Review / correct sets"}
                <Icon name="arrow" />
              </button>
            </section>
          );
        })
      )}
    </>
  );
}
