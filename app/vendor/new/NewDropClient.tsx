"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Field } from "@/components/Field";
import { MountGate } from "@/components/MountGate";
import {
  CATEGORY_LABEL,
  DAY,
  MAX_TIERS,
  PLATFORM_FEE_LABEL,
  formatCents,
  parseDollars,
  parsePacificLocal,
  toPacificLocal,
  type Category,
  type DraftField,
  type DraftPreview,
  type DropDraft,
  type FieldErrors,
  type MoneyStatement,
} from "@/lib/hallway";
import type { Hallway } from "@/lib/useHallway";
import { plural } from "../plural";
import styles from "../vendor.module.css";

// M3 owner: Agent C.
export default function NewDropClient() {
  return <MountGate>{(h) => <NewDropForm h={h} />}</MountGate>;
}

interface TierRow {
  key: number;
  units: string;
  price: string;
}

interface FormState {
  buildingId: string;
  title: string;
  description: string;
  category: Category;
  regular: string;
  tiers: TierRow[];
  maxUnits: string;
  closesAt: string;
  serviceStart: string;
  serviceEnd: string;
  slotMinutes: string;
  crews: string;
}

const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

/** Form order, for focusing the first invalid field after a failed submit. */
const FIELD_ORDER: DraftField[] = [
  "buildingId",
  "title",
  "description",
  "category",
  "regularPriceCents",
  "tiers",
  "maxUnits",
  "closesAt",
  "service",
];
/** Group fields have no single input with the field's id; focus their first input. */
const FOCUS_TARGET: Partial<Record<DraftField, string>> = { tiers: "tier-0-units", service: "serviceStart" };

/** "YYYY-MM-DD" part of a datetime-local value. */
const datePart = (local: string) => local.slice(0, 10);

function initialState(h: Hallway): FormState {
  const buildings = h.vendor.buildings();
  const calloway = buildings.find((b) => b.slug === "calloway") ?? buildings[0];
  // Deadline: three days out at 8:00 PM Pacific. Service: the next day, 9 to 5.
  const closesAt = `${datePart(toPacificLocal(h.now + 3 * DAY))}T20:00`;
  const closesMs = parsePacificLocal(closesAt) ?? h.now + 3 * DAY;
  const serviceDay = datePart(toPacificLocal(closesMs + DAY));
  return {
    buildingId: calloway?.id ?? "",
    title: "Deep clean for your apartment",
    description:
      "A two-person crew for about two hours: kitchen, bathrooms, floors and baseboards. Studios through two-bedrooms.",
    category: "cleaning",
    regular: "125",
    tiers: [
      { key: 1, units: "8", price: "109" },
      { key: 2, units: "15", price: "89" },
      { key: 3, units: "25", price: "79" },
    ],
    maxUnits: "30",
    closesAt,
    serviceStart: `${serviceDay}T09:00`,
    serviceEnd: `${serviceDay}T17:00`,
    slotMinutes: "120",
    crews: "8",
  };
}

/** Whole numbers typed by the vendor; blank or junk becomes NaN so validation reports it. */
const int = (s: string) => (s.trim() === "" ? Number.NaN : Number(s));
const dollars = (s: string) => parseDollars(s) ?? Number.NaN;
const when = (s: string) => parsePacificLocal(s) ?? Number.NaN;

function toDraft(f: FormState): DropDraft {
  return {
    buildingId: f.buildingId,
    title: f.title,
    description: f.description,
    category: f.category,
    regularPriceCents: dollars(f.regular),
    tiers: f.tiers.map((t) => ({ minUnits: int(t.units), priceCents: dollars(t.price) })),
    maxUnits: int(f.maxUnits),
    closesAt: when(f.closesAt),
    service: {
      startsAt: when(f.serviceStart),
      endsAt: when(f.serviceEnd),
      slotMinutes: int(f.slotMinutes),
      crews: int(f.crews),
    },
  };
}

/**
 * Matches the error markup of <Field>, for groups of inputs (tiers, service day). The live region
 * stays mounted so screen readers announce the message when it appears.
 */
function GroupError({ name, error }: { name: DraftField; error?: string }) {
  return (
    <div aria-live="polite">
      {error && (
        <span className="field-error" id={`${name}-error`} data-testid={`field-error-${name}`}>
          {error}
        </span>
      )}
    </div>
  );
}

