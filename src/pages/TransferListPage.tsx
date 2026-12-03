import React, { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { transferGrandTotal, roundUpWhole } from "@/lib/transferTotals";
import {
  Plus, Search, Eye, Pencil, ToggleLeft, ToggleRight, ArrowLeftRight, Trash2, Printer,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ExportButtons } from "@/components/ExportButtons";
import { useToast } from "@/hooks/use-toast";

type StatusFilter = "all" | "مكتمل" | "مؤرشف" | "edited";

export const TransferListPage: React.FC = () => {
  const { auth } = useAuth();
  const companyId = auth.profile?.company_id;
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ id: string; newStatus: string } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [printOptionsOpen, setPrintOptionsOpen] = useState(false);
  const [printRecord, setPrintRecord] = useState<any>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [combinedMode, setCombinedMode] = useState(false);

  const { data: records = [], isLoading } = useQuery({
    queryKey: ["transfers", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transfers")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const filtered = useMemo(() => {
    let items = records;
    if (statusFilter === "edited") {
      items = items.filter((r: any) => r.is_edited);
    } else if (statusFilter !== "all") {
      items = items.filter((r: any) => r.status === statusFilter);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter((r: any) =>
        (r.record_number || "").toLowerCase().includes(q) ||
        (r.source_name || "").toLowerCase().includes(q) ||
        (r.destination_name || "").toLowerCase().includes(q)
      );
    }
    return items;
  }, [records, statusFilter, search]);

  const handleStatusChange = async () => {
    if (!confirmAction) return;
    const { id, newStatus } = confirmAction;
    const { error } = await supabase.from("transfers").update({ status: newStatus }).eq("id", id);
    if (error) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    } else {
      toast({ title: `تم تغيير الحالة إلى ${newStatus}` });
      queryClient.invalidateQueries({ queryKey: ["transfers"] });
    }
    setShowConfirm(false);
    setConfirmAction(null);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      // Fetch transfer items to reverse stock
      const { data: items } = await supabase.from("transfer_items").select("*").eq("transfer_id", deleteId);
      // Re-fetch latest stock for each item
      if (items && items.length > 0) {
        for (const item of items) {
          if (item.stock_item_id) {
            const { data: si } = await supabase.from("stock_items").select("current_stock, avg_cost").eq("id", item.stock_item_id).single();
            if (si) {
              // No global stock change for transfers, just refresh
            }
          }
        }
      }
      await supabase.from("transfer_items").delete().eq("transfer_id", deleteId);
      await supabase.from("transfers").delete().eq("id", deleteId);
      queryClient.invalidateQueries({ queryKey: ["transfers"] });
      queryClient.invalidateQueries({ queryKey: ["stock-items"] });
      toast({ title: "تم حذف الإذن بنجاح" });
    } catch (err: any) {
      toast({ title: "خطأ", description: err.message, variant: "destructive" });
    }
    setShowDeleteConfirm(false);
    setDeleteId(null);
  };

  const handlePrintTransfer = async (record: any, includeBalance: boolean = true) => {
    setPrintOptionsOpen(false);
    const { data: items } = await supabase
      .from("transfer_items")
      .select("*")
      .eq("transfer_id", record.id)
      .order("name");
    openPrintWindow([{ record, items: items || [] }], includeBalance, `إذن تحويل ${record.record_number || ""}`);
  };

  const handlePrintCombined = async (includeBalance: boolean) => {
    setPrintOptionsOpen(false);
    setCombinedMode(false);
    const chosen = records.filter((r: any) => selectedIds.includes(r.id))
      .sort((a: any, b: any) => String(a.record_number || "").localeCompare(String(b.record_number || "")));
    if (chosen.length === 0) return;
    const { data: items, error } = await supabase
      .from("transfer_items")
      .select("*")
      .in("transfer_id", chosen.map((r: any) => r.id))
      .order("name")
      .range(0, 9999);
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    openPrintWindow(
      chosen.map((record: any) => ({ record, items: (items || []).filter((i: any) => i.transfer_id === record.id) })),
      includeBalance,
      `فواتير مجمعة (${chosen.length})`,
    );
  };

  const openPrintWindow = (groups: { record: any; items: any[] }[], includeBalance: boolean, title: string) => {
    const dateStr = new Date().toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" });
    const logoSrc = `${window.location.origin}/logo.png`;

    const buildSection = (record: any, items: any[]) => {
    let itemsHTML = "";
    let totalQty = 0;
    let totalCostSum = 0;
    items.forEach((item: any, idx: number) => {
      const tc = Number(item.quantity || 0) * Number(item.avg_cost || 0);
      totalQty += Number(item.quantity || 0);
      totalCostSum += tc;
      itemsHTML += `<tr>
        <td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${item.code || "—"}</td>
        <td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:right;">${item.name || "—"}</td>
        <td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${item.unit || "—"}</td>
        ${includeBalance ? `<td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${Number(item.current_stock || 0).toFixed(2)}</td>` : ""}
        <td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${Number(item.quantity || 0).toFixed(2)}</td>
        <td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${Number(item.avg_cost || 0).toFixed(2)}</td>
        <td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${tc.toFixed(2)}</td>
      </tr>`;
    });

    // Totals row
    itemsHTML += `<tr style="font-weight:bold;background:#f5f5f5;">
      <td colspan="${includeBalance ? 5 : 4}" style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">الإجمالي</td>
      <td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${totalQty.toFixed(2)}</td>
      <td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">—</td>
      <td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${totalCostSum.toFixed(2)}</td>
    </tr>`;
    const transportFee = Number(record.transportation_cost || 0);
    const loadingFee = Number(record.loading_cost || 0);
    if (transportFee > 0 || loadingFee > 0) {
      const span = includeBalance ? 7 : 6;
      const row = (label: string, v: string, bold = false) => `<tr style="${bold ? "font-weight:bold;background:#e8e8e8;" : ""}">
        <td colspan="${span}" style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${label}</td>
        <td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${v}</td></tr>`;
      itemsHTML += row("تكلفة النقل", transportFee.toFixed(2));
      itemsHTML += row("تكلفة التحميل", loadingFee.toFixed(2));
      itemsHTML += row("الإجمالي الكلي", String(roundUpWhole(totalCostSum + transportFee + loadingFee)), true);
    }

      const grand = roundUpWhole(totalCostSum + transportFee + loadingFee);
      if (!(transportFee > 0 || loadingFee > 0) && groups.length > 1) {
        itemsHTML += `<tr style="font-weight:bold;background:#e8e8e8;"><td colspan="${includeBalance ? 7 : 6}" style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">الإجمالي الكلي</td><td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${grand}</td></tr>`;
      }
      return { grand, html: `
  <div class="info-grid">
    <div class="info-item"><strong>رقم الإذن:</strong> ${record.record_number || "—"}</div>
    <div class="info-item"><strong>التاريخ:</strong> ${record.date || "—"}</div>
    <div class="info-item"><strong>من (المصدر):</strong> ${record.source_name || "—"}</div>
    <div class="info-item"><strong>إلى (الوجهة):</strong> ${record.destination_name || "—"}</div>
    <div class="info-item"><strong>المنشئ:</strong> ${record.creator_name || "—"}</div>
    <div class="info-item"><strong>الحالة:</strong> ${record.is_edited ? "معدّل" : record.status || "—"}</div>
    ${record.notes ? `<div class="info-item" style="grid-column:span 2;"><strong>ملاحظات:</strong> ${record.notes}</div>` : ""}
  </div>
  <table>
    <thead>
      <tr>
        <th>م</th>
        <th>الكود</th>
        <th>اسم الصنف</th>
        <th>الوحدة</th>
        ${includeBalance ? "<th>الرصيد الحالي</th>" : ""}
        <th>الكمية المحولة</th>
        <th>متوسط التكلفة</th>
        <th>إجمالي التكلفة</th>
      </tr>
    </thead>
    <tbody>${itemsHTML}</tbody>
  </table>` };
    };

    const sections = groups.map(g => buildSection(g.record, g.items));
    const combinedTotal = sections.reduce((s, x) => s + x.grand, 0);
    const summaryHTML = groups.length > 1 ? `
  <h2 style="font-size:14px;margin:10px 0;font-family:'AmiriBold','CairoLocal',sans-serif;">ملخص الفواتير المجمعة</h2>
  <table>
    <thead><tr><th>م</th><th>رقم الإذن</th><th>التاريخ</th><th>من</th><th>إلى</th><th>الإجمالي</th></tr></thead>
    <tbody>
      ${groups.map((g, i) => `<tr><td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${i + 1}</td><td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${g.record.record_number || "—"}</td><td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${g.record.date || "—"}</td><td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${g.record.source_name || "—"}</td><td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${g.record.destination_name || "—"}</td><td style="border:1px solid #000;padding:4px 6px;font-size:10px;text-align:center;">${sections[i].grand.toLocaleString("en-US")}</td></tr>`).join("")}
      <tr style="font-weight:bold;background:#e8e8e8;"><td colspan="5" style="border:1px solid #000;padding:4px 6px;font-size:11px;text-align:center;">إجمالي الفواتير المجمعة</td><td style="border:1px solid #000;padding:4px 6px;font-size:11px;text-align:center;">${combinedTotal.toLocaleString("en-US")}</td></tr>
    </tbody>
  </table>` : "";

    const printHTML = `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    @font-face { font-family:'CairoLocal'; src:url('${window.location.origin}/fonts/Cairo-Regular.ttf') format('truetype'); font-display:swap; }
    @font-face { font-family:'AmiriLocal'; src:url('${window.location.origin}/fonts/Amiri-Regular.ttf') format('truetype'); font-display:swap; }
    @font-face { font-family:'AmiriBold'; src:url('${window.location.origin}/fonts/Amiri-Bold.ttf') format('truetype'); font-display:swap; }
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family:'CairoLocal','AmiriLocal',sans-serif; direction:rtl; padding:20px; color:#000; background:#fff; }
    @media print { @page { size:auto; margin:10mm; } body { padding:0; } }
    .header { text-align:center; margin-bottom:15px; border-bottom:2px solid #000; padding-bottom:10px; display:flex; align-items:center; justify-content:center; gap:10px; }
    .logo { width:80px; height:80px; object-fit:contain; }
    .header h1 { font-size:18px; font-weight:bold; font-family:'AmiriBold','CairoLocal',sans-serif; }
    .header p { font-size:11px; }
    .info-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:15px; border:1px solid #000; padding:10px; }
    .info-item { font-size:11px; }
    .info-item strong { font-family:'AmiriBold','CairoLocal',sans-serif; }
    table { width:100%; border-collapse:collapse; margin-bottom:15px; }
    th { border:1px solid #000; padding:5px 6px; font-size:10px; text-align:center; font-family:'AmiriBold','CairoLocal',sans-serif; background:#f0f0f0; }
    .signatures { display:grid; grid-template-columns:1fr 1fr 1fr; gap:20px; margin-top:30px; }
    .sig-box { text-align:center; border-top:1px solid #000; padding-top:8px; font-size:11px; }
    .footer { text-align:center; margin-top:20px; font-size:9px; border-top:1px solid #000; padding-top:8px; }
  </style>
</head>
<body>
  <div class="header">
    <img src="${logoSrc}" alt="Logo" class="logo" />
    <div>
      <h1>${groups.length > 1 ? "فواتير صرف وتحويل مجمعة" : "إذن صرف وتحويل"}</h1>
      <p>Cost Management System • ${dateStr}</p>
    </div>
  </div>
  ${sections.map(x => x.html).join('<hr style="border:none;border-top:2px dashed #000;margin:18px 0;" />')}
  ${summaryHTML}
  <div class="signatures">
    <div class="sig-box">المُسلّم</div>
    <div class="sig-box">المُستلم</div>
    <div class="sig-box">المدير المسؤول</div>
  </div>
  <div class="footer">Powered by Mohamed Abdel Aal</div>
  <script>
    (async function(){
      try { if(document.fonts && document.fonts.ready) await document.fonts.ready; } catch(e){}
      window.print();
      window.onafterprint = function(){ window.close(); };
    })();
  </script>
</body>
</html>`;

    const w = window.open("", "_blank");
    if (w) { w.document.write(printHTML); w.document.close(); }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "مكتمل":
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-500/15 text-green-400">● مكتمل</span>;
      case "مؤرشف":
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-500/15 text-red-400">● مؤرشف</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-500/15 text-yellow-400">● مسودة</span>;
    }
  };

  const getStatusBadgeWithEdited = (status: string, isEdited: boolean) => {
    if (isEdited) {
      return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/15 text-blue-400">● معدّل</span>;
    }
    return getStatusBadge(status);
  };

  return (
    <div className="space-y-4 animate-fade-in-up">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ArrowLeftRight size={28} className="text-primary" />
          <h1 className="text-2xl font-bold">أذونات الصرف والتحويل</h1>
        </div>
        <Button onClick={() => navigate("/transfers/add")} size="sm">
          <Plus size={14} /> إضافة إذن جديد
        </Button>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="بحث برقم الإذن، المصدر، الوجهة..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pr-9"
          />
        </div>
        <div className="flex gap-1">
          {(["all", "مكتمل", "مؤرشف", "edited"] as StatusFilter[]).map(f => (
            <Button
              key={f}
              variant={statusFilter === f ? "default" : "outline"}
              size="sm"
              onClick={() => setStatusFilter(f)}
            >
              {f === "all" ? "الكل" : f === "edited" ? "معدّل" : f}
            </Button>
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={selectedIds.length < 2}
          onClick={() => { setCombinedMode(true); setPrintOptionsOpen(true); }}
        >
          <Printer size={14} /> طباعة فواتير مجمعة{selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
        </Button>
        <ExportButtons
          data={filtered.map((r: any) => ({ record: r.record_number || "—", date: r.date, from: r.source_name || "—", to: r.destination_name || "—", creator: r.creator_name || "—", status: r.is_edited ? "معدل" : r.status, cost: roundUpWhole(transferGrandTotal(r)).toFixed(0) }))}
          columns={[{ key: "record", label: "رقم الإذن" }, { key: "date", label: "التاريخ" }, { key: "from", label: "من" }, { key: "to", label: "إلى" }, { key: "creator", label: "المنشئ" }, { key: "status", label: "الحالة" }, { key: "cost", label: "إجمالي التكلفة" }]}
          filename="أذونات_التحويل"
          title="أذونات الصرف والتحويل"
        />
      </div>

      <div className="glass-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">
                <Checkbox
                  aria-label="تحديد كل الأذونات"
                  checked={filtered.length > 0 && filtered.every((r: any) => selectedIds.includes(r.id))}
                  onCheckedChange={(v) => setSelectedIds(v ? filtered.map((r: any) => r.id) : [])}
                />
              </TableHead>
              <TableHead className="text-right">رقم الإذن</TableHead>
              <TableHead className="text-right">التاريخ</TableHead>
              <TableHead className="text-right">من</TableHead>
              <TableHead className="text-right">إلى</TableHead>
              <TableHead className="text-right">المنشئ</TableHead>
              <TableHead className="text-right">الحالة</TableHead>
              <TableHead className="text-right">إجمالي التكلفة</TableHead>
              <TableHead className="text-right">الإجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">جاري التحميل...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">لا توجد أذونات تحويل</TableCell></TableRow>
            ) : (
              filtered.map((r: any) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <Checkbox
                      aria-label={`تحديد ${r.record_number || ""}`}
                      checked={selectedIds.includes(r.id)}
                      onCheckedChange={(v) => setSelectedIds(prev => v ? [...prev, r.id] : prev.filter(id => id !== r.id))}
                    />
                  </TableCell>
                  <TableCell className="font-mono text-xs">{r.record_number || "—"}</TableCell>
                  <TableCell>{r.date}</TableCell>
                  <TableCell>{r.source_name || "—"}</TableCell>
                  <TableCell>{r.destination_name || "—"}</TableCell>
                  <TableCell className="text-sm">{r.creator_name || "—"}</TableCell>
                  <TableCell>{getStatusBadgeWithEdited(r.status, r.is_edited)}</TableCell>
                  <TableCell>{roundUpWhole(transferGrandTotal(r)).toLocaleString("en-US")}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => navigate(`/transfers/${r.id}`)}>
                        <Eye size={14} />
                      </Button>
                      {r.status === "مؤرشف" && (
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => navigate(`/transfers/${r.id}?edit=true`)}>
                          <Pencil size={14} />
                        </Button>
                      )}
                      {r.status === "مكتمل" ? (
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => {
                          setConfirmAction({ id: r.id, newStatus: "مؤرشف" });
                          setShowConfirm(true);
                        }}>
                          <ToggleLeft size={14} />
                        </Button>
                      ) : r.status === "مؤرشف" ? (
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => {
                          setConfirmAction({ id: r.id, newStatus: "مكتمل" });
                          setShowConfirm(true);
                        }}>
                          <ToggleRight size={14} />
                        </Button>
                      ) : null}
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setCombinedMode(false); setPrintRecord(r); setPrintOptionsOpen(true); }}>
                        <Printer size={14} />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => { setDeleteId(r.id); setShowDeleteConfirm(true); }}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>تأكيد تغيير الحالة</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            هل تريد تغيير الحالة إلى {confirmAction?.newStatus}؟
          </p>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowConfirm(false)}>إلغاء</Button>
            <Button size="sm" onClick={handleStatusChange}>تأكيد</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>تأكيد الحذف</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">هل تريد حذف هذا الإذن؟ سيتم إعادة تحديث أرصدة المخزون.</p>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowDeleteConfirm(false)}>إلغاء</Button>
            <Button variant="destructive" size="sm" onClick={handleDelete}>حذف</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={printOptionsOpen} onOpenChange={setPrintOptionsOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>خيارات الطباعة</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            هل تريد إظهار خانة "الرصيد الحالي" في ورقة الطباعة؟
          </p>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => combinedMode ? handlePrintCombined(false) : printRecord && handlePrintTransfer(printRecord, false)}>بدون الرصيد</Button>
            <Button size="sm" onClick={() => combinedMode ? handlePrintCombined(true) : printRecord && handlePrintTransfer(printRecord, true)}>مع الرصيد الحالي</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
