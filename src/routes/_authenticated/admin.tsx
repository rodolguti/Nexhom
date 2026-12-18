import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { supabase } from "@/lib/nexhom/supabase";
import { useAppState } from "@/lib/nexhom/store";

export const Route = createFileRoute("/_authenticated/admin")({ component: AdminPage });
type Expense = { id: string; month: string; label: string; amount_usd: number };
type Day = { day: string; gross: number; hotmartFee: number; net: number; sales: number };
type Metrics = {
  sales: number;
  grossUsd: number;
  hotmartFeeUsd: number;
  netUsd: number;
  aiCostUsd: number;
  expensesUsd: number;
  resultUsd: number;
  mrrUsd: number;
  arrUsd: number;
  usersTotal: number;
  usersInPeriod: number;
  trial: number;
  active: number;
  cancelled: number;
  expired: number;
  trialConversion: number;
  resultsCreated: null;
  aiCalls: number;
  aiInputTokens: number;
  aiOutputTokens: number;
};
type DashboardData = {
  metrics: Metrics;
  chart: Day[];
  expenses: Expense[];
  aiAvailable: boolean;
  periodUsersNote: string;
};
type Period = "today" | "yesterday" | "15" | "30" | "month" | "quarter" | "custom";
const gold = "#D4AF37";
const navy = "#1A2C4D";
const formatUsd = (n: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(n);
const localIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function periodRange(period: Period, customStart: string, customEnd: string) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let start = today,
    end = new Date(today.getTime() + 86400000);
  if (period === "yesterday") {
    start = new Date(today.getTime() - 86400000);
    end = today;
  }
  if (period === "15" || period === "30")
    start = new Date(today.getTime() - (Number(period) - 1) * 86400000);
  if (period === "month") start = new Date(today.getFullYear(), today.getMonth(), 1);
  if (period === "quarter")
    start = new Date(today.getFullYear(), Math.floor(today.getMonth() / 3) * 3, 1);
  if (period === "custom") {
    start = customStart ? new Date(`${customStart}T00:00:00`) : today;
    end = customEnd ? new Date(`${customEnd}T00:00:00`) : new Date(today.getTime() + 86400000);
    end = new Date(end.getTime() + 86400000);
  }
  return { start: start.toISOString(), end: end.toISOString() };
}