function NewDropForm({ h }: { h: Hallway }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() => initialState(h));
  const [touched, setTouched] = useState<Partial<Record<DraftField, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createErrors, setCreateErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  const buildings = h.vendor.buildings();
  const building = buildings.find((b) => b.id === form.buildingId);
  const draft = toDraft(form);
  const preview = h.vendor.preview(draft);
  const errors: FieldErrors = { ...createErrors, ...preview.errors };
  const shown = (f: DraftField) => (submitted || touched[f] ? errors[f] : undefined);
  const touch = (f: DraftField) => () => setTouched((t) => (t[f] ? t : { ...t, [f]: true }));
  const invalid = (f: DraftField) => (shown(f) ? true : undefined);
  const describedBy = (f: DraftField) => (shown(f) ? `${f}-error` : undefined);

  const update = (patch: Partial<FormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setFormError(null);
    setCreateErrors({});
  };
  const updateTier = (key: number, patch: Partial<TierRow>) =>
    update({ tiers: form.tiers.map((t) => (t.key === key ? { ...t, ...patch } : t)) });
  const addTier = () => {
    if (form.tiers.length >= MAX_TIERS) return;
    const key = Math.max(0, ...form.tiers.map((t) => t.key)) + 1;
    update({ tiers: [...form.tiers, { key, units: "", price: "" }] });
  };
  const removeTier = (key: number) => {
    if (form.tiers.length <= 1) return;
    update({ tiers: form.tiers.filter((t) => t.key !== key) });
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setSubmitted(true);
    const r = h.vendor.create(draft);
    if (r.ok) {
      // The drop exists now; a second click must not post it twice while we navigate.
      setBusy(true);
      router.push(`/vendor/d/${r.dropId}`);
      return;
    }
    setCreateErrors(r.fields);
    setFormError(r.error);
    const first = FIELD_ORDER.find((f) => r.fields[f]);
    if (first) document.getElementById(FOCUS_TARGET[first] ?? first)?.focus();
  };

  return (
    <div className="wrap page stack">
      <p className="small">
        <Link href="/vendor">← Your drops</Link>
      </p>
      <header>
        <h1>Post a drop</h1>
        <p className="lede">
          Pick one building, set your regular price and a ladder of group prices. The property manager approves it, then
          residents join with a card hold. If the goal isn&apos;t reached by the deadline, nobody pays.
        </p>
      </header>

      <div className={styles.formLayout}>
        <form className="card stack" onSubmit={onSubmit} noValidate aria-label="New drop">
          <Field name="buildingId" label="Building" error={shown("buildingId")}>
            <select
              id="buildingId"
              className="select"
              value={form.buildingId}
              onChange={(e) => update({ buildingId: e.target.value })}
              onBlur={touch("buildingId")}
            >
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}, {b.city} ({b.units} units)
                </option>
              ))}
            </select>
          </Field>

          <Field name="title" label="Title" hint="What residents see first. 3 to 80 characters." error={shown("title")}>
            <input
              id="title"
              className="input"
              value={form.title}
              onChange={(e) => update({ title: e.target.value })}
              onBlur={touch("title")}
            />
          </Field>

          <Field name="description" label="What's included" hint="Optional, up to 400 characters." error={shown("description")}>
            <textarea
              id="description"
              className="textarea"
              value={form.description}
              onChange={(e) => update({ description: e.target.value })}
              onBlur={touch("description")}
            />
          </Field>

          <div className={styles.two}>
            <Field name="category" label="Category" error={shown("category")}>
              <select
                id="category"
                className="select"
                value={form.category}
                onChange={(e) => update({ category: e.target.value as Category })}
                onBlur={touch("category")}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABEL[c]}
                  </option>
                ))}
              </select>
            </Field>
            <Field name="regularPriceCents" label="Regular price ($)" hint="What one unit pays you today." error={shown("regularPriceCents")}>
              <input
                id="regularPriceCents"
                className="input"
                inputMode="decimal"
                value={form.regular}
                onChange={(e) => update({ regular: e.target.value })}
                onBlur={touch("regularPriceCents")}
              />
            </Field>
          </div>

          <fieldset className={`${styles.fieldset} stack-sm`} aria-describedby={describedBy("tiers") ?? "tiers-hint"}>
            <legend>Price tiers</legend>
            <p className="field-hint" id="tiers-hint" style={{ margin: 0 }}>
              The first tier is the goal. Each tier needs more units and a lower price than the one before, and every price
              must be below your regular price. Up to {MAX_TIERS} tiers.
            </p>
            {form.tiers.map((t, i) => (
              <div key={t.key} className={styles.tierRow}>
                <div className="field">
                  <label htmlFor={`tier-${i}-units`}>Tier {i + 1} units</label>
                  <input
                    id={`tier-${i}-units`}
                    className="input"
                    inputMode="numeric"
                    value={t.units}
                    aria-invalid={invalid("tiers")}
                    onChange={(e) => updateTier(t.key, { units: e.target.value })}
                    aria-describedby={describedBy("tiers") ?? "tiers-hint"}
                    onBlur={touch("tiers")}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`tier-${i}-price`}>Tier {i + 1} price ($)</label>
                  <input
                    id={`tier-${i}-price`}
                    className="input"
                    inputMode="decimal"
                    value={t.price}
                    aria-invalid={invalid("tiers")}
                    onChange={(e) => updateTier(t.key, { price: e.target.value })}
                    aria-describedby={describedBy("tiers") ?? "tiers-hint"}
                    onBlur={touch("tiers")}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => removeTier(t.key)}
                  disabled={form.tiers.length <= 1}
                  aria-label={`Remove tier ${i + 1}`}
                >
                  Remove
                </button>
              </div>
            ))}
            <div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addTier} disabled={form.tiers.length >= MAX_TIERS}>
                Add a tier
              </button>
            </div>
            <GroupError name="tiers" error={shown("tiers")} />
          </fieldset>

          <div className={styles.two}>
            <Field
              name="maxUnits"
              label="Capacity (units)"
              hint={building ? `The most units you can serve. ${building.name} has ${building.units}.` : "The most units you can serve."}
              error={shown("maxUnits")}
            >
              <input
                id="maxUnits"
                className="input"
                inputMode="numeric"
                value={form.maxUnits}
                onChange={(e) => update({ maxUnits: e.target.value })}
                onBlur={touch("maxUnits")}
              />
            </Field>
            <Field name="closesAt" label="Deadline (Pacific time)" hint="At least an hour away and at most 7 days out." error={shown("closesAt")}>
              <input
                id="closesAt"
                type="datetime-local"
                className="input"
                value={form.closesAt}
                onChange={(e) => update({ closesAt: e.target.value })}
                onBlur={touch("closesAt")}
              />
            </Field>
          </div>

          <fieldset className={`${styles.fieldset} stack-sm`} aria-describedby={describedBy("service") ?? "service-hint"}>
            <legend>Service day</legend>
            <p className="field-hint" id="service-hint" style={{ margin: 0 }}>
              One day, 12 hours or less, starting after the deadline. Your crews need to fit every unit at full capacity.
            </p>
            <div className={styles.two}>
              <Field name="serviceStart" label="Starts (Pacific time)">
                <input
                  id="serviceStart"
                  type="datetime-local"
                  className="input"
                  value={form.serviceStart}
                  aria-invalid={invalid("service")}
                  onChange={(e) => update({ serviceStart: e.target.value })}
                  aria-describedby={describedBy("service") ?? "service-hint"}
                  onBlur={touch("service")}
                />
              </Field>
              <Field name="serviceEnd" label="Ends (Pacific time)">
                <input
                  id="serviceEnd"
                  type="datetime-local"
                  className="input"
                  value={form.serviceEnd}
                  aria-invalid={invalid("service")}
                  onChange={(e) => update({ serviceEnd: e.target.value })}
                  aria-describedby={describedBy("service") ?? "service-hint"}
                  onBlur={touch("service")}
                />
              </Field>
              <Field name="slotMinutes" label="Minutes per unit">
                <input
                  id="slotMinutes"
                  className="input"
                  inputMode="numeric"
                  value={form.slotMinutes}
                  aria-invalid={invalid("service")}
                  onChange={(e) => update({ slotMinutes: e.target.value })}
                  aria-describedby={describedBy("service") ?? "service-hint"}
                  onBlur={touch("service")}
                />
              </Field>
              <Field name="crews" label="Crews">
                <input
                  id="crews"
                  className="input"
                  inputMode="numeric"
                  value={form.crews}
                  aria-invalid={invalid("service")}
                  onChange={(e) => update({ crews: e.target.value })}
                  aria-describedby={describedBy("service") ?? "service-hint"}
                  onBlur={touch("service")}
                />
              </Field>
            </div>
            <GroupError name="service" error={shown("service")} />
          </fieldset>

          <div aria-live="polite">
            {formError && (
              <p className="callout callout-bad" data-testid="create-error" style={{ margin: 0 }}>
                {formError}
              </p>
            )}
          </div>

          <div className="row">
            <button
              type="submit"
              className="btn btn-primary"
              data-testid="create-submit"
              disabled={busy}
              // Keep focus where it is on mousedown: otherwise the field's blur reveals its error,
              // the layout shifts, and the click lands below the button and never submits.
              onMouseDown={(e) => e.preventDefault()}
            >
              {busy ? "Sending…" : "Send to the property manager"}
            </button>
            <span className="muted small">It stays hidden from residents until the manager approves it.</span>
          </div>
        </form>

        <PreviewPanel preview={preview} />
      </div>
    </div>
  );
}

