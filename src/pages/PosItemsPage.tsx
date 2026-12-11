import React, { useState, useMemo } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, Archive, RotateCcw, Search, Pencil, Trash2 } from "lucide-react";
import { ExportButtons } from "@/components/ExportButtons";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type FilterStatus = "نشط" | "مؤرشف" | "الكل";

export const PosItemsPage: React.FC = () => {
  const { auth } = useAuth();
  const qc = useQueryClient();
  const companyId = auth.profile?.company_id;

  const [open, setOpen] = useState(false);
  const [branchId, setBranchId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [menuEngClass, setMenuEngClass] = useState("");
  const [linkToOtherBranches, setLinkToOtherBranches] = useState(false);
  const [additionalBranchIds, setAdditionalBranchIds] = useState<string[]>([]);
  const [filter, setFilter] = useState<FilterStatus>("نشط");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterBranchId, setFilterBranchId] = useState("all");
  const [filterClass, setFilterClass] = useState<string>("all");
  const [filterCategoryName, setFilterCategoryName] = useState<string>("all");

  // Edit state
  const [editOpen, setEditOpen] = useState(false);
  const [editId, setEditId] = useState("");
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editBranchId, setEditBranchId] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editMenuEngClass, setEditMenuEngClass] = useState("");
  const [editLinkToOtherBranches, setEditLinkToOtherBranches] = useState(false);
  const [editAdditionalBranchIds, setEditAdditionalBranchIds] = useState<string[]>([]);
  const [editOriginalName, setEditOriginalName] = useState("");
  const [editOriginalBranchId, setEditOriginalBranchId] = useState("");
  const [propagateToLinked, setPropagateToLinked] = useState(true);
  const [linkedUpdateBranchIds, setLinkedUpdateBranchIds] = useState<string[]>([]);

  // Fetch branches
  const { data: branches = [] } = useQuery({
    queryKey: ["branches", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("branches").select("*").eq("active", true).order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  // Fetch active categories filtered by selected branch (add dialog)
  const { data: categories = [] } = useQuery({
    queryKey: ["pos-categories-active", companyId, branchId],
    queryFn: async () => {
      let q = supabase.from("categories").select("*").eq("active", true).order("code").order("name");
      if (branchId) q = q.eq("branch_id", branchId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  // Fetch active categories filtered by selected branch (edit dialog)
  const { data: editCategories = [] } = useQuery({
    queryKey: ["pos-categories-active-edit", companyId, editBranchId],
    queryFn: async () => {
      let q = supabase.from("categories").select("*").eq("active", true).order("code").order("name");
      if (editBranchId) q = q.eq("branch_id", editBranchId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  // Fetch items
  const { data: items = [], isLoading } = useQuery({
    queryKey: ["pos-items", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pos_items")
        .select("*, categories!pos_items_category_id_fkey(name), branches!pos_items_branch_id_fkey(name)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  // Helper to find category for a specific branch
  const findCategoryForBranch = (targetBranchId: string, currentCategoryName: string | null, allCategories: any[]) => {
    if (!currentCategoryName) return null;
    // Try to find a category with the same name in the target branch
    const match = allCategories.find((c: any) => c.branch_id === targetBranchId && c.name === currentCategoryName);
    return match?.id || null;
  };

  // Add item
  const addMutation = useMutation({
    mutationFn: async () => {
      const selectedCat = categories.find((c: any) => c.id === categoryId);
      
      // Collect all branch IDs
      const allBranchIds: (string | null)[] = [branchId || null];
      if (linkToOtherBranches && additionalBranchIds.length > 0) {
        for (const bId of additionalBranchIds) {
          if (bId !== branchId) allBranchIds.push(bId);
        }
      }

      // Fetch all active categories to find matches in other branches
      let allCats: any[] = [];
      if (allBranchIds.length > 1) {
        const { data } = await supabase.from("categories").select("*").eq("active", true);
        allCats = data || [];
      }

      for (const bId of allBranchIds) {
        const { data: codeData, error: codeError } = await supabase.rpc("generate_item_code", { p_company_id: companyId!, p_branch_id: bId ?? null });
        if (codeError) throw codeError;

        let catId = categoryId || null;
        let catName = selectedCat?.name || null;
        // For additional branches, try to find matching category
        if (bId !== (branchId || null) && selectedCat) {
          const matchId = findCategoryForBranch(bId!, selectedCat.name, allCats);
          catId = matchId;
          catName = matchId ? selectedCat.name : null;
        }

        const { error } = await supabase.from("pos_items").insert({
          company_id: companyId!, name, price: parseFloat(price) || 0,
          branch_id: bId, category_id: catId,
          category: catName, code: codeData, active: true,
          menu_engineering_class: menuEngClass || null,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pos-items"] });
      const count = linkToOtherBranches ? 1 + additionalBranchIds.filter(b => b !== branchId).length : 1;
      toast.success(count > 1 ? `تم إضافة الصنف في ${count} فروع بنجاح` : "تم إضافة الصنف بنجاح");
      setOpen(false); setName(""); setPrice(""); setBranchId(""); setCategoryId(""); setMenuEngClass(""); setLinkToOtherBranches(false); setAdditionalBranchIds([]);
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Edit item
  const editMutation = useMutation({
    mutationFn: async () => {
      const selectedCat = editCategories.find((c: any) => c.id === editCategoryId);
      const { error } = await supabase.from("pos_items").update({
        name: editName, price: parseFloat(editPrice) || 0,
        branch_id: editBranchId || null, category_id: editCategoryId || null,
        category: selectedCat?.name || null,
        menu_engineering_class: editMenuEngClass || null,
      }).eq("id", editId);
      if (error) throw error;

      // Fetch all active categories once (used by both propagation flows)
      let allCats: any[] = [];
      const needCats =
        (editLinkToOtherBranches && editAdditionalBranchIds.length > 0) ||
        (propagateToLinked && linkedUpdateBranchIds.length > 0);
      if (needCats) {
        const { data } = await supabase.from("categories").select("*").eq("active", true);
        allCats = data || [];
      }

      // Propagate edits to existing linked items in other branches
      let propagatedCount = 0;
      if (propagateToLinked && linkedUpdateBranchIds.length > 0) {
        const linkedItems = items.filter((i: any) =>
          i.id !== editId &&
          (i.name || "").trim() === (editOriginalName || "").trim() &&
          i.branch_id && linkedUpdateBranchIds.includes(i.branch_id) &&
          i.branch_id !== editOriginalBranchId
        );
        for (const sib of linkedItems) {
          let sibCatId: string | null = null;
          let sibCatName: string | null = null;
          if (selectedCat) {
            const matchId = findCategoryForBranch(sib.branch_id, selectedCat.name, allCats);
            sibCatId = matchId;
            sibCatName = matchId ? selectedCat.name : null;
          }
          const { error: upErr } = await supabase.from("pos_items").update({
            name: editName,
            price: parseFloat(editPrice) || 0,
            category_id: sibCatId,
            category: sibCatName,
            menu_engineering_class: editMenuEngClass || null,
          }).eq("id", sib.id);
          if (upErr) throw upErr;
          propagatedCount++;
        }
      }

      // Create copies in additional NEW branches if requested
      let createdCount = 0;
      if (editLinkToOtherBranches && editAdditionalBranchIds.length > 0) {
        for (const bId of editAdditionalBranchIds) {
          if (bId !== editBranchId) {
            const { data: codeData, error: codeError } = await supabase.rpc("generate_item_code", { p_company_id: companyId!, p_branch_id: bId ?? null });
            if (codeError) throw codeError;

            let catId: string | null = null;
            let catName: string | null = null;
            if (selectedCat) {
              const matchId = findCategoryForBranch(bId, selectedCat.name, allCats);
              catId = matchId;
              catName = matchId ? selectedCat.name : null;
            }

            const { error: insertError } = await supabase.from("pos_items").insert({
              company_id: companyId!, name: editName, price: parseFloat(editPrice) || 0,
              branch_id: bId, category_id: catId,
              category: catName, code: codeData, active: true,
              menu_engineering_class: editMenuEngClass || null,
            });
            if (insertError) throw insertError;
            createdCount++;
          }
        }
      }

      return { propagatedCount, createdCount };
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["pos-items"] });
      const parts: string[] = ["تم تعديل الصنف"];
      if (res?.propagatedCount) parts.push(`وتحديث ${res.propagatedCount} فرع مرتبط`);
      if (res?.createdCount) parts.push(`وإضافة الصنف في ${res.createdCount} فرع إضافي`);
      toast.success(parts.join(" "));
      setEditOpen(false);
      setEditLinkToOtherBranches(false);
      setEditAdditionalBranchIds([]);
      setPropagateToLinked(false);
      setLinkedUpdateBranchIds([]);
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Toggle archive
  const archiveMutation = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase.from("pos_items").update({ active: !active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["pos-items"] }); toast.success("تم تحديث الحالة"); },
    onError: (e: any) => toast.error(e.message),
  });

  // Delete state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [hasSales, setHasSales] = useState(false);

  const handleDeleteClick = async (item: any) => {
    const { data: salesData, error } = await supabase
      .from("pos_sale_items")
      .select("id")
      .eq("pos_item_id", item.id)
      .limit(1);
    if (error) { toast.error(error.message); return; }
    setHasSales((salesData || []).length > 0);
    setDeleteTarget(item);
    setDeleteOpen(true);
  };

  const deleteMutation = useMutation({
    mutationFn: async (itemId: string) => {
      // Delete recipes/cost settings first to avoid FK issues
      await supabase.from("recipe_ingredients").delete().in(
        "recipe_id",
        ((await supabase.from("recipes").select("id").eq("menu_item_id", itemId)).data || []).map((r: any) => r.id)
      );
      await supabase.from("recipes").delete().eq("menu_item_id", itemId);
      await supabase.from("pos_item_cost_settings").delete().eq("pos_item_id", itemId);
      const { error } = await supabase.from("pos_items").delete().eq("id", itemId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pos-items"] });
      toast.success("تم حذف الصنف بنجاح");
      setDeleteOpen(false); setDeleteTarget(null); setHasSales(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const openEdit = (item: any) => {
    setEditId(item.id);
    setEditName(item.name);
    setEditPrice(String(item.price));
    setEditBranchId(item.branch_id || "");
    setEditCategoryId(item.category_id || "");
    setEditMenuEngClass(item.menu_engineering_class || "");
    setEditLinkToOtherBranches(false);
    setEditAdditionalBranchIds([]);
    setEditOriginalName(item.name || "");
    setEditOriginalBranchId(item.branch_id || "");
    const linked = items.filter((i: any) =>
      i.id !== item.id &&
      (i.name || "").trim() === (item.name || "").trim() &&
      i.branch_id && i.branch_id !== item.branch_id
    );
    setLinkedUpdateBranchIds(linked.map((i: any) => i.branch_id));
    setPropagateToLinked(linked.length > 0);
    setEditOpen(true);
  };

  const filtered = useMemo(() => {
    let result = items.filter((item: any) => {
      if (filter === "نشط") return item.active;
      if (filter === "مؤرشف") return !item.active;
      return true;
    });
    if (filterBranchId && filterBranchId !== "all") {
      result = result.filter((item: any) => item.branch_id === filterBranchId);
    }
    if (filterClass && filterClass !== "all") {
      result = result.filter((item: any) => (item.menu_engineering_class || "") === filterClass);
    }
    if (filterCategoryName && filterCategoryName !== "all") {
      result = result.filter((item: any) => (item.categories?.name || item.category || "") === filterCategoryName);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter((item: any) =>
        (item.code || "").toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        (item.categories?.name || item.category || "").toLowerCase().includes(q) ||
        String(item.price).includes(q)
      );
    }
    return result;
  }, [items, filter, searchQuery, filterBranchId, filterClass, filterCategoryName]);

  const BranchLinkSection = ({ 
    currentBranchId, isLinked, onLinkChange, selectedIds, onSelectedChange, idPrefix 
  }: { 
    currentBranchId: string; isLinked: boolean; onLinkChange: (v: boolean) => void; 
    selectedIds: string[]; onSelectedChange: (ids: string[]) => void; idPrefix: string;
  }) => {
    if (!currentBranchId || branches.length <= 1) return null;
    return (
      <div className="space-y-3 border rounded-lg p-3 bg-muted/30">
        <div className="flex items-center gap-2">
          <Checkbox
            id={`${idPrefix}-link-branches`}
            checked={isLinked}
            onCheckedChange={(checked) => {
              onLinkChange(!!checked);
              if (!checked) onSelectedChange([]);
            }}
          />
          <Label htmlFor={`${idPrefix}-link-branches`} className="cursor-pointer text-sm">هل تريد ربط الصنف بفروع أخرى؟</Label>
        </div>
        {isLinked && (
          <div className="space-y-2 pr-6">
            <Label className="text-xs text-muted-foreground">اختر الفروع الإضافية</Label>
            {branches.filter((b: any) => b.id !== currentBranchId).map((b: any) => (
              <div key={b.id} className="flex items-center gap-2">
                <Checkbox
                  id={`${idPrefix}-branch-${b.id}`}
                  checked={selectedIds.includes(b.id)}
                  onCheckedChange={(checked) => {
                    onSelectedChange(checked ? [...selectedIds, b.id] : selectedIds.filter(id => id !== b.id));
                  }}
                />
                <Label htmlFor={`${idPrefix}-branch-${b.id}`} className="cursor-pointer text-sm">{b.name}</Label>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">الأصناف</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus size={18} /> إضافة صنف</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader><DialogTitle>إضافة صنف جديد</DialogTitle></DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label>الفرع</Label>
                <Select value={branchId} onValueChange={(v) => { setBranchId(v); setCategoryId(""); }}>
                  <SelectTrigger><SelectValue placeholder="اختر الفرع" /></SelectTrigger>
                  <SelectContent>{branches.map((b: any) => (<SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>))}</SelectContent>
                </Select>
              </div>
              <BranchLinkSection
                currentBranchId={branchId}
                isLinked={linkToOtherBranches}
                onLinkChange={setLinkToOtherBranches}
                selectedIds={additionalBranchIds}
                onSelectedChange={setAdditionalBranchIds}
                idPrefix="add"
              />
              <div className="space-y-2">
                <Label>المجموعة</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger><SelectValue placeholder="اختر المجموعة" /></SelectTrigger>
                  <SelectContent>{categories.map((c: any) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>اسم الصنف</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: قهوة تركي" className="glass-input" />
              </div>
              <div className="space-y-2">
                <Label>السعر</Label>
                <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" className="glass-input" min="0" step="0.01" />
              </div>
              <div className="space-y-2">
                <Label>تصنيف هندسة المنيو</Label>
                <Select value={menuEngClass} onValueChange={setMenuEngClass}>
                  <SelectTrigger><SelectValue placeholder="اختر التصنيف" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="kitchen">Kitchen</SelectItem>
                    <SelectItem value="bar">Bar</SelectItem>
                    <SelectItem value="none">بدون تصنيف</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button className="w-full" disabled={!name.trim() || addMutation.isPending} onClick={() => addMutation.mutate()}>
                {addMutation.isPending ? "جاري الإضافة..." : "حفظ"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>تعديل الصنف</DialogTitle></DialogHeader>
          <div className="space-y-4 pt-2">
            {/* Linked branches - propagate edits */}
            {(() => {
              const linked = items.filter((i: any) =>
                i.id !== editId &&
                (i.name || "").trim() === (editOriginalName || "").trim() &&
                i.branch_id && i.branch_id !== editOriginalBranchId
              );
              if (linked.length === 0) return null;
              return (
                <div className="border rounded-lg p-3 bg-accent/20 space-y-3">
                  <div className="flex items-start gap-2">
                    <Checkbox
                      id="propagate-linked"
                      checked={propagateToLinked}
                      onCheckedChange={(c) => {
                        const v = !!c;
                        setPropagateToLinked(v);
                        if (!v) setLinkedUpdateBranchIds([]);
                        else setLinkedUpdateBranchIds(linked.map((i: any) => i.branch_id));
                      }}
                    />
                    <Label htmlFor="propagate-linked" className="cursor-pointer text-sm leading-5">
                      هذا الصنف مرتبط بفروع أخرى — تطبيق التعديلات (الاسم / السعر / تصنيف المنيو / المجموعة المطابقة) على الفروع المحددة أيضًا
                    </Label>
                  </div>
                  {propagateToLinked && (
                    <div className="space-y-2 pr-6">
                      {linked.map((i: any) => (
                        <div key={i.id} className="flex items-center gap-2">
                          <Checkbox
                            id={`linked-br-${i.branch_id}`}
                            checked={linkedUpdateBranchIds.includes(i.branch_id)}
                            onCheckedChange={(c) => {
                              setLinkedUpdateBranchIds(
                                c
                                  ? Array.from(new Set([...linkedUpdateBranchIds, i.branch_id]))
                                  : linkedUpdateBranchIds.filter((id) => id !== i.branch_id)
                              );
                            }}
                          />
                          <Label htmlFor={`linked-br-${i.branch_id}`} className="cursor-pointer text-sm">
                            {i.branches?.name || "—"}
                          </Label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
            <div className="space-y-2">
              <Label>الفرع</Label>
              <Select value={editBranchId} onValueChange={(v) => { setEditBranchId(v); setEditCategoryId(""); }}>
                <SelectTrigger><SelectValue placeholder="اختر الفرع" /></SelectTrigger>
                <SelectContent>{branches.map((b: any) => (<SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>))}</SelectContent>
              </Select>
            </div>
            <BranchLinkSection
              currentBranchId={editBranchId}
              isLinked={editLinkToOtherBranches}
              onLinkChange={setEditLinkToOtherBranches}
              selectedIds={editAdditionalBranchIds}
              onSelectedChange={setEditAdditionalBranchIds}
              idPrefix="edit"
            />
            <div className="space-y-2">
              <Label>المجموعة</Label>
              <Select value={editCategoryId} onValueChange={setEditCategoryId}>
                <SelectTrigger><SelectValue placeholder="اختر المجموعة" /></SelectTrigger>
                <SelectContent>{editCategories.map((c: any) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>اسم الصنف</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="glass-input" />
            </div>
            <div className="space-y-2">
              <Label>السعر</Label>
              <Input type="number" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} className="glass-input" min="0" step="0.01" />
            </div>
            <div className="space-y-2">
              <Label>تصنيف هندسة المنيو</Label>
              <Select value={editMenuEngClass} onValueChange={setEditMenuEngClass}>
                <SelectTrigger><SelectValue placeholder="اختر التصنيف" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="kitchen">Kitchen</SelectItem>
                  <SelectItem value="bar">Bar</SelectItem>
                  <SelectItem value="none">بدون تصنيف</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full" disabled={!editName.trim() || editMutation.isPending} onClick={() => editMutation.mutate()}>
              {editMutation.isPending ? "جاري الحفظ..." : "حفظ التعديلات"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Search + Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="بحث بالكود أو الاسم أو المجموعة أو السعر..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="glass-input pr-9" />
        </div>
        <Select value={filterBranchId} onValueChange={setFilterBranchId}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="كل الفروع" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الفروع</SelectItem>
            {branches.map((b: any) => (
              <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterCategoryName} onValueChange={setFilterCategoryName}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="كل المجموعات" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل المجموعات</SelectItem>
            {Array.from(new Set(
              items
                .filter((it: any) => filterBranchId === "all" || it.branch_id === filterBranchId)
                .map((it: any) => it.categories?.name || it.category)
                .filter(Boolean)
            )).sort().map((catName: any) => (
              <SelectItem key={catName} value={catName}>{catName}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterClass} onValueChange={setFilterClass}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="كل التصنيفات" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل التصنيفات</SelectItem>
            <SelectItem value="kitchen">Kitchen</SelectItem>
            <SelectItem value="bar">Bar</SelectItem>
            <SelectItem value="none">بدون تصنيف</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          {(["نشط", "مؤرشف", "الكل"] as FilterStatus[]).map((s) => (
            <Button key={s} variant={filter === s ? "default" : "outline"} size="sm" onClick={() => setFilter(s)}>{s}</Button>
          ))}
        </div>
        <ExportButtons
          data={filtered.map((item: any) => ({ code: item.code || "—", name: item.name, category: item.categories?.name || item.category || "—", branch: item.branches?.name || "—", menuClass: item.menu_engineering_class || "—", price: Number(item.price).toFixed(2), status: item.active ? "نشط" : "مؤرشف" }))}
          columns={[{ key: "code", label: "الكود" }, { key: "name", label: "الصنف" }, { key: "category", label: "المجموعة" }, { key: "branch", label: "الفرع" }, { key: "menuClass", label: "تصنيف المنيو" }, { key: "price", label: "السعر" }, { key: "status", label: "الحالة" }]}
          filename="أصناف_نقطة_البيع"
          title="أصناف نقطة البيع"
        />
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-right">الكود</TableHead>
              <TableHead className="text-right">الصنف</TableHead>
              <TableHead className="text-right">المجموعة</TableHead>
              <TableHead className="text-right">الفرع</TableHead>
              <TableHead className="text-right">تصنيف المنيو</TableHead>
              <TableHead className="text-right">السعر</TableHead>
              <TableHead className="text-right">الحالة</TableHead>
              <TableHead className="text-right">الإجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">جاري التحميل...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">لا توجد أصناف</TableCell></TableRow>
            ) : (
              filtered.map((item: any) => (
                <TableRow key={item.id}>
                  <TableCell className="font-mono text-xs text-right">{item.code || "—"}</TableCell>
                  <TableCell className="font-medium text-right">{item.name}</TableCell>
                  <TableCell className="text-right">{item.categories?.name || item.category || "—"}</TableCell>
                  <TableCell className="text-right">{item.branches?.name || "—"}</TableCell>
                  <TableCell className="text-right">
                    {item.menu_engineering_class === "kitchen" ? (
                      <Badge variant="outline">Kitchen</Badge>
                    ) : item.menu_engineering_class === "bar" ? (
                      <Badge variant="outline">Bar</Badge>
                    ) : item.menu_engineering_class === "none" ? (
                      <Badge variant="outline">بدون تصنيف</Badge>
                    ) : "—"}
                  </TableCell>
                  <TableCell className="text-right">{Number(item.price).toFixed(2)}</TableCell>
                  <TableCell className="text-right">
                    <Badge variant={item.active ? "default" : "secondary"} className={item.active ? "bg-[hsl(var(--success))] text-[hsl(var(--success-foreground))]" : "bg-[hsl(var(--warning))] text-[hsl(var(--warning-foreground))]"}>
                      {item.active ? "نشط" : "مؤرشف"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                        <Pencil size={16} className="ml-1" /> تعديل
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => archiveMutation.mutate({ id: item.id, active: item.active })}>
                        {item.active ? (<><Archive size={16} className="ml-1" /> أرشفة</>) : (<><RotateCcw size={16} className="ml-1" /> تفعيل</>)}
                      </Button>
                      {!item.active && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => handleDeleteClick(item)}
                        >
                          <Trash2 size={16} className="ml-1" /> حذف
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Delete confirmation dialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {hasSales ? "لا يمكن حذف هذا الصنف" : "تأكيد حذف الصنف"}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-right">
                {hasSales ? (
                  <p>الصنف <strong>{deleteTarget?.name}</strong> عليه مبيعات سابقة، ولا يمكن حذفه للحفاظ على سجلات المبيعات. يمكنك إبقاؤه مؤرشفاً.</p>
                ) : (
                  <p>هل أنت متأكد من حذف الصنف <strong>{deleteTarget?.name}</strong>؟ سيتم حذف الوصفة المرتبطة وإعدادات التكلفة. لا يمكن التراجع عن هذا الإجراء.</p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            {!hasSales && (
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              >
                {deleteMutation.isPending ? "جاري الحذف..." : "حذف"}
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
