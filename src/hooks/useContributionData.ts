import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { discountContributionLines, type ContributionExpense, type ContributionSourceItem } from "@/lib/contributionAnalysis";
import { buildHistoricalContributionItems } from "@/lib/historicalContributionCost";

export const contributionExpenseFields = [
  { id: "rent", name: "الإيجار" }, { id: "salaries", name: "المرتبات" },
  { id: "bills", name: "الفواتير" }, { id: "media", name: "الميديا والتسويق" },
  { id: "maintenance", name: "الصيانة" }, { id: "other_expenses", name: "أخرى" },
] as const;

export function getContributionExpenses(period: any): ContributionExpense[] {
  if (!period) return [];
  const classifications = period.expense_classifications ?? {};
  const parts = classifications.__semi_variable_fixed_parts ?? {};
  return [
    ...contributionExpenseFields.map(field => ({
      ...field, value: Number(period[field.id] ?? 0), category: classifications[field.id],
      fixedPart: parts[field.id], variablePart: parts[field.id] == null ? undefined : Number(period[field.id] ?? 0) - Number(parts[field.id]),
    })),
    ...(Array.isArray(period.custom_expenses) ? period.custom_expenses : []).map((expense: any, index: number) => ({
      id: `custom:${index}`, name: expense.name, value: Number(expense.value ?? 0), category: expense.category,
      fixedPart: expense.fixed_part, variablePart: expense.fixed_part == null ? undefined : Number(expense.value ?? 0) - Number(expense.fixed_part),
    })),
  ];
}

export function useContributionSources(companyId: string | undefined) {
  return useQuery({
    queryKey: ["contribution-sources", companyId], enabled: Boolean(companyId), staleTime: 0,
    queryFn: async () => {
      if (!companyId) throw new Error("لم يتم تحديد الشركة");
      const load = (table: any, selection = "*") => fetchAllRows<any>((from, to) => supabase.from(table).select(selection).eq("company_id", companyId).order("id").range(from, to));
      const [branches, periods, items, company] = await Promise.all([
        load("branches", "id,name"), load("menu_costing_periods"),
        load("pos_items", "*, categories:category_id(name,code)"),
        supabase.from("companies").select("name").eq("id", companyId).single(),
      ]);
      if (company.error) throw company.error;
      return { branches, periods: periods.sort((a, b) => b.start_date.localeCompare(a.start_date)), items, companyName: company.data.name };
    },
  });
}

export function useContributionActivity(companyId: string | undefined, branchId: string, period: any) {
  return useQuery({
    queryKey: ["contribution-activity", companyId, branchId, period?.id, period?.start_date, period?.end_date],
    enabled: Boolean(companyId && period), staleTime: 0,
    queryFn: async () => {
      if (!companyId || !period) throw new Error("اختر فترة التحليل");
      const start = new Date(`${period.start_date}T00:00:00`).toISOString();
      const endDate = new Date(`${period.end_date}T00:00:00`);
      endDate.setDate(endDate.getDate() + 1);
      const end = endDate.toISOString();
      const [sales, returns] = await Promise.all([
        fetchAllRows<any>((from, to) => {
          let query = supabase.from("pos_sales").select("id,branch_id,discount_amount").eq("company_id", companyId).eq("status", "مكتمل").gte("date", start).lt("date", end).order("id");
          if (branchId !== "all") query = query.eq("branch_id", branchId);
          return query.range(from, to);
        }),
        fetchAllRows<any>((from, to) => {
          let query = supabase.from("pos_returns").select("id,branch_id").eq("company_id", companyId).gte("date", start).lt("date", end).order("id");
          if (branchId !== "all") query = query.eq("branch_id", branchId);
          return query.range(from, to);
        }),
      ]);
      const loadLines = async (table: "pos_sale_items" | "pos_return_items", field: "sale_id" | "return_id", parents: any[]) => {
        const lines: any[] = [];
        for (let i = 0; i < parents.length; i += 150) {
          lines.push(...await fetchAllRows<any>((from, to) => supabase.from(table as any).select("*").in(field, parents.slice(i, i + 150).map(parent => parent.id)).order("id").range(from, to)));
        }
        return lines;
      };
      const [saleLines, returnLines] = await Promise.all([loadLines("pos_sale_items", "sale_id", sales), loadLines("pos_return_items", "return_id", returns)]);
      const bySale = new Map<string, any[]>();
      for (const line of saleLines) {
        const lines = bySale.get(line.sale_id) ?? [];
        lines.push(line); bySale.set(line.sale_id, lines);
      }
      const activity: any[] = [];
      for (const sale of sales) {
        for (const line of discountContributionLines(bySale.get(sale.id) ?? [], Number(sale.discount_amount ?? 0))) {
          activity.push({ ...line, branch_id: sale.branch_id });
        }
      }
      const returnMap = new Map(returns.map(record => [record.id, record]));
      for (const line of returnLines) {
        activity.push({ ...line, branch_id: returnMap.get(line.return_id)?.branch_id, quantity: -Number(line.quantity), revenue: -Number(line.total) });
      }
      return { activity, invoiceCount: sales.length, returnCount: returns.length };
    },
  });
}

export function buildContributionItems(source: NonNullable<ReturnType<typeof useContributionSources>["data"]>, activity: any[]): ContributionSourceItem[] {
  return buildHistoricalContributionItems(source.items, activity);
}