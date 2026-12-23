import { ChangeEvent, FormEvent, useEffect, useId, useState } from "react";

type Entry = { alcoholFree: boolean; workedOut: boolean; workoutType?: string; notes?: string };
type BonusActivity = { sewing?: boolean };
type Indulgence = { id: string; name: string; description?: string; cost: number; price?: number; photo?: string; url?: string; pinned?: boolean; archived?: boolean };
type Redemption = Indulgence & { points: number; date: string };
type Conversion = { id: string; points: number; rate: number; amount: number; date: string };
type Purchase = { id: string; name: string; amount: number; date: string; notes?: string };
type Goal = { name: string; target: number; active: boolean };
type Data = {
  displayName: string; startDate: string; timezone: string; workoutDefinition: string;
  entries: Record<string, Entry>; bonusActivities: Record<string, BonusActivity>; indulgences: Indulgence[]; redemptions: Redemption[];
  conversions: Conversion[]; purchases: Purchase[]; goal: Goal; onboardingDone: boolean;
};

const KEY = "golden-days-data-v1";
const START = "2026-12-21";
const starterIndulgences: Indulgence[] = [
  { id: "matcha", name: "Fancy matcha or coffee", description: "A little ritual, just for you.", cost: 15 },
  { id: "craft", name: "Sewing or embroidery supplies", description: "Make something with your hands.", cost: 30 },
  { id: "book", name: "New book or bookstore trip", description: "A story to get lost in.", cost: 40 },
  { id: "manicure", name: "Manicure", description: "A moment of care.", cost: 60 },
  { id: "massage", name: "Massage or spa treatment", description: "Rest and recharge.", cost: 100 },
  { id: "wishlist", name: "Special wishlist purchase", description: "Something you have been looking forward to.", cost: 250 },
];
const messages = [
  "Every golden day is an investment in yourself.",
  "Small choices create extraordinary lives.",
  "Progress is something you accumulate.",
  "Showing up is worth celebrating.",
  "Rest is part of wellness, too.",
];
const icons: Record<string, string> = { Home: "☼", Calendar: "▦", Rewards: "♡", Insights: "⌁", Settings: "⚙" };
const initial: Data = {
  displayName: "", startDate: START, timezone: "America/New_York", workoutDefinition: "",
  entries: {}, bonusActivities: {}, indulgences: starterIndulgences, redemptions: [], conversions: [], purchases: [],
  goal: { name: "", target: 0, active: false }, onboardingDone: false,
};
const POINTS = { alcoholFree: 1, workout: 1, both: 1, sewing: 3 } as const;