function StatementLine({ s }: { s: MoneyStatement }) {
  return (
    <p>
      Gross {formatCents(s.grossCents)}, Hallway fee {formatCents(s.feeCents)}, you receive <strong>{formatCents(s.payoutCents)}</strong>.
    </p>
  );
}

/**
 * What the vendor would earn at each tier threshold, one unit short of each higher tier (the
 * revenue cliff), and at capacity. Every number and the cliff flag come from h.vendor.preview.
 */
function PreviewPanel({ preview }: { preview: DraftPreview }) {
  const { atTiers, atCapacity, belowTiers } = preview;
  return (
    <aside className={`card stack-sm ${styles.preview}`} aria-labelledby="preview-title" data-testid="draft-preview">
      <h2 id="preview-title">What you&apos;d earn</h2>
      <p className="muted small" style={{ margin: 0 }}>
        Everyone pays the price of the tier reached at the deadline. Hallway keeps {PLATFORM_FEE_LABEL} of gross. Payouts in
        this demo are simulated.
      </p>
      {atTiers.length === 0 ? (
        <p className="callout" style={{ margin: 0 }}>
          Fix the regular price and price tiers to see what you&apos;d earn.
        </p>
      ) : (
        <ul className={styles.previewList}>
          {atTiers.map((s, i) => {
            const below = belowTiers[i] ?? null;
            return (
              <li key={i} className="stack-sm">
                {below && (
                  <div className={`${styles.previewItem} ${below.cliff ? styles.cliff : ""}`} data-testid={`preview-short-${i + 1}`}>
                    <p>
                      <strong>If {plural(below.statement.units, "unit")} join</strong>, residents pay{" "}
                      {formatCents(below.statement.priceCents, { compact: true })} each.
                    </p>
                    <StatementLine s={below.statement} />
                    {below.cliff && (
                      <p>
                        Heads up: one more unit moves everyone to the lower price and your gross goes down. Check that the next
                        tier is worth it.
                      </p>
                    )}
                  </div>
                )}
                <div className={styles.previewItem} data-testid={`preview-tier-${i + 1}`}>
                  <p>
                    <strong>
                      If {plural(s.units, "unit")} join{i === 0 ? " (the goal)" : ""}
                    </strong>
                    , residents pay {formatCents(s.priceCents, { compact: true })} each.
                  </p>
                  <StatementLine s={s} />
                </div>
              </li>
            );
          })}
          {atCapacity && (
            <li className={styles.previewItem} data-testid="preview-capacity">
              <p>
                <strong>If it fills all {plural(atCapacity.units, "spot")}</strong>, residents pay {formatCents(atCapacity.priceCents, { compact: true })} each.
              </p>
              <StatementLine s={atCapacity} />
            </li>
          )}
        </ul>
      )}
      <p className="muted small" style={{ margin: 0 }}>
        {atTiers.length > 0 ? `Below ${plural(atTiers[0].units, "unit")}` : "Below the goal"}, nobody is charged and you don&apos;t visit.
      </p>
    </aside>
  );
}