function AdminPage() {
  const { account } = useAppState();
  const [period, setPeriod] = useState<Period>("30");
  const [customStart, setCustomStart] = useState(
    localIsoDate(new Date(Date.now() - 29 * 86400000)),
  );
  const [customEnd, setCustomEnd] = useState(localIsoDate(new Date()));
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [expenseLabel, setExpenseLabel] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseMonth, setExpenseMonth] = useState(`${localIsoDate(new Date()).slice(0, 7)}-01`);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);

  const range = useMemo(
    () => periodRange(period, customStart, customEnd),
    [period, customStart, customEnd],
  );
  const load = useCallback(async () => {
    if (!account?.isAdmin) return;
    setLoading(true);
    const { data: response, error } = await supabase.functions.invoke("admin-business", {
      body: { action: "overview", ...range },
    });
    setLoading(false);
    if (error || response?.error) {
      toast.error(response?.error ?? "No se pudo cargar el panel.");
      return;
    }
    setData(response as DashboardData);
  }, [account?.isAdmin, range]);
  useEffect(() => {
    void load();
  }, [load]);

  const mutateExpense = async (body: Record<string, unknown>) => {
    const { error, data: response } = await supabase.functions.invoke("admin-business", { body });
    if (error || response?.error) {
      toast.error(response?.error ?? "No se pudo guardar el gasto.");
      return false;
    }
    await load();
    return true;
  };

  if (!account?.isAdmin)
    return (
      <div className="space-y-4 px-4 py-8">
        <h1 className="page-heading">Administrar negocio</h1>
        <p className="text-base">Esta sección es solo para el administrador.</p>
        <Link to="/hoy" className="inline-flex h-11 items-center font-semibold text-primary">
          Volver
        </Link>
      </div>
    );
  const m = data?.metrics;
  const expensesForView = data?.expenses ?? [];
  const expenseTotal = m?.expensesUsd ?? 0;
  const lines = data?.chart ?? [];
  const cards: [string, number | null, boolean?][] = [
    ["Ventas confirmadas", m?.sales ?? 0],
    ["Ingresos brutos", m?.grossUsd ?? 0, true],
    ["Comisión Hotmart", m?.hotmartFeeUsd ?? 0, true],
    ["Neto recibido", m?.netUsd ?? 0, true],
    ["Costo de IA", m?.aiCostUsd ?? 0, true],
    ["Gastos del periodo", expenseTotal, true],
    ["Resultado del periodo", m?.resultUsd ?? 0, true],
    ["MRR", m?.mrrUsd ?? 0, true],
    ["ARR", m?.arrUsd ?? 0, true],
    ["Usuarios totales", m?.usersTotal ?? 0],
    ["En prueba", m?.trial ?? 0],
    ["Activos", m?.active ?? 0],
    ["Cancelados", m?.cancelled ?? 0],
    ["Vencidos", m?.expired ?? 0],
    ["Conversión prueba a pago", (m?.trialConversion ?? 0) * 100],
    ["Resultados creados (sin registro)", m?.resultsCreated ?? 0],
    ["Llamadas IA", m?.aiCalls ?? 0],
    ["Tokens de entrada IA", m?.aiInputTokens ?? 0],
    ["Tokens de salida IA", m?.aiOutputTokens ?? 0],
  ];
  const chartTheme = document.documentElement.classList.contains("dark") ? "#fff" : navy;
  const renderMetric = ([label, value, currency]: [string, number | null, boolean?]) =>
    label.includes("sin registro") || value === null
      ? "—"
      : currency
        ? formatUsd(value)
        : label.includes("Conversión")
          ? `${value.toFixed(1)}%`
          : new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(value);
  return (
    <main className="space-y-4 px-4 pb-8 pt-5">
      <h1 className="page-heading">Administrar negocio</h1>
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <label className="block text-base font-semibold" htmlFor="period">
          Periodo
        </label>
        <select
          id="period"
          value={period}
          onChange={(e) => setPeriod(e.target.value as Period)}
          className="h-12 w-full rounded-xl border bg-background px-3 text-base"
        >
          <option value="today">Hoy</option>
          <option value="yesterday">Ayer</option>
          <option value="15">Últimos 15 días</option>
          <option value="30">Últimos 30 días</option>
          <option value="month">Mes en curso</option>
          <option value="quarter">Trimestre</option>
          <option value="custom">Rango personalizado</option>
        </select>
        {period === "custom" && (
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">
              Desde
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border bg-background px-2"
              />
            </label>
            <label className="text-sm">
              Hasta
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border bg-background px-2"
              />
            </label>
          </div>
        )}
      </section>
      {loading && <p className="text-base text-muted-foreground">Cargando cifras del negocio…</p>}
      {!loading && !data && (
        <section className="rounded-2xl border bg-card p-4">
          <p className="text-base">No se pudo cargar el panel.</p>
          <button
            onClick={() => void load()}
            className="mt-3 h-11 rounded-xl border px-4 font-semibold"
          >
            Reintentar
          </button>
        </section>
      )}
      {data && (
        <>
          <section className="grid grid-cols-2 gap-3">
            {cards.map(([label, value, currency]) => (
              <article key={label} className="min-w-0 rounded-2xl border bg-card p-3 shadow-card">
                <p className="text-sm leading-5 text-muted-foreground">{label}</p>
                <p className="mt-1 whitespace-nowrap text-base font-bold tabular-nums">
                  {renderMetric([label, value, currency ?? false])}
                </p>
              </article>
            ))}
          </section>
          <p className="text-sm text-muted-foreground">
            MRR: ingreso mensual recurrente estimado. ARR: MRR anualizado. MRR/ARR y estados de
            usuarios son una fotografía actual; no existe historial diario para reconstruirlos al
            pasado. {data.periodUsersNote}
          </p>
          <section className="rounded-2xl border bg-card p-4">
            <h2 className="section-heading mb-3">Ingresos por día (USD)</h2>
            {lines.length ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={lines}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="day" tick={{ fill: chartTheme, fontSize: 12 }} />
                    <YAxis tick={{ fill: chartTheme, fontSize: 12 }} />
                    <Tooltip formatter={(v: number) => formatUsd(v)} />
                    <Line
                      dataKey="gross"
                      name="Bruto"
                      stroke={gold}
                      strokeWidth={3}
                      dot={{ r: 4 }}
                    />
                    <Line dataKey="net" name="Neto" stroke={navy} strokeWidth={3} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="py-8 text-base text-muted-foreground">Sin ventas en este periodo.</p>
            )}
          </section>
          <section className="rounded-2xl border bg-card p-4">
            <h2 className="section-heading mb-3">Ventas y gastos</h2>
            {lines.length ? (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={lines}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="day" tick={{ fill: chartTheme, fontSize: 12 }} />
                    <YAxis tick={{ fill: chartTheme, fontSize: 12 }} />
                    <Tooltip formatter={(v: number) => formatUsd(v)} />
                    <Bar dataKey="sales" name="Ventas" fill={gold} radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="py-8 text-base text-muted-foreground">
                Aún no hay ventas para comparar.
              </p>
            )}
          </section>
          <section className="rounded-2xl border bg-card p-4">
            <h2 className="section-heading mb-3">Distribución de ingresos</h2>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: "Neto", value: m?.netUsd ?? 0 },
                      { name: "Comisión", value: m?.hotmartFeeUsd ?? 0 },
                      { name: "IA", value: m?.aiCostUsd ?? 0 },
                      { name: "Otros gastos", value: expenseTotal },
                    ]}
                    dataKey="value"
                    nameKey="name"
                    outerRadius={75}
                    label={({ name }) => name}
                  >
                    {[navy, gold, "#25D366", "#8A94A6"].map((c, i) => (
                      <Cell key={i} fill={c} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatUsd(v)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="space-y-3 rounded-2xl border bg-card p-4">
            <h2 className="section-heading">Gastos fijos mensuales</h2>
            <div className="space-y-3">
              <label className="block text-base font-semibold">
                Rubro
                <input
                  value={expenseLabel}
                  onChange={(e) => setExpenseLabel(e.target.value)}
                  maxLength={120}
                  placeholder="Ej. herramientas"
                  className="mt-1 h-12 w-full rounded-xl border bg-background px-3 font-normal"
                />
              </label>
              <label className="block text-base font-semibold">
                Monto en USD
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                  className="mt-1 h-12 w-full rounded-xl border bg-background px-3 font-normal"
                />
              </label>
              <label className="block text-base font-semibold">
                Mes
                <input
                  type="month"
                  value={expenseMonth.slice(0, 7)}
                  onChange={(e) => setExpenseMonth(`${e.target.value}-01`)}
                  className="mt-1 h-12 w-full rounded-xl border bg-background px-3 font-normal"
                />
              </label>
              <button
                onClick={async () => {
                  if (!expenseLabel.trim() || !expenseAmount) return;
                  if (
                    await mutateExpense({
                      action: "expense_upsert",
                      ...(editingExpenseId ? { id: editingExpenseId } : {}),
                      label: expenseLabel,
                      amountUsd: Number(expenseAmount),
                      month: expenseMonth,
                    })
                  ) {
                    setExpenseLabel("");
                    setExpenseAmount("");
                    setEditingExpenseId(null);
                  }
                }}
                className="h-12 w-full rounded-xl border-2 border-[#D4AF37] bg-primary font-bold text-primary-foreground"
              >
                {editingExpenseId ? "Guardar cambios" : "Agregar gasto"}
              </button>
              {editingExpenseId && (
                <button
                  type="button"
                  onClick={() => {
                    setExpenseLabel("");
                    setExpenseAmount("");
                    setEditingExpenseId(null);
                  }}
                  className="h-11 w-full rounded-xl border font-semibold"
                >
                  Cancelar edición
                </button>
              )}
            </div>
            <ul className="divide-y">
              {expensesForView.map((e) => (
                <li key={e.id} className="flex min-h-14 items-center justify-between gap-3 py-2">
                  <span className="min-w-0 text-base">
                    {e.label}
                    <small className="block text-sm text-muted-foreground">
                      {e.month.slice(0, 7)}
                    </small>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 whitespace-nowrap font-bold tabular-nums">
                    {formatUsd(Number(e.amount_usd))}
                    <button
                      onClick={() => {
                        setEditingExpenseId(e.id);
                        setExpenseLabel(e.label);
                        setExpenseAmount(String(e.amount_usd));
                        setExpenseMonth(e.month);
                      }}
                      aria-label={`Editar ${e.label}`}
                      className="h-11 rounded-xl border px-3 text-sm"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => void mutateExpense({ action: "expense_delete", id: e.id })}
                      aria-label={`Borrar ${e.label}`}
                      className="h-11 rounded-xl border px-3 text-sm"
                    >
                      Borrar
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-2xl border bg-card p-4">
            <h2 className="section-heading mb-3">Uso de IA</h2>
            {data.aiAvailable ? (
              <p className="text-base">Tokens y costos tomados de las llamadas registradas.</p>
            ) : (
              <p className="text-base text-muted-foreground">
                No se han registrado llamadas. La versión actual no contiene una integración de IA,
                así que estos costos aparecerán cuando se conecte el generador al registro seguro de
                uso.
              </p>
            )}
          </section>
        </>
      )}
      <Link
        to="/ajustes"
        className="inline-flex h-11 items-center text-base font-semibold text-primary"
      >
        Volver a Mi cuenta
      </Link>
    </main>
  );
}