function readData(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initial;
    const parsed = JSON.parse(raw) as Partial<Data> & { rewards?: Array<Record<string, unknown>>; rate?: number };
    return { ...normalizeData(parsed), onboardingDone: parsed.onboardingDone ?? true };
  } catch {
    return initial;
  }
}
function normalizeData(parsed: Partial<Data> & { rewards?: Array<Record<string, unknown>>; rate?: number }): Data {
  const indulgences = parsed.indulgences ?? parsed.rewards?.map((reward) => ({
    id: String(reward.id ?? uid()),
    name: String(reward.name ?? ""),
    description: typeof reward.description === "string" ? reward.description : undefined,
    cost: Number(reward.cost) || 0,
    price: typeof reward.value === "number" ? reward.value : undefined,
    pinned: Boolean(reward.pinned),
    archived: Boolean(reward.archived),
  })) ?? starterIndulgences;
  const saved = Object.fromEntries(Object.entries(parsed).filter(([key]) => key !== "rewards" && key !== "rate")) as Partial<Data>;
  return { ...initial, ...saved, entries: parsed.entries ?? {}, bonusActivities: parsed.bonusActivities ?? {}, indulgences, redemptions: parsed.redemptions ?? [], conversions: parsed.conversions ?? [], purchases: parsed.purchases ?? [], goal: parsed.goal ?? initial.goal };
}
function todayIn(timezone: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch { return new Date().toISOString().slice(0, 10); }
}
function shiftMonth(date: Date, amount: number) { return new Date(date.getFullYear(), date.getMonth() + amount, 1); }
function pointsFor(entry?: Entry) { return !entry ? 0 : (entry.alcoholFree ? POINTS.alcoholFree : 0) + (entry.workedOut ? POINTS.workout : 0) + (entry.alcoholFree && entry.workedOut ? POINTS.both : 0); }
function bonusPointsFor(activity?: BonusActivity) { return activity?.sewing ? POINTS.sewing : 0; }
function pointsOnDay(entry?: Entry, activity?: BonusActivity) { return pointsFor(entry) + bonusPointsFor(activity); }
function monthKey(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`; }
function money(value: number) { return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(value); }
function uid() { return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }
function safeExternalUrl(value?: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}
function csvCell(value: unknown) { return `"${String(value ?? "").replaceAll('"', '""')}"`; }
function download(name: string, text: string, type = "text/csv") {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}
function formatMonth(date: Date) { return new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(date); }
function monthDates(date: Date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const count = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return [...Array(first.getDay()).fill(null), ...Array.from({ length: count }, (_, i) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`)];
}
function resizePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Photo could not be read."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Photo could not be decoded."));
      image.onload = () => {
        const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) return reject(new Error("Photo cannot be resized."));
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [data, setData] = useState<Data>(readData);
  const [tab, setTab] = useState("Home");
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [selectedDate, setSelectedDate] = useState("");
  const [entryDraft, setEntryDraft] = useState<Entry>({ alcoholFree: true, workedOut: false });
  const [bonusExpanded, setBonusExpanded] = useState(true);
  const [modal, setModal] = useState("");
  const [indulgenceDraft, setIndulgenceDraft] = useState<Indulgence | null>(null);
  const [notice, setNotice] = useState("");
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [onboardingStep, setOnboardingStep] = useState(() => data.onboardingDone ? 0 : 1);
  const [onboardingIndulgence, setOnboardingIndulgence] = useState({ name: "", cost: "25" });

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(data)); }, [data]);
  useEffect(() => {
    const handler = (event: Event) => { event.preventDefault(); setInstallPrompt(event as BeforeInstallPromptEvent); };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  useEffect(() => {
    const updateConnection = () => setOnline(navigator.onLine);
    window.addEventListener("online", updateConnection); window.addEventListener("offline", updateConnection);
    return () => { window.removeEventListener("online", updateConnection); window.removeEventListener("offline", updateConnection); };
  }, []);
  const today = todayIn(data.timezone);
  const allEarned = [...new Set([...Object.keys(data.entries), ...Object.keys(data.bonusActivities)])].reduce((sum, date) => sum + pointsOnDay(data.entries[date], data.bonusActivities[date]), 0);
  const spent = data.redemptions.reduce((sum, item) => sum + item.points, 0) + data.conversions.reduce((sum, item) => sum + item.points, 0);
  const balance = allEarned - spent;
  const monthEntries = Object.entries(data.entries).filter(([date]) => date.startsWith(monthKey(month)));
  const monthKeyValue = monthKey(month);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const monthlyWorkoutTarget = Math.round(daysInMonth * 5 / 7);
  const monthlyRestDays = daysInMonth - monthlyWorkoutTarget;
  const monthlyPotentialPoints = daysInMonth * POINTS.alcoholFree + monthlyWorkoutTarget * (POINTS.workout + POINTS.both);
  const monthlyHabitPoints = monthEntries.reduce((sum, [, entry]) => sum + pointsFor(entry), 0);
  const monthlySewingPoints = Object.entries(data.bonusActivities).filter(([date]) => date.startsWith(monthKeyValue)).reduce((sum, [, activity]) => sum + bonusPointsFor(activity), 0);
  const monthlyPoints = [...new Set([...monthEntries.map(([date]) => date), ...Object.keys(data.bonusActivities).filter((date) => date.startsWith(monthKeyValue))])].reduce((sum, date) => sum + pointsOnDay(data.entries[date], data.bonusActivities[date]), 0);
  const monthAlcoholFree = monthEntries.filter(([, entry]) => entry.alcoholFree).length;
  const monthWorkouts = monthEntries.filter(([, entry]) => entry.workedOut).length;
  const pinned = data.indulgences.find((indulgence) => indulgence.pinned && !indulgence.archived);
  const quote = messages[(new Date().getDate() - 1) % messages.length];
  const dailyTransactions = [...new Set([...Object.keys(data.entries), ...Object.keys(data.bonusActivities)])].map((date) => {
    const entry = data.entries[date];
    const activity = data.bonusActivities[date];
    const details = [entry ? entry.alcoholFree ? "alcohol-free" : "alcohol" : "", entry?.workedOut ? "workout" : "", activity?.sewing ? "made time to sew" : ""].filter(Boolean).join(" · ");
    return { title: "Daily achievement", detail: `${pointsOnDay(entry, activity)} points${details ? ` · ${details}` : ""}`, date };
  });

  function update(patch: Partial<Data>) { setData((current) => ({ ...current, ...patch })); }
  function openEntry(date: string) {
    if (date > today || date < data.startDate) return;
    setSelectedDate(date);
    setEntryDraft(data.entries[date] ? { ...data.entries[date] } : { alcoholFree: true, workedOut: false });
    setModal("entry");
  }
  function saveEntry(event: FormEvent) {
    event.preventDefault();
    setData((current) => {
      const entries = { ...current.entries };
      if (selectedDate > today || selectedDate < current.startDate) return current;
      entries[selectedDate] = { ...entryDraft, workoutType: entryDraft.workoutType?.trim(), notes: entryDraft.notes?.trim() };
      return { ...current, entries };
    });
    setModal(""); setNotice("Your day is saved.");
  }
  function clearEntry() {
    const entries = { ...data.entries }; delete entries[selectedDate]; update({ entries }); setModal(""); setNotice("Entry cleared.");
  }
  function setSewingBonus(checked: boolean) {
    setData((current) => {
      const bonusActivities = { ...current.bonusActivities };
      const activities = { ...bonusActivities[selectedDate] };
      if (checked) activities.sewing = true;
      else delete activities.sewing;
      if (Object.keys(activities).length) bonusActivities[selectedDate] = activities;
      else delete bonusActivities[selectedDate];
      return { ...current, bonusActivities };
    });
  }
  function redeem(indulgence: Indulgence) {
    if (balance < indulgence.cost) return;
    if (!window.confirm(`Cash in “${indulgence.name}” for ${indulgence.cost} points?`)) return;
    update({ redemptions: [...data.redemptions, { ...indulgence, points: indulgence.cost, date: today }] });
    setNotice(`${indulgence.name} added to your Indulged history.`);
  }
  function saveIndulgence(event: FormEvent) {
    event.preventDefault();
    if (!indulgenceDraft) return;
    const name = indulgenceDraft.name.trim();
    const cost = Number(indulgenceDraft.cost);
    if (!name || !Number.isFinite(cost) || cost < 0) return setNotice("Add a name and a valid non-negative point cost.");
    if (indulgenceDraft.price !== undefined && (!Number.isFinite(indulgenceDraft.price) || indulgenceDraft.price < 0)) return setNotice("The optional dollar price must be a non-negative amount.");
    const url = indulgenceDraft.url?.trim();
    if (url && !safeExternalUrl(url)) return setNotice("Shopping links must use http or https.");
    const clean = {
      ...indulgenceDraft,
      name,
      description: indulgenceDraft.description?.trim() || undefined,
      cost: Math.floor(cost),
      price: indulgenceDraft.price !== undefined ? Number(indulgenceDraft.price) : undefined,
      url: url || undefined,
    };
    const exists = data.indulgences.some((item) => item.id === clean.id);
    update({ indulgences: exists ? data.indulgences.map((item) => item.id === clean.id ? clean : item) : [...data.indulgences, clean] });
    setIndulgenceDraft(null); setModal(""); setNotice("Indulgence saved.");
  }
  function exportEntries() {
    const dates = [...new Set([...Object.keys(data.entries), ...Object.keys(data.bonusActivities)])].sort();
    const rows = [["date", "alcohol_free", "worked_out", "workout_type", "notes", "made_time_to_sew"], ...dates.map((date) => {
      const entry = data.entries[date];
      return [date, entry?.alcoholFree ?? "", entry?.workedOut ?? "", entry?.workoutType ?? "", entry?.notes ?? "", data.bonusActivities[date]?.sewing ?? false];
    })];
    download("golden-days-calendar.csv", rows.map((row) => row.map(csvCell).join(",")).join("\n"));
  }
  function exportAll() { download("golden-days-backup.json", JSON.stringify(data, null, 2), "application/json"); }
  function exportTransactions() {
    const rows = [
      ["type", "date", "name", "points", "conversion_rate", "amount", "notes"],
      ...data.redemptions.map((item) => ["reward redemption", item.date, item.name, item.points, "", "", ""]),
      ...data.conversions.map((item) => ["cash conversion", item.date, "", item.points, item.rate, item.amount, ""]),
      ...data.purchases.map((item) => ["cash purchase", item.date, item.name, "", "", item.amount, item.notes]),
    ];
    download("golden-days-transactions.csv", rows.map((row) => row.map(csvCell).join(",")).join("\n"));
  }
  function restore(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const restored = JSON.parse(String(reader.result)) as Data;
        const backup = restored as Data & { rewards?: unknown[] };
        if (!backup || typeof backup.entries !== "object" || (!Array.isArray(backup.indulgences) && !Array.isArray(backup.rewards))) throw new Error("Invalid backup");
        if (window.confirm("Restore this backup? It will replace the data currently stored on this device.")) { setData(normalizeData(restored)); setNotice("Backup restored."); }
      } catch { setNotice("That file could not be read as a Golden Days backup."); }
      event.target.value = "";
    };
    reader.readAsText(file);
  }

  function finishOnboarding() {
    setData((current) => ({
      ...current,
      onboardingDone: true,
      indulgences: onboardingIndulgence.name.trim()
        ? [...current.indulgences, { id: uid(), name: onboardingIndulgence.name.trim(), cost: Math.max(0, Number(onboardingIndulgence.cost) || 0) }]
        : current.indulgences,
    }));
    setOnboardingStep(0);
  }

  async function setIndulgencePhoto(file?: File) {
    if (!file || !indulgenceDraft) return;
    if (!file.type.startsWith("image/")) return setNotice("Choose an image file for your photo.");
    try {
      const photo = await resizePhoto(file);
      setIndulgenceDraft((current) => current ? { ...current, photo } : current);
    } catch {
      setNotice("That photo could not be loaded. Please try another image.");
    }
  }

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => setTab("Home")} aria-label="Golden Days home"><span className="brand-mark">✦</span><span>Golden Days<small>LITTLE LUXURIES, WELL EARNED.</small></span></button>
      <div className="date-chip">{new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date(`${today}T12:00:00`))}</div>
    </header>
    {!online && <div className="offline-note">Offline · your changes are saved on this device.</div>}
    {notice && <button className="notice" onClick={() => setNotice("")}>{notice}<span>×</span></button>}
    <main>
      {tab === "Home" && <section className="page home-page">
        <div className="welcome-row"><div><p className="eyebrow">A GENTLER KIND OF PROGRESS</p><h1>{data.displayName ? `Welcome, ${data.displayName}` : "Welcome to your golden days."}</h1><p className="subtle">A little space to notice the choices that feel good.</p></div><div className="sun-art">☼</div></div>
        <div className="stats-grid">
          <Stat label="Alcohol-free this month" value={monthAlcoholFree} unit="days" />
          <Stat label="Workout days" value={monthWorkouts} unit="days" />
          <Stat label="Points this month" value={monthlyPoints} unit="pts" />
          <Stat label="Available points" value={balance} unit="pts" highlight />
        </div>
        <div className="home-columns">
          <div className="home-calendar-stack">
            <section className="card home-calendar">
              <div className="card-heading"><div><p className="eyebrow">YOUR RHYTHM</p><h2>{formatMonth(month)}</h2></div><CalendarControls month={month} setMonth={setMonth} today={today} /></div>
              <Calendar month={month} entries={data.entries} bonusActivities={data.bonusActivities} today={today} startDate={data.startDate} onSelect={openEntry} />
              <Legend />
            </section>
            <section className="card monthly-summary" aria-labelledby="monthly-summary-title">
              <div className="monthly-summary-heading"><div><p className="eyebrow">A GENTLE MONTHLY GUIDE</p><h2 id="monthly-summary-title">Your Golden Potential</h2><p className="subtle">Consistency, not perfection.</p></div></div>
              <div className="monthly-targets">
                <div><strong>{daysInMonth}</strong><span>Alcohol-free day target</span></div>
                <div><strong>{monthlyWorkoutTarget}</strong><span>Workout target</span></div>
                <div><strong>{monthlyRestDays}</strong><span>Allocated rest days</span></div>
                <div><strong>{monthlyPotentialPoints}</strong><span>Potential monthly points</span></div>
              </div>
              <div className="monthly-progress-label"><span>Points earned toward your goal</span><strong>{monthlyHabitPoints} / {monthlyPotentialPoints} pts</strong></div>
              <div className="monthly-progress"><Progress value={monthlyHabitPoints} max={monthlyPotentialPoints} /></div>
              <p className="subtle monthly-progress-note">Rest days never take points away, and workouts beyond this target still count.</p>
              <div className="monthly-bonus"><span>Sewing bonus points <small>Additional earnings, not needed for your goal</small></span><strong>+{monthlySewingPoints} pts</strong></div>
            </section>
          </div>
          <aside className="side-stack">
            <section className="card quote-card"><span className="quote-star">✦</span><p>{quote}</p><small>A NOTE FOR TODAY</small></section>
            <section className="card wallet-card">
              <p className="eyebrow">YOUR INDULGENCE FUND</p><h2>{balance} pts</h2><p className="subtle">available to spend whenever you like</p>
              <div className="wallet-divider"></div>
              <p className="subtle">Your earned points stay yours forever; cashing in only changes your available balance.</p>
              <button className="button button-outline full" onClick={() => setTab("Rewards")}>Explore The Indulgence List</button>
            </section>
            <section className="card favorite-card"><p className="eyebrow">A LITTLE SOMETHING TO LOOK FORWARD TO</p>{pinned ? <><h3>{pinned.name}</h3><Progress value={Math.max(0, balance)} max={pinned.cost} /><p className="subtle">{Math.max(0, pinned.cost - balance)} points to go</p></> : <p className="subtle">Pin a favorite indulgence and it will find a home here.</p>}<button className="text-button" onClick={() => setTab("Rewards")}>Explore indulgences <span>→</span></button></section>
          </aside>
        </div>
        <button className="quick-checkin" onClick={() => openEntry(today)}><span>＋</span> Check in for today</button>
      </section>}
      {tab === "Calendar" && <section className="page">
        <PageTitle eyebrow="A YEAR OF SMALL CHOICES" title="Your calendar" intro="Every day is its own page. Unlogged days are simply waiting." />
        <section className="card calendar-page-card"><div className="card-heading"><h2>{formatMonth(month)}</h2><CalendarControls month={month} setMonth={setMonth} today={today} /></div><Calendar month={month} entries={data.entries} bonusActivities={data.bonusActivities} today={today} startDate={data.startDate} onSelect={openEntry} /><Legend /></section>
        <div className="card year-card"><div className="card-heading"><div><p className="eyebrow">THE BIGGER PICTURE</p><h2>Your year at a glance</h2></div><select aria-label="Choose year" value={month.getFullYear()} onChange={(event) => setMonth(new Date(Number(event.target.value), month.getMonth(), 1))}>{Array.from({ length: 8 }, (_, i) => 2026 + i).map((year) => <option key={year}>{year}</option>)}</select></div><YearGrid year={month.getFullYear()} entries={data.entries} bonusActivities={data.bonusActivities} today={today} startDate={data.startDate} onSelect={openEntry} /><p className="subtle">Golden = alcohol-free · Gray = alcohol · Star = workout · Ingot = sewing bonus · Blank = not logged</p></div>
      </section>}
      {tab === "Rewards" && <section className="page">
        <PageTitle eyebrow="A BANK OF GOOD THINGS" title="The Indulgence List" intro="Little luxuries, well earned." />
        <div className="wallet-summary-grid">
          <Stat label="Available points" value={balance} unit="pts" highlight />
          <Stat label="Earned all-time" value={allEarned} unit="pts" />
          <Stat label="Points indulged" value={data.redemptions.reduce((sum, item) => sum + item.points, 0)} unit="pts" />
        </div>
        <div className="reward-toolbar"><div><p className="eyebrow">YOUR PERSONAL WISHLIST</p><h2>Worth looking forward to</h2></div><button className="button button-dark" onClick={() => { setIndulgenceDraft({ id: uid(), name: "", cost: 25 }); setModal("indulgence"); }}>＋ Add an indulgence</button></div>
        <div className="rewards-grid">{data.indulgences.filter((item) => !item.archived).map((indulgence) => <article className="card reward-card indulgence-card" key={indulgence.id}>
          {indulgence.photo ? <img className="indulgence-photo" src={indulgence.photo} alt="" /> : <div className="indulgence-placeholder" aria-hidden="true">✦</div>}
          <div className="reward-top"><span className="reward-icon">✦</span><button className="icon-button" aria-label={`Edit ${indulgence.name}`} onClick={() => { setIndulgenceDraft({ ...indulgence }); setModal("indulgence"); }}>•••</button></div>
          <h3>{indulgence.name}</h3><p className="subtle reward-desc">{indulgence.description || "A little something lovely, just for you."}</p>
          {indulgence.price !== undefined && <p className="indulgence-price">About {money(indulgence.price)} <span>· just for reference</span></p>}
          {safeExternalUrl(indulgence.url) && <a className="text-button indulgence-link" href={safeExternalUrl(indulgence.url)} target="_blank" rel="noreferrer">View details ↗</a>}
          <div className="reward-cost"><strong>{indulgence.cost} pts</strong><span>{balance >= indulgence.cost ? "Ready when you are" : `${indulgence.cost - balance} pts to go`}</span></div>
          <div className="reward-actions"><button className={`text-button ${indulgence.pinned ? "is-pinned" : ""}`} onClick={() => update({ indulgences: data.indulgences.map((item) => ({ ...item, pinned: item.id === indulgence.id ? !item.pinned : false })) })}>{indulgence.pinned ? "★ Pinned" : "☆ Pin"}</button><button className="button button-gold" disabled={balance < indulgence.cost} onClick={() => redeem(indulgence)}>Cash in</button></div>
        </article>)}</div>
        <section className="card ledger-card"><div className="card-heading"><div><p className="eyebrow">A LITTLE LOOK BACK</p><h2>Indulged</h2></div><span className="subtle">{data.redemptions.length} {data.redemptions.length === 1 ? "treat" : "treats"}</span></div>
          {data.redemptions.length ? <div className="indulged-grid">{[...data.redemptions].sort((a, b) => b.date.localeCompare(a.date)).map((item) => <article className="indulged-item" key={item.id}><div>{item.photo && <img src={item.photo} alt="" />}<strong>{item.name}</strong><small>{item.points} pts · {item.date}</small>{item.price !== undefined && <small>{money(item.price)} · informational</small>}</div>{safeExternalUrl(item.url) && <a className="text-button" href={safeExternalUrl(item.url)} target="_blank" rel="noreferrer">View ↗</a>}</article>)}</div> : <p className="subtle">Your first little luxury is waiting whenever you are ready.</p>}
        </section>
        <section className="card ledger-card"><div className="card-heading"><div><p className="eyebrow">THE JOURNEY SO FAR</p><h2>Your points story</h2></div></div>
          <div className="ledger-totals"><span>Lifetime earned <b>{allEarned}</b></span><span>Indulged <b>{data.redemptions.reduce((sum, item) => sum + item.points, 0)}</b></span>{Boolean(data.conversions.length) && <span>Previously converted <b>{data.conversions.reduce((sum, item) => sum + item.points, 0)}</b></span>}<span>Available <b>{balance}</b></span></div>
          <div className="transaction-list">{[...dailyTransactions, ...data.redemptions.map((item) => ({ title: item.name, detail: `${item.points} points · indulged`, date: item.date })), ...data.conversions.map((item) => ({ title: "Past cash conversion", detail: `${item.points} points · legacy transaction`, date: item.date }))].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8).map((item, index) => <div className="transaction" key={`${item.title}-${item.date}-${index}`}><span className="transaction-dot">✦</span><div><strong>{item.title}</strong><small>{item.detail}</small></div><time>{item.date}</time></div>)}{!dailyTransactions.length && !data.redemptions.length && !data.conversions.length && <p className="subtle">Your story starts whenever you are ready.</p>}</div>
        </section>
      </section>}
      {tab === "Insights" && <section className="page">
        <PageTitle eyebrow="GENTLE REFLECTION" title="Your year in moments" intro="Notice what you have made space for. No comparisons, just your own story." />
        <div className="insight-range"><label>View year <select value={month.getFullYear()} onChange={(event) => setMonth(new Date(Number(event.target.value), month.getMonth(), 1))}>{Array.from({ length: 8 }, (_, i) => 2026 + i).map((year) => <option key={year}>{year}</option>)}</select></label><span>Lifetime points: <strong>{allEarned}</strong></span></div>
        <div className="insights-grid"><Insight title="Alcohol-free days by month" entries={data.entries} bonusActivities={data.bonusActivities} year={month.getFullYear()} kind="alcohol" /><Insight title="Workout days by month" entries={data.entries} bonusActivities={data.bonusActivities} year={month.getFullYear()} kind="workout" /><Insight title="Points gathered by month" entries={data.entries} bonusActivities={data.bonusActivities} year={month.getFullYear()} kind="points" /><Insight title="Days with both habits" entries={data.entries} bonusActivities={data.bonusActivities} year={month.getFullYear()} kind="both" /></div>
        <div className="card annual-summary"><p className="eyebrow">A YEAR OF CARE</p><h2>{month.getFullYear()} so far</h2><div className="annual-numbers"><Summary label="Golden days" value={Object.entries(data.entries).filter(([date, e]) => date.startsWith(String(month.getFullYear())) && e.alcoholFree).length} /><Summary label="Workout stars" value={Object.entries(data.entries).filter(([date, e]) => date.startsWith(String(month.getFullYear())) && e.workedOut).length} /><Summary label="Both habits" value={Object.entries(data.entries).filter(([date, e]) => date.startsWith(String(month.getFullYear())) && e.alcoholFree && e.workedOut).length} /><Summary label="Points earned" value={[...new Set([...Object.keys(data.entries).filter((date) => date.startsWith(String(month.getFullYear()))), ...Object.keys(data.bonusActivities).filter((date) => date.startsWith(String(month.getFullYear())))])].reduce((sum, date) => sum + pointsOnDay(data.entries[date], data.bonusActivities[date]), 0)} /></div></div>
        <div className="card lifetime-card"><p className="eyebrow">YOUR LIFETIME STORY</p><h2>All the good things add up.</h2><div className="lifetime-bar"><span style={{ width: `${Math.min(100, allEarned ? spent / allEarned * 100 : 0)}%` }} /></div><p className="subtle">{allEarned} points earned · {spent} points put toward rewards and cash · {balance} available</p></div>
      </section>}
      {tab === "Settings" && <section className="page settings-page">
        <PageTitle eyebrow="MAKE IT YOURS" title="Settings" intro="A few details to make Golden Days feel like home." />
        <section className="card settings-card"><p className="eyebrow">YOUR JOURNAL</p><label>Display name<input value={data.displayName} onChange={(event) => update({ displayName: event.target.value })} placeholder="What should we call you?" /></label><label>Tracking start date<input type="date" value={data.startDate} onChange={(event) => update({ startDate: event.target.value })} /></label><label>Time zone<select value={data.timezone} onChange={(event) => update({ timezone: event.target.value })}>{["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "Europe/London", "Europe/Paris", "Asia/Tokyo", "Australia/Sydney"].map((zone) => <option key={zone}>{zone}</option>)}</select></label><label>What counts as a workout for you?<textarea value={data.workoutDefinition} onChange={(event) => update({ workoutDefinition: event.target.value })} placeholder="Anything that feels like movement to you. No duration or intensity required." /></label></section>
        <section className="card settings-card"><p className="eyebrow">YOUR DATA STAYS YOURS</p><p className="subtle">Your entries are stored in this browser on this device. They are not sent to a server or included in the public website.</p><div className="button-row"><button className="button button-outline" onClick={exportEntries}>Export calendar CSV</button><button className="button button-outline" onClick={exportTransactions}>Export transactions CSV</button><button className="button button-outline" onClick={exportAll}>Download full backup</button><label className="button button-outline file-button">Restore backup<input type="file" accept="application/json,.json" onChange={restore} /></label></div></section>
        <section className="card settings-card install-card"><p className="eyebrow">TAKE GOLDEN DAYS WITH YOU</p><h2>Add to your iPhone home screen</h2><p className="subtle">Open this website in Safari, tap the Share button, then choose <strong>Add to Home Screen</strong>. It will open like an app.</p>{installPrompt && <button className="button button-gold" onClick={async () => { await installPrompt.prompt(); setInstallPrompt(null); }}>Install app</button>}</section>
        <p className="privacy-note">Your wellness journal is private to this browser. Clearing browser data will remove it, so keep a backup somewhere safe.</p>
      </section>}
    </main>
    <nav className="bottom-nav" aria-label="Main navigation">{["Home", "Calendar", "Rewards", "Insights", "Settings"].map((item) => <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}><span>{icons[item]}</span><small>{item}</small></button>)}</nav>
    {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setModal(""); setIndulgenceDraft(null); } }}>
      {modal === "entry" && <form className="sheet" onSubmit={saveEntry}>
        <div className="sheet-handle" /><div className="sheet-head"><div><p className="eyebrow">A MOMENT FOR YOU</p><h2>{new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date(`${selectedDate}T12:00:00`))}</h2></div><button type="button" className="icon-button" onClick={() => setModal("")}>×</button></div>
        <Question title="Was I alcohol-free today?" value={entryDraft.alcoholFree} onChange={(value) => setEntryDraft({ ...entryDraft, alcoholFree: value })} />
        <Question title="Did I work out today?" value={entryDraft.workedOut} onChange={(value) => setEntryDraft({ ...entryDraft, workedOut: value })} />
        <details className="bonus-section" open={bonusExpanded} onToggle={(event) => setBonusExpanded(event.currentTarget.open)}>
          <summary><span><span className="eyebrow">OPTIONAL ACTIVITIES</span><strong>A Little Extra Gold</strong></span><span className="bonus-chevron">⌄</span></summary>
          <label className="bonus-activity"><input type="checkbox" checked={Boolean(data.bonusActivities[selectedDate]?.sewing)} onChange={(event) => setSewingBonus(event.target.checked)} /><span>🧵 Made time to sew</span><strong>+3 pts</strong></label>
        </details>
        <div className="points-preview"><span>Today’s points</span><strong>{pointsOnDay(entryDraft, data.bonusActivities[selectedDate])} <small>pts</small></strong></div>
        {entryDraft.workedOut && <label>Workout type <input value={entryDraft.workoutType ?? ""} onChange={(event) => setEntryDraft({ ...entryDraft, workoutType: event.target.value })} placeholder="Optional" /></label>}
        <label>A note to yourself <textarea value={entryDraft.notes ?? ""} onChange={(event) => setEntryDraft({ ...entryDraft, notes: event.target.value })} placeholder="Optional" /></label>
        <div className="sheet-actions">{data.entries[selectedDate] && <button className="text-button" type="button" onClick={clearEntry}>Clear entry</button>}<button className="button button-dark" type="submit">Save my day</button></div>
      </form>}
      {modal === "indulgence" && indulgenceDraft && <form className="sheet" onSubmit={saveIndulgence}><div className="sheet-handle" /><div className="sheet-head"><div><p className="eyebrow">YOUR INDULGENCE LIST</p><h2>{data.indulgences.some((item) => item.id === indulgenceDraft.id) ? "Edit indulgence" : "Add an indulgence"}</h2></div><button type="button" className="icon-button" onClick={() => { setModal(""); setIndulgenceDraft(null); }}>×</button></div>
        <label>Item or experience<input required value={indulgenceDraft.name} onChange={(event) => setIndulgenceDraft({ ...indulgenceDraft, name: event.target.value })} /></label>
        <label>Custom point cost<input required type="number" min="0" step="1" value={indulgenceDraft.cost} onChange={(event) => setIndulgenceDraft({ ...indulgenceDraft, cost: Number(event.target.value) })} /></label>
        <label>Actual dollar price (optional)<input type="number" min="0" step="0.01" value={indulgenceDraft.price ?? ""} onChange={(event) => setIndulgenceDraft({ ...indulgenceDraft, price: event.target.value ? Number(event.target.value) : undefined })} /></label>
        <label>Shopping URL (optional)<input type="url" value={indulgenceDraft.url ?? ""} onChange={(event) => setIndulgenceDraft({ ...indulgenceDraft, url: event.target.value })} placeholder="https://" /></label>
        <label>Description (optional)<textarea value={indulgenceDraft.description ?? ""} onChange={(event) => setIndulgenceDraft({ ...indulgenceDraft, description: event.target.value })} /></label>
        <label>Photo (optional)<input type="file" accept="image/*" onChange={(event) => void setIndulgencePhoto(event.target.files?.[0])} /></label>
        {indulgenceDraft.photo && <div className="photo-preview"><img src={indulgenceDraft.photo} alt="Indulgence preview" /><button type="button" className="text-button" onClick={() => setIndulgenceDraft({ ...indulgenceDraft, photo: undefined })}>Remove photo</button></div>}
        <div className="sheet-actions">{data.indulgences.some((item) => item.id === indulgenceDraft.id) && <button type="button" className="text-button" onClick={() => { if (!window.confirm(`Delete “${indulgenceDraft.name}” from your list? Past indulgences will remain in your history.`)) return; update({ indulgences: data.indulgences.filter((item) => item.id !== indulgenceDraft.id) }); setModal(""); setIndulgenceDraft(null); setNotice("Indulgence deleted."); }}>Delete</button>}<button className="button button-dark">Save indulgence</button></div></form>}
    </div>}
    {onboardingStep > 0 && <div className="modal-backdrop onboarding-backdrop"><section className="sheet onboarding-sheet">
      <div className="sheet-handle" /><p className="eyebrow">A GENTLE BEGINNING · {onboardingStep} OF 5</p>
      {onboardingStep === 1 && <><div className="onboarding-sun">☼</div><h2>Welcome to Golden Days</h2><p className="subtle">Small choices. A golden life. Your private wellness journal begins right here, on this device.</p></>}
      {onboardingStep === 2 && <><h2>Your calendar, at a glance</h2><p className="subtle">Golden yellow marks alcohol-free days. Soft gray marks drinking days. A little gold star celebrates a workout. Blank means not logged — no assumptions, no judgment.</p><Legend /></>}
      {onboardingStep === 3 && <><h2>Good things add up</h2><p className="subtle">Earn 1 point for an alcohol-free day and 1 for a workout. When you do both, you get a bonus point — 3 total. Rest days and drinking days never take points away.</p><div className="points-preview"><span>Alcohol-free + workout</span><strong>3 <small>pts</small></strong></div></>}
      {onboardingStep === 4 && <><h2>Choose what feels rewarding</h2><p className="subtle">Give your good things a point cost that feels right to you. Dollar prices are only a reference.</p><label>First indulgence (optional)<input value={onboardingIndulgence.name} onChange={(event) => setOnboardingIndulgence({ ...onboardingIndulgence, name: event.target.value })} placeholder="A treat worth looking forward to" /></label>{onboardingIndulgence.name && <label>Point cost<input type="number" min="0" step="1" value={onboardingIndulgence.cost} onChange={(event) => setOnboardingIndulgence({ ...onboardingIndulgence, cost: event.target.value })} /></label>}</>}
      {onboardingStep === 5 && <><div className="onboarding-sun">✦</div><h2>Your golden life starts here.</h2><p className="subtle">Begin whenever you are ready. You can edit past entries, take a rest day, and come back without losing anything.</p></>}
      <div className="onboarding-footer"><button className="text-button" onClick={finishOnboarding}>Skip introduction</button><div>{onboardingStep > 1 && <button className="button button-outline" onClick={() => setOnboardingStep(onboardingStep - 1)}>Back</button>}<button className="button button-dark" onClick={() => onboardingStep === 5 ? finishOnboarding() : setOnboardingStep(onboardingStep + 1)}>{onboardingStep === 5 ? "Let's begin" : "Continue"}</button></div></div>
    </section></div>}
  </div>;
}

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void> };
function Stat({ label, value, unit, highlight = false }: { label: string; value: string | number; unit?: string; highlight?: boolean }) { return <article className={`stat-card ${highlight ? "stat-highlight" : ""}`}><span>{label}</span><strong>{value}<small>{unit}</small></strong></article>; }
function PageTitle({ eyebrow, title, intro }: { eyebrow: string; title: string; intro: string }) { return <header className="page-title"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="subtle">{intro}</p></header>; }
function Progress({ value, max }: { value: number; max: number }) { return <div className="progress-track"><span style={{ width: `${max ? Math.min(100, value / max * 100) : 0}%` }} /></div>; }
function CalendarControls({ month, setMonth, today }: { month: Date; setMonth: (date: Date) => void; today: string }) { return <div className="calendar-controls"><button aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button><button className="today-link" onClick={() => setMonth(new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, 1))}>Today</button><button aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>›</button></div>; }
function GoldIngot({ className = "" }: { className?: string }) {
  const id = useId().replaceAll(":", "");
  return <svg className={className} viewBox="0 0 36 22" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`ingot-face-${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff0b9" />
        <stop offset=".42" stopColor="#e7bd57" />
        <stop offset="1" stopColor="#a96f27" />
      </linearGradient>
      <linearGradient id={`ingot-base-${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#9a6327" />
        <stop offset="1" stopColor="#58391f" />
      </linearGradient>
    </defs>
    <path d="M5 6 11 2h14l6 4 3 11-5 3H7l-5-3z" fill={`url(#ingot-face-${id})`} stroke="#49301b" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="m5 6 6-4h14l6 4-5 3H10z" fill="#f8e5a1" stroke="#744b22" strokeWidth="1" strokeLinejoin="round" />
    <path d="m2 17 5 3h22l5-3-3-2H5z" fill={`url(#ingot-base-${id})`} stroke="#49301b" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="m11 3-4 3 4 2 4-5z" fill="#fff6d8" opacity=".9" />
  </svg>;
}

function Calendar({ month, entries, bonusActivities, today, startDate, onSelect }: { month: Date; entries: Data["entries"]; bonusActivities: Data["bonusActivities"]; today: string; startDate: string; onSelect: (date: string) => void }) {
  const days = monthDates(month);
  return <div className="calendar-grid"><div className="weekdays">{["S", "M", "T", "W", "T", "F", "S"].map((day, i) => <span key={`${day}-${i}`}>{day}</span>)}</div><div className="month-days">{days.map((day, index) => day ? <button key={day} className={`day ${entries[day] ? entries[day].alcoholFree ? "day-golden" : "day-gray" : ""} ${bonusActivities[day]?.sewing ? "day-has-sewing" : ""} ${day === today ? "day-today" : ""} ${day > today || day < startDate ? "day-disabled" : ""}`} disabled={day > today || day < startDate} onClick={() => onSelect(day)} aria-label={`${day}${entries[day] ? `, ${pointsOnDay(entries[day], bonusActivities[day])} points${bonusPointsFor(bonusActivities[day]) ? ` including ${bonusPointsFor(bonusActivities[day])} bonus points` : ""}` : ", not logged"}${!entries[day] && bonusPointsFor(bonusActivities[day]) ? `, ${bonusPointsFor(bonusActivities[day])} bonus points` : ""}`}><span className="day-number">{Number(day.slice(-2))}</span>{entries[day]?.workedOut && <b>★</b>}{bonusActivities[day]?.sewing && <GoldIngot className="gold-ingot" />}</button> : <span className="empty-day" key={`empty-${index}`} />)}</div></div>;
}
function Legend() { return <div className="legend"><span><i className="legend-gold" /> Alcohol-free</span><span><i className="legend-gray" /> Alcohol</span><span><b>★</b> Workout</span><span><GoldIngot className="legend-ingot" /> Sewing bonus</span><span><i className="legend-blank" /> Not logged</span></div>; }
function Question({ title, value, onChange }: { title: string; value: boolean; onChange: (value: boolean) => void }) { return <fieldset className="question"><legend>{title}</legend><div><button type="button" className={value ? "choice selected" : "choice"} onClick={() => onChange(true)}>Yes</button><button type="button" className={!value ? "choice selected" : "choice"} onClick={() => onChange(false)}>No</button></div></fieldset>; }
function Summary({ label, value }: { label: string; value: number }) { return <div><strong>{value}</strong><span>{label}</span></div>; }
function YearGrid({ year, entries, bonusActivities, today, startDate, onSelect }: { year: number; entries: Data["entries"]; bonusActivities: Data["bonusActivities"]; today: string; startDate: string; onSelect: (date: string) => void }) { return <div className="year-grid">{Array.from({ length: 12 }, (_, m) => { const date = new Date(year, m, 1); const cells = monthDates(date); return <div className="mini-month" key={m}><h3>{new Intl.DateTimeFormat("en", { month: "short" }).format(date)}</h3><div className="mini-days">{cells.map((day, i) => day ? <button key={day} title={`${day}${bonusActivities[day]?.sewing ? ", sewing bonus" : ""}`} disabled={day > today || day < startDate} className={`${entries[day] ? entries[day].alcoholFree ? "mini-gold" : "mini-gray" : ""} ${bonusActivities[day]?.sewing ? "mini-has-sewing" : ""} ${day === today ? "mini-today" : ""}`} onClick={() => onSelect(day)}><span className="mini-day-number">{Number(day.slice(-2))}</span>{entries[day]?.workedOut && <b>★</b>}{bonusActivities[day]?.sewing && <GoldIngot className="mini-gold-ingot" />}</button> : <i key={`x${i}`} />)}</div></div>; })}</div>; }
function Insight({ title, entries, bonusActivities, year, kind }: { title: string; entries: Data["entries"]; bonusActivities: Data["bonusActivities"]; year: number; kind: "alcohol" | "workout" | "points" | "both" }) { const values = Array.from({ length: 12 }, (_, m) => { const month = `${year}-${String(m + 1).padStart(2, "0")}`; const habits = Object.entries(entries).filter(([date]) => date.startsWith(month)).reduce((sum, [, entry]) => sum + (kind === "alcohol" ? Number(entry.alcoholFree) : kind === "workout" ? Number(entry.workedOut) : kind === "both" ? Number(entry.alcoholFree && entry.workedOut) : pointsFor(entry)), 0); const bonus = kind === "points" ? Object.entries(bonusActivities).filter(([date]) => date.startsWith(month)).reduce((sum, [, activity]) => sum + bonusPointsFor(activity), 0) : 0; return habits + bonus; }); const max = Math.max(1, ...values); return <article className="card chart-card"><p className="eyebrow">{title}</p><div className="bar-chart">{values.map((value, i) => <div className="bar-column" key={i}><span title={`${value}`} style={{ height: `${Math.max(value ? 8 : 2, value / max * 100)}%` }} /><small>{new Intl.DateTimeFormat("en", { month: "narrow" }).format(new Date(year, i, 1))}</small></div>)}</div></article>; }
