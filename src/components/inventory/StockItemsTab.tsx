import React, { useState, useMemo, useEffect } from "react";
import { sortByCode } from "@/lib/shiftReport";
import { useSearchParams } from "react-router-dom";
import { matchesStandardCost, type StandardCostFilter } from "@/lib/stockItemStandardCost";
import { openPrintDocument, printDocument } from "@/lib/transactionPrint";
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
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Pencil, Trash2, Search, Warehouse, Building2, Link2, Package, Shuffle, Layers, CheckCircle2, XCircle, Printer } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ExportButtons } from "@/components/ExportButtons";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { planBulkDepartmentChange, type BulkDepartmentMode } from "@/lib/bulkDepartmentChange";


type FilterStatus = "نشط" | "غير نشط" | "الكل";

const STOCK_UNITS = ["كيلوجرام", "لتر", "كرتونة", "شكارة", "وحدة"];
const RECIPE_UNITS = ["جرام", "مليلتر", "قطعة"];

export const StockItemsTab: React.FC = () => {
  const { auth } = useAuth();
  const qc = useQueryClient();
  const companyId = auth.profile?.company_id;
  const [searchParams, setSearchParams] = useSearchParams();
  const costParam = searchParams.get("standardCost");
  const filterStandardCost: StandardCostFilter = costParam === "with" || costParam === "without" ? costParam : "all";
  const costFilterLabels = { all: "كل التكاليف المعيارية", with: "لها تكلفة معيارية", without: "ليس لها تكلفة معيارية" };

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterStatus>("نشط");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterDepartment, setFilterDepartment] = useState("all");
  const [filterCodePrefix, setFilterCodePrefix] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [submitted, setSubmitted] = useState(false);

  // Bulk link
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkBranches, setBulkBranches] = useState<string[]>([]);
  const [bulkWarehouses, setBulkWarehouses] = useState<string[]>([]);
  const [bulkScope, setBulkScope] = useState<"all" | "filtered">("filtered");
  const [bulkMode, setBulkMode] = useState<"append" | "replace">("append");
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);

  // Bulk department change
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [deptBulkOpen, setDeptBulkOpen] = useState(false);
  const [deptBulkDepartments, setDeptBulkDepartments] = useState<string[]>([]);
  const [deptBulkMode, setDeptBulkMode] = useState<BulkDepartmentMode>("replace");
  const [deptBulkConfirmOpen, setDeptBulkConfirmOpen] = useState(false);

  // Form fields
  const [itemName, setItemName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [standardCost, setStandardCost] = useState("");
  const [stockUnit, setStockUnit] = useState("");
  const [recipeUnit, setRecipeUnit] = useState("");
  const [conversionFactor, setConversionFactor] = useState("");
  const [minLevel, setMinLevel] = useState("");
  const [reorderLevel, setReorderLevel] = useState("");
  const [maxLevel, setMaxLevel] = useState("");
  

  // Location linking
  const [selectedBranches, setSelectedBranches] = useState<string[]>([]);
  const [selectedWarehouses, setSelectedWarehouses] = useState<string[]>([]);

  const { data: categories = [] } = useQuery({
    queryKey: ["inv-categories-active", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("inventory_categories")
        .select("*")
        .eq("active", true)
        .order("name");
      if (error) throw error;
      return data;
    },
    select: sortByCode,
    enabled: !!companyId,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ["departments-active", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("departments")
        .select("*")
        .eq("active", true)
        .order("name");
      if (error) throw error;
      return data;
    },
    select: sortByCode,
    enabled: !!companyId,
  });

  const { data: branches = [] } = useQuery({
    queryKey: ["branches-active", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("branches")
        .select("*")
        .eq("active", true)
        .order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ["warehouses-active", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("warehouses")
        .select("*")
        .eq("active", true)
        .order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const { data: items = [], isLoading, isError } = useQuery({
    queryKey: ["stock-items", companyId],
    queryFn: async () => {
      const rows = [];
      for (let offset = 0; ; ) {
        const { data, error } = await supabase.from("stock_items").select("*")
          .eq("company_id", companyId!).order("created_at", { ascending: true }).order("id")
          .range(offset, offset + 999);
        if (error) throw error;
        if (!data?.length) break;
        rows.push(...data);
        offset += data.length;
      }
      return rows;
    },
    enabled: !!companyId,
  });

  const { data: itemLocations = [] } = useQuery({
    queryKey: ["stock-item-locations", companyId],
    queryFn: async () => {
      const rows = await fetchAllRows<any>((from, to) =>
        supabase.from("stock_item_locations").select("*").range(from, to)
      );
      return rows;
    },
    enabled: !!companyId,
  });


  const { data: itemDepartments = [] } = useQuery({
    queryKey: ["stock-item-departments", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stock_item_departments" as any)
        .select("*");
      if (error) throw error;
      return data as any[];
    },
    enabled: !!companyId,
  });

  const { data: itemCategories = [] } = useQuery({
    queryKey: ["stock-item-categories", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stock_item_categories" as any)
        .select("*");
      if (error) throw error;
      return data as any[];
    },
    enabled: !!companyId,
  });

  const resetForm = () => {
    setItemName("");
    setCategoryId("");
    setSelectedCategories([]);
    setSelectedDepartments([]);
    setStandardCost("");
    setStockUnit("");
    setRecipeUnit("");
    setConversionFactor("");
    setMinLevel("");
    setReorderLevel("");
    setMaxLevel("");
    setSelectedBranches([]);
    setSelectedWarehouses([]);
    setEditId(null);
    setSubmitted(false);
  };

  const saveLocationLinks = async (stockItemId: string) => {
    // Delete existing links
    await supabase.from("stock_item_locations").delete().eq("stock_item_id", stockItemId);

    const rows: any[] = [];
    selectedBranches.forEach((bId) => {
      rows.push({ stock_item_id: stockItemId, branch_id: bId, company_id: companyId });
    });
    selectedWarehouses.forEach((wId) => {
      rows.push({ stock_item_id: stockItemId, warehouse_id: wId, company_id: companyId });
    });

    if (rows.length > 0) {
      const { error } = await supabase.from("stock_item_locations").insert(rows);
      if (error) throw error;
    }
  };

  const saveDepartmentLinks = async (stockItemId: string) => {
    await supabase.from("stock_item_departments" as any).delete().eq("stock_item_id", stockItemId);
    if (selectedDepartments.length > 0) {
      const rows = selectedDepartments.map((dId) => ({
        stock_item_id: stockItemId,
        department_id: dId,
        company_id: companyId,
      }));
      const { error } = await supabase.from("stock_item_departments" as any).insert(rows);
      if (error) throw error;
    }
  };

  const saveCategoryLinks = async (stockItemId: string) => {
    await supabase.from("stock_item_categories" as any).delete().eq("stock_item_id", stockItemId);
    // Always include the primary categoryId, plus any extra selected categories
    const allCats = Array.from(new Set([...(categoryId ? [categoryId] : []), ...selectedCategories]));
    if (allCats.length > 0) {
      const rows = allCats.map((cId) => ({
        stock_item_id: stockItemId,
        category_id: cId,
        company_id: companyId,
      }));
      const { error } = await supabase.from("stock_item_categories" as any).insert(rows);
      if (error) throw error;
    }
  };

  const [originalCategoryId, setOriginalCategoryId] = useState<string>("");

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editId) {
        const categoryChanged = categoryId !== originalCategoryId;
        let newCode: string | undefined;

        // If category changed, regenerate code based on new category
        if (categoryChanged) {
          const selectedCat = categories.find((c: any) => c.id === categoryId);
          const identifierCode = selectedCat?.identifier_code || null;
          const { data: codeData, error: codeError } = await supabase.rpc(
            "generate_stock_item_code",
            { p_company_id: companyId!, p_identifier_code: identifierCode }
          );
          if (codeError) throw codeError;
          newCode = codeData;
        }

        const updateData: any = {
          name: itemName,
          category_id: categoryId || null,
          department_id: selectedDepartments[0] || null,
          standard_cost: parseFloat(standardCost) || 0,
          stock_unit: stockUnit || "كيلوجرام",
          recipe_unit: recipeUnit || null,
          conversion_factor: parseFloat(conversionFactor) || 1,
          min_level: parseFloat(minLevel) || 0,
          reorder_level: parseFloat(reorderLevel) || 0,
          max_level: parseFloat(maxLevel) || 0,
        };
        if (newCode) updateData.code = newCode;

        const { error } = await supabase
          .from("stock_items")
          .update(updateData)
          .eq("id", editId);
        if (error) throw error;
        await saveLocationLinks(editId);
        await saveDepartmentLinks(editId);
        await saveCategoryLinks(editId);
      } else {
        const selectedCat = categories.find((c: any) => c.id === categoryId);
        const identifierCode = selectedCat?.identifier_code || null;

        const { data: codeData, error: codeError } = await supabase.rpc(
          "generate_stock_item_code",
          { p_company_id: companyId!, p_identifier_code: identifierCode }
        );
        if (codeError) throw codeError;

        const { data: inserted, error } = await supabase.from("stock_items").insert({
          company_id: companyId!,
          name: itemName,
          category_id: categoryId || null,
          department_id: selectedDepartments[0] || null,
          standard_cost: parseFloat(standardCost) || 0,
          stock_unit: stockUnit || "كيلوجرام",
          recipe_unit: recipeUnit || null,
          conversion_factor: parseFloat(conversionFactor) || 1,
          min_level: parseFloat(minLevel) || 0,
          reorder_level: parseFloat(reorderLevel) || 0,
          max_level: parseFloat(maxLevel) || 0,
          code: codeData,
        } as any).select("id").single();
        if (error) throw error;
        await saveLocationLinks(inserted.id);
        await saveDepartmentLinks(inserted.id);
        await saveCategoryLinks(inserted.id);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stock-items"] });
      qc.invalidateQueries({ queryKey: ["stock-item-locations"] });
      qc.invalidateQueries({ queryKey: ["stock-item-departments"] });
      qc.invalidateQueries({ queryKey: ["stock-item-categories"] });
      toast.success(editId ? "تم التعديل" : "تم إضافة الصنف");
      setOpen(false);
      resetForm();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase
        .from("stock_items")
        .update({ active: !active })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stock-items"] });
      toast.success("تم تحديث الحالة");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("stock_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stock-items"] });
      qc.invalidateQueries({ queryKey: ["stock-item-locations"] });
      toast.success("تم الحذف");
      setDeleteTarget(null);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const openEdit = (item: any) => {
    setEditId(item.id);
    setItemName(item.name);
    setCategoryId(item.category_id || "");
    setOriginalCategoryId(item.category_id || "");
    const deptLinks = itemDepartments.filter((d: any) => d.stock_item_id === item.id);
    setSelectedDepartments(deptLinks.map((d: any) => d.department_id));
    // Load extra category links (excluding the primary category)
    const catLinks = itemCategories.filter((c: any) => c.stock_item_id === item.id);
    setSelectedCategories(
      catLinks
        .map((c: any) => c.category_id)
        .filter((cid: string) => cid !== item.category_id)
    );
    setStandardCost(String(item.standard_cost || ""));
    setStockUnit(item.stock_unit || "");
    setRecipeUnit(item.recipe_unit || "");
    setConversionFactor(String(item.conversion_factor || ""));
    setMinLevel(String(item.min_level || ""));
    setReorderLevel(String(item.reorder_level || ""));
    setMaxLevel(String(item.max_level || ""));
    // Load linked locations
    const locs = itemLocations.filter((l: any) => l.stock_item_id === item.id);
    setSelectedBranches(locs.filter((l: any) => l.branch_id).map((l: any) => l.branch_id));
    setSelectedWarehouses(locs.filter((l: any) => l.warehouse_id).map((l: any) => l.warehouse_id));
    setSubmitted(false);
    setOpen(true);
  };

  const handleSave = () => {
    setSubmitted(true);
    if (!itemName.trim() || !stockUnit) return;
    saveMutation.mutate();
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteMutation.mutate(deleteTarget.id);
  };

  const getCatName = (id: string | null) => {
    if (!id) return "—";
    return categories.find((c: any) => c.id === id)?.name || "—";
  };

  const getAllCatIdsForItem = (item: any): string[] => {
    const ids = new Set<string>();
    if (item.category_id) ids.add(item.category_id);
    itemCategories
      .filter((c: any) => c.stock_item_id === item.id)
      .forEach((c: any) => ids.add(c.category_id));
    return Array.from(ids);
  };

  const getCatNames = (item: any) => {
    const ids = getAllCatIdsForItem(item);
    if (ids.length === 0) return "—";
    return ids
      .map((id) => categories.find((c: any) => c.id === id)?.name)
      .filter(Boolean)
      .join("، ") || "—";
  };
  const getDepNames = (itemId: string) => {
    const deptLinks = itemDepartments.filter((d: any) => d.stock_item_id === itemId);
    if (deptLinks.length === 0) return "—";
    return deptLinks.map((d: any) => {
      const dep = departments.find((dep: any) => dep.id === d.department_id);
      return dep?.name || "";
    }).filter(Boolean).join("، ") || "—";
  };

  const getLocationNames = (itemId: string) => {
    const locs = itemLocations.filter((l: any) => l.stock_item_id === itemId);
    const names: string[] = [];
    locs.forEach((l: any) => {
      if (l.branch_id) {
        const b = branches.find((br: any) => br.id === l.branch_id);
        if (b) names.push(b.name);
      }
      if (l.warehouse_id) {
        const w = warehouses.find((wr: any) => wr.id === l.warehouse_id);
        if (w) names.push(w.name);
      }
    });
    return names.length > 0 ? names.join("، ") : "—";
  };

  const codePrefixes = useMemo(() => {
    const prefixes = new Set<string>();
    items.forEach((item: any) => {
      if (item.code) {
        const match = item.code.match(/^([A-Za-z]+)_/);
        if (match) prefixes.add(match[1]);
      }
    });
    return Array.from(prefixes).sort();
  }, [items]);

  const parseCode = (code: string | null) => {
    if (!code) return { prefix: "", num: Infinity };
    const match = code.match(/^([A-Za-z]+)_(\d+)$/);
    if (match) return { prefix: match[1], num: parseInt(match[2], 10) };
    return { prefix: code, num: Infinity };
  };

  const filtered = useMemo(() => {
    let result = items.filter((item: any) => {
      if (filter === "نشط") return item.active;
      if (filter === "غير نشط") return !item.active;
      return true;
    });
    result = result.filter((item: any) => matchesStandardCost(item.standard_cost, filterStandardCost));
    if (filterCategory !== "all") {
      result = result.filter((item: any) =>
        getAllCatIdsForItem(item).includes(filterCategory)
      );
    }
    if (filterDepartment !== "all") {
      result = result.filter((item: any) => item.department_id === filterDepartment);
    }
    if (filterCodePrefix !== "all") {
      result = result.filter((item: any) => {
        if (!item.code) return false;
        return item.code.startsWith(filterCodePrefix + "_");
      });
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(
        (item: any) =>
          (item.code || "").toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q)
      );
    }
    result.sort((a: any, b: any) => {
      const pa = parseCode(a.code);
      const pb = parseCode(b.code);
      if (pa.prefix !== pb.prefix) return pa.prefix.localeCompare(pb.prefix);
      return pa.num - pb.num;
    });
    return result;
  }, [items, filter, searchQuery, filterCategory, filterDepartment, filterCodePrefix, filterStandardCost, itemCategories]);

  const exportColumns = [{ key: "code", label: "الكود" }, { key: "name", label: "اسم الصنف" }, { key: "category", label: "المجموعة" }, { key: "department", label: "القسم" }, { key: "unit", label: "وحدة التخزين" }, { key: "cost", label: "التكلفة المعيارية" }, { key: "locations", label: "المواقع" }, { key: "status", label: "الحالة" }];
  const exportRows = isLoading || isError ? [] : filtered.map((item: any) => ({ code: item.code ?? "—", name: item.name, category: getCatNames(item), department: getDepNames(item.id), unit: item.stock_unit, cost: Number(item.standard_cost ?? 0).toFixed(2), locations: getLocationNames(item.id), status: item.active ? "نشط" : "غير نشط" }));
  const exportFilters = [
    { label: "التكلفة المعيارية", value: costFilterLabels[filterStandardCost] },
    { label: "الحالة", value: filter },
    { label: "المجموعة", value: filterCategory === "all" ? "كل المجموعات" : getCatName(filterCategory) },
    { label: "القسم", value: filterDepartment === "all" ? "كل الأقسام" : departments.find((d: any) => d.id === filterDepartment)?.name ?? "—" },
    { label: "الكود", value: filterCodePrefix === "all" ? "كل الأكواد" : filterCodePrefix },
    { label: "البحث", value: searchQuery.trim() },
    { label: "عدد الأصناف", value: String(exportRows.length) },
  ];

  const toggleBranch = (id: string) => {
    setSelectedBranches((prev) => prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]);
  };
  const toggleWarehouse = (id: string) => {
    setSelectedWarehouses((prev) => prev.includes(id) ? prev.filter((w) => w !== id) : [...prev, id]);
  };
  const toggleAllBranches = () => {
    if (selectedBranches.length === branches.length) setSelectedBranches([]);
    else setSelectedBranches(branches.map((b: any) => b.id));
  };
  const toggleAllWarehouses = () => {
    if (selectedWarehouses.length === warehouses.length) setSelectedWarehouses([]);
    else setSelectedWarehouses(warehouses.map((w: any) => w.id));
  };

  const bulkLinkMutation = useMutation({
    mutationFn: async () => {
      const targetItems = bulkScope === "all" ? items : filtered;
      if (targetItems.length === 0) throw new Error("لا توجد أصناف للربط");
      if (bulkBranches.length === 0 && bulkWarehouses.length === 0)
        throw new Error("اختر فرع أو مخزن واحد على الأقل");

      const itemIds = targetItems.map((i: any) => i.id);

      if (bulkMode === "replace") {
        const { error: delErr } = await supabase
          .from("stock_item_locations")
          .delete()
          .in("stock_item_id", itemIds);
        if (delErr) throw delErr;
      }

      // Build rows; if append, skip ones that already exist
      const existing = bulkMode === "append" ? itemLocations : [];
      const rows: any[] = [];
      itemIds.forEach((iid) => {
        bulkBranches.forEach((bId) => {
          const exists = existing.some(
            (l: any) => l.stock_item_id === iid && l.branch_id === bId
          );
          if (!exists) rows.push({ stock_item_id: iid, branch_id: bId, company_id: companyId });
        });
        bulkWarehouses.forEach((wId) => {
          const exists = existing.some(
            (l: any) => l.stock_item_id === iid && l.warehouse_id === wId
          );
          if (!exists) rows.push({ stock_item_id: iid, warehouse_id: wId, company_id: companyId });
        });
      });

      if (rows.length > 0) {
        // chunk to avoid large payloads
        const chunkSize = 500;
        for (let i = 0; i < rows.length; i += chunkSize) {
          const { error } = await supabase
            .from("stock_item_locations")
            .insert(rows.slice(i, i + chunkSize));
          if (error) throw error;
        }
      }
      return { itemsCount: itemIds.length, rowsCount: rows.length };
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["stock-item-locations"] });
      toast.success(`تم ربط ${res.itemsCount} صنف (${res.rowsCount} ارتباط جديد)`);
      setBulkConfirmOpen(false);
      setBulkOpen(false);
      setBulkBranches([]);
      setBulkWarehouses([]);
    },
    onError: (e: any) => {
      toast.error(e.message);
      setBulkConfirmOpen(false);
    },
  });

  // Only items currently shown can be changed, so hidden items are never modified by mistake.
  const selectedItems = useMemo(() => {
    const ids = new Set(selectedItemIds);
    return filtered.filter((item: any) => ids.has(item.id));
  }, [filtered, selectedItemIds]);
  const allFilteredSelected = filtered.length > 0 && selectedItems.length === filtered.length;
  const toggleItemSelection = (id: string) => {
    setSelectedItemIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };
  const toggleAllFiltered = () => {
    setSelectedItemIds(allFilteredSelected ? [] : filtered.map((item: any) => item.id));
  };

  const deptBulkMutation = useMutation({
    mutationFn: async () => {
      if (selectedItems.length === 0) throw new Error("حدد صنفًا واحدًا على الأقل");
      if (deptBulkDepartments.length === 0) throw new Error("اختر قسمًا واحدًا على الأقل");
      const plan = planBulkDepartmentChange({
        items: selectedItems,
        links: itemDepartments,
        departmentIds: deptBulkDepartments,
        mode: deptBulkMode,
      });
      const chunk = <T,>(arr: T[], size: number) => {
        const out: T[][] = [];
        for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
        return out;
      };

      // 1) Add the new links first so no item is ever left without a department.
      for (const part of chunk(plan.linksToAdd, 500)) {
        const { error } = await supabase
          .from("stock_item_departments" as any)
          .upsert(part.map((l) => ({ ...l, company_id: companyId })), { onConflict: "stock_item_id,department_id", ignoreDuplicates: true });
        if (error) throw error;
      }
      // 2) Replace mode: remove links to departments that were not chosen.
      for (const part of chunk(plan.itemIdsToClean, 100)) {
        const { error } = await supabase
          .from("stock_item_departments" as any)
          .delete()
          .in("stock_item_id", part)
          .not("department_id", "in", `(${deptBulkDepartments.join(",")})`);
        if (error) throw error;
      }
      // 3) Main department of the item.
      for (const part of chunk(plan.itemIdsToSetPrimary, 100)) {
        const { error } = await supabase
          .from("stock_items")
          .update({ department_id: plan.primaryDepartmentId })
          .in("id", part);
        if (error) throw error;
      }
      return { count: selectedItems.length };
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["stock-items"] });
      qc.invalidateQueries({ queryKey: ["stock-item-departments"] });
      toast.success(`تم تغيير القسم لعدد ${res.count} صنف`);
      setDeptBulkConfirmOpen(false);
      setDeptBulkOpen(false);
      setDeptBulkDepartments([]);
      setSelectedItemIds([]);
    },
    onError: (e: any) => {
      qc.invalidateQueries({ queryKey: ["stock-items"] });
      qc.invalidateQueries({ queryKey: ["stock-item-departments"] });
      toast.error(e.message);
      setDeptBulkConfirmOpen(false);
    },
  });

  return (
    <div className="space-y-4 mt-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">الأصناف</h2>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="gap-2" onClick={() => setBulkOpen(true)}>
            <Link2 size={18} /> ربط جماعي بالمواقع
          </Button>
          <Button className="gap-2" onClick={() => { resetForm(); setOpen(true); }}>
            <Plus size={18} /> إضافة صنف
          </Button>
        </div>
      </div>

      {/* KPI Boxes */}
      {(() => {
        const activeItems = items.filter((i: any) => i.active);
        const inactiveItems = items.filter((i: any) => !i.active);
        // Build per-department stats respecting active-only base
        const deptStats = departments.map((d: any) => {
          const itemIdsInDept = new Set(
            itemDepartments
              .filter((dl: any) => dl.department_id === d.id)
              .map((dl: any) => dl.stock_item_id)
          );
          const deptItems = activeItems.filter((i: any) => itemIdsInDept.has(i.id));
          // Categories under this dept: group deptItems by their categories
          const catCounts: Record<string, number> = {};
          deptItems.forEach((it: any) => {
            const cats = getAllCatIdsForItem(it);
            if (cats.length === 0) {
              catCounts["__none__"] = (catCounts["__none__"] || 0) + 1;
            } else {
              cats.forEach((cid) => { catCounts[cid] = (catCounts[cid] || 0) + 1; });
            }
          });
          return { dept: d, count: deptItems.length, catCounts };
        });
        const visibleDepts = filterDepartment === "all" ? deptStats : deptStats.filter((s) => s.dept.id === filterDepartment);

        return (
          <div className="space-y-3">
            {/* Top KPI row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="glass-card p-3 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/15 text-primary"><Package size={20} /></div>
                <div>
                  <div className="text-xs text-muted-foreground">إجمالي الأصناف</div>
                  <div className="text-lg font-bold">{items.length}</div>
                </div>
              </div>
              <div className="glass-card p-3 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-600"><CheckCircle2 size={20} /></div>
                <div>
                  <div className="text-xs text-muted-foreground">أصناف نشطة</div>
                  <div className="text-lg font-bold">{activeItems.length}</div>
                </div>
              </div>
              <div className="glass-card p-3 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-red-500/15 text-red-500"><XCircle size={20} /></div>
                <div>
                  <div className="text-xs text-muted-foreground">أصناف غير نشطة</div>
                  <div className="text-lg font-bold">{inactiveItems.length}</div>
                </div>
              </div>
              <div className="glass-card p-3 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-accent/15 text-accent"><Layers size={20} /></div>
                <div>
                  <div className="text-xs text-muted-foreground">الأقسام / المجموعات</div>
                  <div className="text-lg font-bold">{departments.length} / {categories.length}</div>
                </div>
              </div>
            </div>

            {/* Departments → Categories breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {visibleDepts.map(({ dept, count, catCounts }) => (
                <div key={dept.id} className="glass-card p-3 space-y-2">
                  <div className="flex items-center justify-between border-b pb-2">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <Building2 size={16} className="text-primary" />
                      {dept.name}
                    </div>
                    <Badge className="bg-primary/15 text-primary border-primary/30">{count} صنف</Badge>
                  </div>
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {Object.keys(catCounts).length === 0 ? (
                      <div className="text-xs text-muted-foreground py-2 text-center">لا توجد أصناف</div>
                    ) : (
                      Object.entries(catCounts)
                        .sort((a, b) => b[1] - a[1])
                        .map(([cid, cnt]) => {
                          const cat = cid === "__none__" ? null : categories.find((c: any) => c.id === cid);
                          const name = cat ? cat.name : "بدون مجموعة";
                          return (
                            <div key={cid} className="flex justify-between items-center text-xs px-2 py-1 rounded bg-muted/40">
                              <span className="flex items-center gap-1"><Layers size={12} className="text-muted-foreground" /> {name}</span>
                              <span className="font-bold">{cnt}</span>
                            </div>
                          );
                        })
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Search + Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="بحث بالكود أو الاسم..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="glass-input pr-9" />
        </div>
        <Select value={filterCodePrefix} onValueChange={setFilterCodePrefix}>
          <SelectTrigger className="w-40"><SelectValue placeholder="الكود" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الأكواد</SelectItem>
            {codePrefixes.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterDepartment} onValueChange={setFilterDepartment}>
          <SelectTrigger className="w-40"><SelectValue placeholder="القسم" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الأقسام</SelectItem>
            {departments.map((d: any) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-40"><SelectValue placeholder="المجموعة" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل المجموعات</SelectItem>
            {categories.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          {(["نشط", "غير نشط", "الكل"] as FilterStatus[]).map((s) => (
            <Button key={s} variant={filter === s ? "default" : "outline"} size="sm" onClick={() => setFilter(s)}>{s}</Button>
          ))}
        </div>
        <Select value={filterStandardCost} onValueChange={(value) => setSearchParams((previous) => {
          const next = new URLSearchParams(previous);
          if (value === "all") next.delete("standardCost");
          else next.set("standardCost", value);
          return next;
        }, { replace: true })}>
          <SelectTrigger className="w-52" aria-label="فلتر التكلفة المعيارية"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل التكاليف المعيارية</SelectItem>
            <SelectItem value="with">لها تكلفة معيارية</SelectItem>
            <SelectItem value="without">ليس لها تكلفة معيارية</SelectItem>
          </SelectContent>
        </Select>
        <ExportButtons
          data={exportRows}
          columns={exportColumns}
          filters={exportFilters}
          filename="أصناف_المخزون"
          title="أصناف المخزون"
        />
        <Button variant="outline" size="sm" className="gap-1.5" disabled={exportRows.length === 0} onClick={() => {
          try {
            openPrintDocument(printDocument("أصناف المخزون", exportFilters.filter(f => f.value).map(f => [f.label, f.value]), exportColumns.map(c => c.label), exportRows.map(row => exportColumns.map(c => row[c.key])), []));
          } catch (error) { toast.error(error instanceof Error ? error.message : "تعذرت الطباعة"); }
        }}><Printer size={14} /> طباعة</Button>
      </div>
      <p className="text-xs text-muted-foreground">الأصناف الظاهرة: {filtered.length} — «ليس لها تكلفة معيارية» تشمل التكلفة صفر أو غير المسجلة. التصدير والطباعة حسب الفلاتر الحالية.</p>
      {isError && <p className="text-sm text-destructive">تعذر تحميل الأصناف؛ أعد تحميل الصفحة قبل التصدير أو الطباعة.</p>}

      {/* Bulk department change bar */}
      <div className="glass-card px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="text-sm">
          {selectedItems.length > 0 ? (
            <span>تم تحديد <span className="font-bold text-primary">{selectedItems.length}</span> صنف</span>
          ) : (
            <span className="text-muted-foreground">حدد الأصناف من الجدول لتغيير قسمها دفعة واحدة</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {selectedItems.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setSelectedItemIds([])}>إلغاء التحديد</Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            disabled={selectedItems.length === 0}
            onClick={() => { setDeptBulkDepartments([]); setDeptBulkMode("replace"); setDeptBulkOpen(true); }}
          >
            <Shuffle size={16} /> تغيير القسم للمحدد
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox checked={allFilteredSelected} onCheckedChange={toggleAllFiltered} aria-label="تحديد كل الأصناف الظاهرة" />
              </TableHead>
              <TableHead className="text-right">الكود</TableHead>
              <TableHead className="text-right">اسم الصنف</TableHead>
              <TableHead className="text-right">المجموعة</TableHead>
              <TableHead className="text-right">القسم</TableHead>
              <TableHead className="text-right">وحدة التخزين</TableHead>
              <TableHead className="text-right">التكلفة المعيارية</TableHead>
              <TableHead className="text-right">المواقع</TableHead>
              <TableHead className="text-right">الحالة</TableHead>
              <TableHead className="text-right">الإجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">جاري التحميل...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">لا توجد أصناف</TableCell></TableRow>
            ) : (
              filtered.map((item: any) => (
                <TableRow key={item.id} data-state={selectedItemIds.includes(item.id) ? "selected" : undefined}>
                  <TableCell>
                    <Checkbox checked={selectedItemIds.includes(item.id)} onCheckedChange={() => toggleItemSelection(item.id)} aria-label={`تحديد ${item.name}`} />
                  </TableCell>
                  <TableCell className="font-mono text-xs">{item.code || "—"}</TableCell>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell>{getCatNames(item)}</TableCell>
                  <TableCell>{getDepNames(item.id)}</TableCell>
                  <TableCell>{item.stock_unit}</TableCell>
                  <TableCell>{Number(item.standard_cost).toFixed(2)}</TableCell>
                  <TableCell className="text-xs max-w-[200px] truncate" title={getLocationNames(item.id)}>{getLocationNames(item.id)}</TableCell>
                  <TableCell>
                    <Badge variant={item.active ? "default" : "secondary"} className={item.active ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30" : "bg-red-500/15 text-red-500 border-red-500/30"}>
                      {item.active ? "نشط" : "غير نشط"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(item)}><Pencil size={15} /></Button>
                      <Button variant="ghost" size="sm" onClick={() => toggleMutation.mutate({ id: item.id, active: item.active })}>{item.active ? "إيقاف" : "تفعيل"}</Button>
                      <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteTarget(item)}><Trash2 size={15} /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? "تعديل الصنف" : "إضافة صنف جديد"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-6 pt-2">
            {/* Section 1: Basic Data */}
            <div>
              <h3 className="text-sm font-bold text-primary mb-3">البيانات الأساسية</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>اسم الصنف</Label>
                  <Input value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="مثال: دقيق أبيض" className="glass-input" />
                  {submitted && !itemName.trim() && <p className="text-sm text-destructive">هذا الحقل مطلوب</p>}
                </div>
                <div className="space-y-2">
                  <Label>المجموعة الأساسية</Label>
                  <Select value={categoryId} onValueChange={setCategoryId}>
                    <SelectTrigger><SelectValue placeholder="اختر المجموعة" /></SelectTrigger>
                    <SelectContent>
                      {categories.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <p className="text-[10px] text-muted-foreground">تُستخدم في توليد كود الصنف</p>
                </div>
                <div className="space-y-2">
                  <Label>مجموعات إضافية</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-between gap-2">
                        <span>{selectedCategories.length > 0 ? `${selectedCategories.length} مجموعة إضافية` : "اختر مجموعات إضافية"}</span>
                        <Plus size={16} />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-64 p-3" align="start">
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {categories
                          .filter((c: any) => c.id !== categoryId)
                          .map((c: any) => (
                            <div key={c.id} className="flex items-center gap-2">
                              <Checkbox
                                checked={selectedCategories.includes(c.id)}
                                onCheckedChange={() => {
                                  setSelectedCategories((prev) =>
                                    prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                                  );
                                }}
                              />
                              <Label className="text-sm cursor-pointer">{c.name}</Label>
                            </div>
                          ))}
                        {categories.filter((c: any) => c.id !== categoryId).length === 0 && (
                          <p className="text-xs text-muted-foreground text-center py-2">لا توجد مجموعات أخرى</p>
                        )}
                      </div>
                    </PopoverContent>
                  </Popover>
                  {selectedCategories.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {selectedCategories.map((cId) => {
                        const c = categories.find((cat: any) => cat.id === cId);
                        return c ? <Badge key={cId} variant="secondary" className="text-xs">{c.name}</Badge> : null;
                      })}
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>الأقسام التشغيلية</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-between gap-2">
                        <span>{selectedDepartments.length > 0 ? `${selectedDepartments.length} قسم محدد` : "اختر الأقسام"}</span>
                        <Building2 size={16} />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-64 p-3" align="start">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 pb-2 border-b">
                          <Checkbox
                            checked={departments.length > 0 && selectedDepartments.length === departments.length}
                            onCheckedChange={() => {
                              if (selectedDepartments.length === departments.length) setSelectedDepartments([]);
                              else setSelectedDepartments(departments.map((d: any) => d.id));
                            }}
                          />
                          <Label className="text-sm font-medium cursor-pointer">تحديد الكل</Label>
                        </div>
                        {departments.map((d: any) => (
                          <div key={d.id} className="flex items-center gap-2">
                            <Checkbox
                              checked={selectedDepartments.includes(d.id)}
                              onCheckedChange={() => {
                                setSelectedDepartments((prev) =>
                                  prev.includes(d.id) ? prev.filter((id) => id !== d.id) : [...prev, d.id]
                                );
                              }}
                            />
                            <Label className="text-sm cursor-pointer">{d.name}</Label>
                          </div>
                        ))}
                        {departments.length === 0 && (
                          <p className="text-xs text-muted-foreground text-center py-2">لا توجد أقسام</p>
                        )}
                      </div>
                    </PopoverContent>
                  </Popover>
                  {selectedDepartments.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {selectedDepartments.map((dId) => {
                        const d = departments.find((dep: any) => dep.id === dId);
                        return d ? <Badge key={dId} variant="secondary" className="text-xs">{d.name}</Badge> : null;
                      })}
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>التكلفة المعيارية</Label>
                  <Input type="number" value={standardCost} onChange={(e) => setStandardCost(e.target.value)} placeholder="0.00" className="glass-input" min="0" step="0.01" />
                </div>
              </div>
            </div>

            <Separator />

            {/* Section 2: Units */}
            <div>
              <h3 className="text-sm font-bold text-primary mb-3">الوحدات ومعامل التحويل</h3>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>وحدة التخزين</Label>
                  <Select value={stockUnit} onValueChange={setStockUnit}>
                    <SelectTrigger><SelectValue placeholder="اختر" /></SelectTrigger>
                    <SelectContent>
                      {STOCK_UNITS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  {submitted && !stockUnit && <p className="text-sm text-destructive">هذا الحقل مطلوب</p>}
                </div>
                <div className="space-y-2">
                  <Label>وحدة الوصفة</Label>
                  <Select value={recipeUnit} onValueChange={setRecipeUnit}>
                    <SelectTrigger><SelectValue placeholder="اختر" /></SelectTrigger>
                    <SelectContent>
                      {RECIPE_UNITS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>معامل التحويل</Label>
                  <Input type="number" value={conversionFactor} onChange={(e) => setConversionFactor(e.target.value)} placeholder="مثال: 1000" className="glass-input" min="0" />
                  <p className="text-[10px] text-muted-foreground">مثال: 1 كيلوجرام = 1000 جرام</p>
                </div>
              </div>
            </div>

            <Separator />

            {/* Section 3: Stock Levels */}
            <div>
              <h3 className="text-sm font-bold text-primary mb-3">مستويات المخزون</h3>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-red-500"></span>
                    حد أدنى
                  </Label>
                  <Input type="number" value={minLevel} onChange={(e) => setMinLevel(e.target.value)} placeholder="0" className="glass-input" min="0" />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-yellow-500"></span>
                    إعادة الطلب
                  </Label>
                  <Input type="number" value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} placeholder="0" className="glass-input" min="0" />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
                    حد أقصى
                  </Label>
                  <Input type="number" value={maxLevel} onChange={(e) => setMaxLevel(e.target.value)} placeholder="0" className="glass-input" min="0" />
                </div>
              </div>
            </div>

            <Separator />

            {/* Section 4: Location Linking */}
            <div>
              <h3 className="text-sm font-bold text-primary mb-3">ربط الفروع والمخازن بالصنف</h3>
              <div className="flex gap-4">
                {/* Branches Popover */}
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="gap-2 flex-1">
                      <Building2 size={16} />
                      الفروع ({selectedBranches.length})
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-64 p-3" align="start">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 pb-2 border-b">
                        <Checkbox
                          checked={branches.length > 0 && selectedBranches.length === branches.length}
                          onCheckedChange={toggleAllBranches}
                        />
                        <Label className="text-sm font-medium cursor-pointer">تحديد الكل</Label>
                      </div>
                      {branches.map((b: any) => (
                        <div key={b.id} className="flex items-center gap-2">
                          <Checkbox
                            checked={selectedBranches.includes(b.id)}
                            onCheckedChange={() => toggleBranch(b.id)}
                          />
                          <Label className="text-sm cursor-pointer">{b.name}</Label>
                        </div>
                      ))}
                      {branches.length === 0 && (
                        <p className="text-xs text-muted-foreground text-center py-2">لا توجد فروع</p>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>

                {/* Warehouses Popover */}
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="gap-2 flex-1">
                      <Warehouse size={16} />
                      المخازن ({selectedWarehouses.length})
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-64 p-3" align="start">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 pb-2 border-b">
                        <Checkbox
                          checked={warehouses.length > 0 && selectedWarehouses.length === warehouses.length}
                          onCheckedChange={toggleAllWarehouses}
                        />
                        <Label className="text-sm font-medium cursor-pointer">تحديد الكل</Label>
                      </div>
                      {warehouses.map((w: any) => (
                        <div key={w.id} className="flex items-center gap-2">
                          <Checkbox
                            checked={selectedWarehouses.includes(w.id)}
                            onCheckedChange={() => toggleWarehouse(w.id)}
                          />
                          <Label className="text-sm cursor-pointer">{w.name}</Label>
                        </div>
                      ))}
                      {warehouses.length === 0 && (
                        <p className="text-xs text-muted-foreground text-center py-2">لا توجد مخازن</p>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
              {(selectedBranches.length > 0 || selectedWarehouses.length > 0) && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {selectedBranches.map((bId) => {
                    const b = branches.find((br: any) => br.id === bId);
                    return b ? <Badge key={bId} variant="secondary" className="text-xs">{b.name}</Badge> : null;
                  })}
                  {selectedWarehouses.map((wId) => {
                    const w = warehouses.find((wr: any) => wr.id === wId);
                    return w ? <Badge key={wId} variant="outline" className="text-xs">{w.name}</Badge> : null;
                  })}
                </div>
              )}
            </div>

            <Button className="w-full" disabled={saveMutation.isPending} onClick={handleSave}>
              {saveMutation.isPending ? "جاري الحفظ..." : editId ? "تحديث" : "إضافة"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الصنف</AlertDialogTitle>
            <AlertDialogDescription>هل أنت متأكد من حذف "{deleteTarget?.name}"؟</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={(e) => { e.preventDefault(); handleDelete(); }}>
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk Link Dialog */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 size={18} /> ربط جماعي للأصناف بالمواقع
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5 pt-2">
            {/* Scope */}
            <div className="rounded-lg border p-3 space-y-2">
              <Label className="text-sm font-bold text-primary">نطاق الربط</Label>
              <RadioGroup value={bulkScope} onValueChange={(v) => setBulkScope(v as any)} className="space-y-2">
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="filtered" id="scope-filtered" />
                  <Label htmlFor="scope-filtered" className="cursor-pointer text-sm">
                    الأصناف الظاهرة حسب الفلتر الحالي ({filtered.length} صنف)
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="all" id="scope-all" />
                  <Label htmlFor="scope-all" className="cursor-pointer text-sm">
                    جميع الأصناف ({items.length} صنف)
                  </Label>
                </div>
              </RadioGroup>
            </div>

            {/* Mode */}
            <div className="rounded-lg border p-3 space-y-2">
              <Label className="text-sm font-bold text-primary">طريقة الربط</Label>
              <RadioGroup value={bulkMode} onValueChange={(v) => setBulkMode(v as any)} className="space-y-2">
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="append" id="mode-append" />
                  <Label htmlFor="mode-append" className="cursor-pointer text-sm">
                    إضافة للروابط الحالية (الموصى به)
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="replace" id="mode-replace" />
                  <Label htmlFor="mode-replace" className="cursor-pointer text-sm text-destructive">
                    استبدال الروابط الحالية (سيتم حذف كل الروابط القديمة)
                  </Label>
                </div>
              </RadioGroup>
            </div>

            {/* Locations */}
            <div className="grid grid-cols-2 gap-4">
              {/* Branches */}
              <div className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-bold flex items-center gap-2">
                    <Building2 size={14} /> الفروع
                  </Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setBulkBranches(
                        bulkBranches.length === branches.length ? [] : branches.map((b: any) => b.id)
                      )
                    }
                  >
                    {bulkBranches.length === branches.length ? "إلغاء الكل" : "تحديد الكل"}
                  </Button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {branches.length === 0 && (
                    <p className="text-xs text-muted-foreground">لا توجد فروع</p>
                  )}
                  {branches.map((b: any) => (
                    <div key={b.id} className="flex items-center gap-2">
                      <Checkbox
                        checked={bulkBranches.includes(b.id)}
                        onCheckedChange={() =>
                          setBulkBranches((p) =>
                            p.includes(b.id) ? p.filter((x) => x !== b.id) : [...p, b.id]
                          )
                        }
                      />
                      <Label className="text-sm cursor-pointer">{b.name}</Label>
                    </div>
                  ))}
                </div>
              </div>

              {/* Warehouses */}
              <div className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-bold flex items-center gap-2">
                    <Warehouse size={14} /> المخازن
                  </Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setBulkWarehouses(
                        bulkWarehouses.length === warehouses.length ? [] : warehouses.map((w: any) => w.id)
                      )
                    }
                  >
                    {bulkWarehouses.length === warehouses.length ? "إلغاء الكل" : "تحديد الكل"}
                  </Button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {warehouses.length === 0 && (
                    <p className="text-xs text-muted-foreground">لا توجد مخازن</p>
                  )}
                  {warehouses.map((w: any) => (
                    <div key={w.id} className="flex items-center gap-2">
                      <Checkbox
                        checked={bulkWarehouses.includes(w.id)}
                        onCheckedChange={() =>
                          setBulkWarehouses((p) =>
                            p.includes(w.id) ? p.filter((x) => x !== w.id) : [...p, w.id]
                          )
                        }
                      />
                      <Label className="text-sm cursor-pointer">{w.name}</Label>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Summary */}
            <div className="rounded-lg bg-muted/50 p-3 text-sm">
              سيتم ربط{" "}
              <span className="font-bold text-primary">
                {bulkScope === "all" ? items.length : filtered.length}
              </span>{" "}
              صنف بـ{" "}
              <span className="font-bold text-primary">{bulkBranches.length}</span> فرع و{" "}
              <span className="font-bold text-primary">{bulkWarehouses.length}</span> مخزن.
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setBulkOpen(false)}>
                إلغاء
              </Button>
              <Button
                className="flex-1 gap-2"
                disabled={bulkBranches.length === 0 && bulkWarehouses.length === 0}
                onClick={() => setBulkConfirmOpen(true)}
              >
                <Link2 size={16} /> تنفيذ الربط
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={bulkConfirmOpen} onOpenChange={setBulkConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد الربط الجماعي</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من ربط{" "}
              {bulkScope === "all" ? items.length : filtered.length} صنف بـ{" "}
              {bulkBranches.length} فرع و {bulkWarehouses.length} مخزن؟
              {bulkMode === "replace" && (
                <span className="block mt-2 text-destructive font-medium">
                  تنبيه: سيتم حذف كل روابط المواقع الحالية لهذه الأصناف قبل الربط.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              disabled={bulkLinkMutation.isPending}
              onClick={(e) => {
                e.preventDefault();
                bulkLinkMutation.mutate();
              }}
            >
              {bulkLinkMutation.isPending ? "جاري الربط..." : "تأكيد"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Bulk Department Change Dialog */}
      <Dialog open={deptBulkOpen} onOpenChange={setDeptBulkOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shuffle size={18} /> تغيير القسم لعدة أصناف
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="rounded-lg bg-muted/50 p-3 text-sm space-y-2">
              <div>الأصناف المحددة: <span className="font-bold text-primary">{selectedItems.length}</span> صنف</div>
              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                {selectedItems.map((item: any) => (
                  <Badge key={item.id} variant="secondary" className="text-xs font-normal">{item.code ? `${item.code} · ` : ""}{item.name}</Badge>
                ))}
              </div>
            </div>

            <div className="rounded-lg border p-3 space-y-2">
              <Label className="text-sm font-bold text-primary">القسم الجديد</Label>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {departments.length === 0 && <p className="text-xs text-muted-foreground">لا توجد أقسام</p>}
                {departments.map((d: any) => (
                  <div key={d.id} className="flex items-center gap-2">
                    <Checkbox
                      id={`dept-bulk-${d.id}`}
                      checked={deptBulkDepartments.includes(d.id)}
                      onCheckedChange={() =>
                        setDeptBulkDepartments((p) => p.includes(d.id) ? p.filter((x) => x !== d.id) : [...p, d.id])
                      }
                    />
                    <Label htmlFor={`dept-bulk-${d.id}`} className="text-sm cursor-pointer">{d.name}</Label>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border p-3 space-y-2">
              <Label className="text-sm font-bold text-primary">طريقة التغيير</Label>
              <RadioGroup value={deptBulkMode} onValueChange={(v) => setDeptBulkMode(v as BulkDepartmentMode)} className="space-y-2">
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="replace" id="dept-mode-replace" />
                  <Label htmlFor="dept-mode-replace" className="cursor-pointer text-sm">نقل الأصناف للقسم المختار بدل قسمها الحالي</Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="append" id="dept-mode-append" />
                  <Label htmlFor="dept-mode-append" className="cursor-pointer text-sm">إضافة القسم المختار مع الإبقاء على القسم الحالي</Label>
                </div>
              </RadioGroup>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setDeptBulkOpen(false)}>إلغاء</Button>
              <Button
                className="flex-1 gap-2"
                disabled={deptBulkDepartments.length === 0 || selectedItems.length === 0}
                onClick={() => setDeptBulkConfirmOpen(true)}
              >
                <Shuffle size={16} /> تنفيذ التغيير
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deptBulkConfirmOpen} onOpenChange={setDeptBulkConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد تغيير القسم</AlertDialogTitle>
            <AlertDialogDescription>
              {deptBulkMode === "replace" ? "سيتم نقل" : "سيتم إضافة"} {selectedItems.length} صنف {deptBulkMode === "replace" ? "إلى" : "لقسم"}{" "}
              «{deptBulkDepartments.map((id) => departments.find((d: any) => d.id === id)?.name).filter(Boolean).join("، ")}».
              {deptBulkMode === "replace" && (
                <span className="block mt-2 text-destructive font-medium">سيتم إلغاء ارتباط هذه الأصناف بأقسامها الحالية.</span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              disabled={deptBulkMutation.isPending}
              onClick={(e) => { e.preventDefault(); deptBulkMutation.mutate(); }}
            >
              {deptBulkMutation.isPending ? "جاري الحفظ..." : "تأكيد"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
