import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { JobRoleSelect } from "@/components/JobRoleSelect";
import { resolveJobRoleSelection } from "@/lib/jobRoleSelection";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import {
  Users, UserCheck, Plus, Eye, CalendarIcon, Clock, KeyRound, Trash2, AlertTriangle, RotateCcw
} from "lucide-react";
import { ExportButtons } from "@/components/ExportButtons";

const ALL_PERMISSIONS = [
  { key: "dashboard", label: "لوحة التحكم" },
  { key: "pos", label: "نقطة البيع" },
  { key: "view_pos_stats", label: "عرض إحصائيات الشيفت (POS)" },
  { key: "sales_management", label: "إدارة المبيعات" },
  { key: "call_center", label: "الكول سنتر" },
  { key: "inventory", label: "إدارة المخزون" },
  { key: "transfers", label: "أذونات الصرف والتحويل" },
  { key: "stocktake", label: "جرد المخزون" },
  { key: "recipes", label: "الوصفات والإنتاج" },
  { key: "production", label: "عمليات الإنتاج" },
  { key: "waste", label: "الهالك" },
  { key: "purchases", label: "المشتريات" },
  { key: "costing", label: "تحليل التكاليف" },
  { key: "variance-analysis", label: "تحليل الانحرافات" },
  { key: "menu-costing", label: "تكلفة المنيو" },
  { key: "menu-engineering", label: "هندسة المنيو" },
  { key: "cost-adjustment", label: "تعديل التكاليف" },
  { key: "pnl", label: "قائمة P&L" },
  { key: "reports", label: "التقارير" },
  { key: "settings", label: "الإعدادات" },
];

export const SettingsUsersPage: React.FC = () => {
  const { auth } = useAuth();
  const companyId = auth.profile?.company_id;
  const queryClient = useQueryClient();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"account" | "permissions">("account");
  const [detailUser, setDetailUser] = useState<any>(null);

  // Password change dialog
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [passwordTargetUser, setPasswordTargetUser] = useState<any>(null);
  const [newPassword, setNewPassword] = useState("");

  // Delete confirm dialog
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deleteTargetUser, setDeleteTargetUser] = useState<any>(null);

  // Reset data dialogs (3 steps)
  const [resetStep, setResetStep] = useState(0); // 0=closed, 1=first confirm, 2=second confirm, 3=type confirm
  const [resetTargetUser, setResetTargetUser] = useState<any>(null);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [isResetting, setIsResetting] = useState(false);

  // Form state
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formJobRoleId, setFormJobRoleId] = useState("");
  const [formBranchId, setFormBranchId] = useState("");
  const [formStatus, setFormStatus] = useState(true);
  const [formPermissions, setFormPermissions] = useState<string[]>(["dashboard"]);
  const [formSubscriptionType, setFormSubscriptionType] = useState("unlimited");
  const [formSubscriptionMinutes, setFormSubscriptionMinutes] = useState<number | "">("");
  const [formSubscriptionStart, setFormSubscriptionStart] = useState<Date | undefined>();
  const [formSubscriptionEnd, setFormSubscriptionEnd] = useState<Date | undefined>();
  const [formAvatarUrl, setFormAvatarUrl] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);

  // Queries
  const { data: profiles, isLoading } = useQuery({
    queryKey: ["settings-users", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*, branches:branch_id(name), job_roles:job_role_id(name)")
        .eq("company_id", companyId!)
        .order("created_at", { ascending: true });
      if (error) throw error;

      // Fetch system roles (owner/admin) for all users to merge into display
      const userIds = (data || []).map((p: any) => p.user_id).filter(Boolean);
      const rolesMap: Record<string, string[]> = {};
      if (userIds.length > 0) {
        const { data: rolesData } = await supabase
          .from("user_roles")
          .select("user_id, role")
          .in("user_id", userIds);
        (rolesData || []).forEach((r: any) => {
          if (!rolesMap[r.user_id]) rolesMap[r.user_id] = [];
          rolesMap[r.user_id].push(r.role);
        });
      }

      return (data || []).map((p: any) => ({ ...p, _system_roles: rolesMap[p.user_id] || [] }));
    },
    enabled: !!companyId,
  });

  // Helper: display role label (Owner/Admin take precedence over job role)
  const getRoleLabel = (user: any) => {
    const sysRoles: string[] = user._system_roles || [];
    const jobRoleName = (user.job_roles as any)?.name;
    if (sysRoles.includes("owner")) return "Owner";
    if (sysRoles.includes("admin")) return "مدير نظام";
    return jobRoleName || "—";
  };

  const { data: branches } = useQuery({
    queryKey: ["branches", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("branches").select("*").eq("company_id", companyId!).eq("active", true);
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const { data: jobRoles } = useQuery({
    queryKey: ["job-roles", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("job_roles").select("*").eq("company_id", companyId!).eq("active", true);
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const { data: companyData } = useQuery({
    queryKey: ["company", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("companies").select("name, code, max_users, max_branches, max_warehouses").eq("id", companyId!).single();
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const totalUsers = profiles?.length || 0;
  const activeUsers = profiles?.filter((p) => p.status === "نشط").length || 0;

  const resetForm = () => {
    setFormName("");
    setFormEmail("");
    setFormPassword("");
    setFormJobRoleId("");
    setFormBranchId("");
    setFormStatus(true);
    setFormPermissions(["dashboard"]);
    setFormSubscriptionType("unlimited");
    setFormSubscriptionMinutes("");
    setFormSubscriptionStart(undefined);
    setFormSubscriptionEnd(undefined);
    setFormAvatarUrl(null);
    setActiveTab("account");
    setDetailUser(null);
  };

  const [isLimitDialogOpen, setIsLimitDialogOpen] = useState(false);
  const [upgradeLoading, setUpgradeLoading] = useState(false);

  const maxUsers = (companyData as any)?.max_users ?? 5;

  const sendUpgradeRequest = async () => {
    if (!companyData || !auth.profile) return;
    setUpgradeLoading(true);
    try {
      const { error } = await supabase.from("support_tickets").insert({
        company_id: companyId!,
        company_name: (companyData as any).name,
        company_code: (companyData as any).code,
        sender_id: auth.profile.user_id,
        sender_name: auth.profile.full_name,
        subject: "طلب ترقية حساب",
        message: `اهلا انا مدير شركه ${(companyData as any).name} المشترك معك في السيستم\nاريد ترقيه حسابي لتزويد limit المستخدمين\nدا كود شركتي ${(companyData as any).code}\nشكرا`,
      });
      if (error) throw error;
      toast.success("تم إرسال طلب الترقية بنجاح");
      setIsLimitDialogOpen(false);
    } catch (e: any) {
      toast.error(e.message || "حدث خطأ");
    } finally {
      setUpgradeLoading(false);
    }
  };

  const openAddDialog = () => {
    if (totalUsers >= maxUsers) {
      setIsLimitDialogOpen(true);
      return;
    }
    resetForm();
    setIsDialogOpen(true);
  };

  const openDetailDialog = (user: any) => {
    setDetailUser(user);
    setFormName(user.full_name);
    setFormEmail(user.email);
    setFormPassword("");
    setFormJobRoleId(user.job_role_id || "");
    setFormBranchId(user.branch_id || "");
    setFormStatus(user.status === "نشط");
    setFormPermissions(user.permissions || ["dashboard"]);
    setFormSubscriptionType(user.subscription_type || "unlimited");
    setFormSubscriptionMinutes(user.subscription_minutes || "");
    setFormSubscriptionStart(user.subscription_start ? new Date(user.subscription_start) : undefined);
    setFormSubscriptionEnd(user.subscription_end ? new Date(user.subscription_end) : undefined);
    setFormAvatarUrl(user.avatar_url || null);
    setActiveTab("account");
    setIsDialogOpen(true);
  };

  const togglePermission = (key: string) => {
    setFormPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const createUser = useMutation({
    mutationFn: async () => {
      if (!formName || !formEmail || !formPassword) throw new Error("الاسم والبريد وكلمة المرور مطلوبين");

      // Hard limit guard (applies to everyone including system admins)
      {
        const { count: liveCount } = await supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("company_id", companyId!);
        const { data: liveCompany } = await supabase
          .from("companies")
          .select("max_users")
          .eq("id", companyId!)
          .single();
        const liveMax = (liveCompany as any)?.max_users ?? 5;
        if ((liveCount ?? 0) >= liveMax) {
          throw new Error(`لقد وصلت للحد الأقصى المسموح به للمستخدمين (${liveMax}). يرجى رفع الحد من إدارة الشركات أولاً.`);
        }
      }

      const jobRoleId = await resolveJobRoleSelection(formJobRoleId, companyId, formPermissions);
      const { data: userCode } = await supabase.rpc("generate_user_code", { p_company_id: companyId ?? "" });

      const res = await supabase.functions.invoke("create-admin-user", {
        body: {
          email: formEmail,
          password: formPassword,
          full_name: formName,
          company_id: companyId,
          role: "مستخدم",
          permissions: formPermissions,
          branch_id: formBranchId || null,
          job_role_id: jobRoleId,
          user_code: userCode,
          status: formStatus ? "نشط" : "موقف",
          subscription_type: formSubscriptionType,
          subscription_minutes: formSubscriptionType === "minutes" ? formSubscriptionMinutes : null,
          subscription_start: formSubscriptionType === "date_range" && formSubscriptionStart ? formSubscriptionStart.toISOString() : null,
          subscription_end: formSubscriptionType === "date_range" && formSubscriptionEnd ? formSubscriptionEnd.toISOString() : null,
        },
      });

      // قراءة body الخطأ لو السيرفر رجّع non-2xx (مثل 403 لتجاوز الحد)
      if (res.error) {
        let errorMsg = res.error.message || "حدث خطأ";
        try {
          const ctx: any = (res.error as any).context;
          if (ctx && typeof ctx.json === "function") {
            const body = await ctx.json();
            if (body?.error) errorMsg = body.error;
          } else if (ctx && typeof ctx.text === "function") {
            const txt = await ctx.text();
            try {
              const parsed = JSON.parse(txt);
              if (parsed?.error) errorMsg = parsed.error;
            } catch { /* ignore parse error */ }
          }
        } catch { /* ignore extraction error */ }
        throw new Error(errorMsg);
      }
      if (res.data?.error) throw new Error(res.data.error);
      return res.data;
    },
    onSuccess: () => {
      toast.success("تم إضافة المستخدم بنجاح");
      setIsDialogOpen(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ["job-roles"] });
      queryClient.invalidateQueries({ queryKey: ["settings-users"] });
    },
    onError: (e: any) => {
      const msg = e?.message || "حدث خطأ";
      // إذا كان الخطأ متعلق بحد المستخدمين، اعرض الـ Dialog المنبثق بدل الـ toast
      if (msg.includes("الحد الأقصى") || msg.includes("max_users")) {
        setIsDialogOpen(false);
        setIsLimitDialogOpen(true);
        queryClient.invalidateQueries({ queryKey: ["job-roles"] });
      queryClient.invalidateQueries({ queryKey: ["settings-users"] });
        queryClient.invalidateQueries({ queryKey: ["company"] });
      } else {
        toast.error(msg);
      }
    },
  });

  const updateUser = useMutation({
    mutationFn: async () => {
      if (!detailUser) return;
      const jobRoleId = await resolveJobRoleSelection(formJobRoleId, companyId, formPermissions);
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: formName,
          branch_id: formBranchId || null,
          job_role_id: jobRoleId,
          status: formStatus ? "نشط" : "موقف",
          permissions: formPermissions,
          avatar_url: formAvatarUrl,
          subscription_type: formSubscriptionType,
          subscription_minutes: formSubscriptionType === "minutes" ? (formSubscriptionMinutes as number) : null,
          subscription_start: formSubscriptionType === "date_range" && formSubscriptionStart ? formSubscriptionStart.toISOString() : null,
          subscription_end: formSubscriptionType === "date_range" && formSubscriptionEnd ? formSubscriptionEnd.toISOString() : null,
        } as any)
        .eq("id", detailUser.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("تم تحديث المستخدم بنجاح");
      setIsDialogOpen(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ["job-roles"] });
      queryClient.invalidateQueries({ queryKey: ["settings-users"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const changePassword = useMutation({
    mutationFn: async () => {
      if (!passwordTargetUser || !newPassword) throw new Error("كلمة المرور مطلوبة");
      const res = await supabase.functions.invoke("manage-user", {
        body: {
          action: "change_password",
          target_user_id: passwordTargetUser.user_id,
          new_password: newPassword,
        },
      });
      if (res.error) throw new Error(res.error.message || "حدث خطأ");
      if (res.data?.error) throw new Error(res.data.error);
    },
    onSuccess: () => {
      toast.success("تم تغيير كلمة المرور بنجاح");
      setIsPasswordDialogOpen(false);
      setPasswordTargetUser(null);
      setNewPassword("");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteUser = useMutation({
    mutationFn: async () => {
      if (!deleteTargetUser) return;
      const res = await supabase.functions.invoke("manage-user", {
        body: {
          action: "delete_user",
          target_user_id: deleteTargetUser.user_id,
        },
      });
      if (res.error) throw new Error(res.error.message || "حدث خطأ");
      if (res.data?.error) throw new Error(res.data.error);
    },
    onSuccess: () => {
      toast.success("تم حذف المستخدم بنجاح");
      setIsDeleteDialogOpen(false);
      setDeleteTargetUser(null);
      queryClient.invalidateQueries({ queryKey: ["job-roles"] });
      queryClient.invalidateQueries({ queryKey: ["settings-users"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleSave = () => {
    if (detailUser) {
      updateUser.mutate();
    } else {
      createUser.mutate();
    }
  };

  const handleResetData = async () => {
    if (resetConfirmText !== "تصفير") return;
    setIsResetting(true);
    try {
      const res = await supabase.functions.invoke("reset-company-data", {
        body: { company_id: companyId },
      });
      if (res.error) throw new Error(res.error.message || "حدث خطأ");
      if (res.data?.error) throw new Error(res.data.error);
      toast.success("تم تصفير جميع البيانات بنجاح");
      queryClient.invalidateQueries();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setIsResetting(false);
      setResetStep(0);
      setResetTargetUser(null);
      setResetConfirmText("");
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="glass-card">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center">
              <Users className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">إجمالي المستخدمين</p>
              <p className="text-2xl font-black text-foreground">{totalUsers}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="w-12 h-12 rounded-xl bg-success/20 flex items-center justify-center">
              <UserCheck className="h-6 w-6 text-success" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">المستخدمين النشطين</p>
              <p className="text-2xl font-black text-foreground">{activeUsers}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card flex items-center justify-center">
          <CardContent className="p-5">
            <Button className="gradient-primary text-primary-foreground font-bold gap-2" onClick={openAddDialog}>
              <Plus className="h-5 w-5" />
              إضافة مستخدم جديد
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Users Table */}
      <div className="flex justify-end mb-2">
        <ExportButtons
          data={(profiles || []).map((u: any) => ({ code: u.user_code || "—", name: u.full_name, email: u.email, role: getRoleLabel(u), branch: (u.branches as any)?.name || "—", status: u.status }))}
          columns={[{ key: "code", label: "الكود" }, { key: "name", label: "الاسم" }, { key: "email", label: "البريد الإلكتروني" }, { key: "role", label: "الدور الوظيفي" }, { key: "branch", label: "الفرع" }, { key: "status", label: "الحالة" }]}
          filename="المستخدمين"
          title="المستخدمين"
        />
      </div>
      <Card className="glass-card">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">الكود</TableHead>
                <TableHead className="text-right">الاسم</TableHead>
                <TableHead className="text-right">البريد الإلكتروني</TableHead>
                <TableHead className="text-right">الدور الوظيفي</TableHead>
                <TableHead className="text-right">الفرع</TableHead>
                <TableHead className="text-right">الحالة</TableHead>
                <TableHead className="text-right">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-10 text-muted-foreground">جاري التحميل...</TableCell>
                </TableRow>
              ) : profiles?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-10 text-muted-foreground">لا يوجد مستخدمين</TableCell>
                </TableRow>
              ) : (
                profiles?.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-mono text-xs">{user.user_code || "—"}</TableCell>
                    <TableCell className="font-semibold">{user.full_name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground" dir="ltr">{user.email}</TableCell>
                    <TableCell>{getRoleLabel(user)}</TableCell>
                    <TableCell>{(user.branches as any)?.name || "—"}</TableCell>
                    <TableCell>
                      <Badge variant={user.status === "نشط" ? "default" : "destructive"} className="text-xs">
                        {user.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" className="gap-1" onClick={() => openDetailDialog(user)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setPasswordTargetUser(user);
                            setNewPassword("");
                            setIsPasswordDialogOpen(true);
                          }}
                        >
                          <KeyRound className="h-4 w-4" />
                        </Button>
                         {user.user_id !== auth.user?.id && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => {
                              setDeleteTargetUser(user);
                              setIsDeleteDialogOpen(true);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-orange-600 hover:text-orange-700"
                          title="تصفير الداتا"
                          onClick={() => {
                            setResetTargetUser(user);
                            setResetStep(1);
                            setResetConfirmText("");
                          }}
                        >
                          <RotateCcw className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add/Edit User Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) { setIsDialogOpen(false); resetForm(); } else setIsDialogOpen(true); }}>
        <DialogContent className="max-w-2xl h-[90vh] overflow-hidden flex flex-col" dir="rtl">
          <DialogHeader>
            <DialogTitle>{detailUser ? "تعديل المستخدم" : "إضافة مستخدم جديد"}</DialogTitle>
          </DialogHeader>

          <div className="flex gap-2 border-b border-border pb-2">
            <Button variant={activeTab === "account" ? "default" : "ghost"} size="sm" onClick={() => setActiveTab("account")}>
              بيانات الحساب
            </Button>
            <Button variant={activeTab === "permissions" ? "default" : "ghost"} size="sm" onClick={() => setActiveTab("permissions")}>
              صلاحيات الوصول
            </Button>
          </div>

          <ScrollArea className="flex-1 min-h-0 px-1 overflow-y-auto">
            {activeTab === "account" && (
              <div className="space-y-4 py-2">

                <div className="space-y-2">
                  <Label>الاسم الكامل *</Label>
                  <Input className="glass-input" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="اسم المستخدم" />
                </div>

                {!detailUser && (
                  <>
                    <div className="space-y-2">
                      <Label>البريد الإلكتروني *</Label>
                      <Input className="glass-input" type="email" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} placeholder="email@example.com" dir="ltr" />
                    </div>
                    <div className="space-y-2">
                      <Label>كلمة المرور *</Label>
                      <Input className="glass-input" type="password" value={formPassword} onChange={(e) => setFormPassword(e.target.value)} placeholder="كلمة المرور" dir="ltr" />
                    </div>
                  </>
                )}

                <div className="space-y-2">
                  <Label>اسم الشركة</Label>
                  <Input className="glass-input" value={companyData?.name || ""} disabled />
                </div>

                <div className="space-y-2">
                  <Label>الدور الوظيفي</Label>
                  <JobRoleSelect value={formJobRoleId} roles={jobRoles} onChange={(value, permissions) => {
                    setFormJobRoleId(value);
                    if (!value.startsWith("custom:") || !formJobRoleId.startsWith("custom:")) setFormPermissions(permissions);
                  }} />
                </div>

                <div className="space-y-2">
                  <Label>الفرع</Label>
                  <Select value={formBranchId} onValueChange={setFormBranchId}>
                    <SelectTrigger className="glass-input"><SelectValue placeholder="اختر الفرع" /></SelectTrigger>
                    <SelectContent>
                      {branches?.map((b) => (
                        <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl border border-border/50 bg-muted/30">
                  <Label>حالة الحساب</Label>
                  <div className="flex items-center gap-2">
                    <span className={cn("text-sm", formStatus ? "text-success" : "text-destructive")}>
                      {formStatus ? "نشط" : "موقف"}
                    </span>
                    <Switch checked={formStatus} onCheckedChange={async (checked) => {
                      setFormStatus(checked);
                      if (detailUser) {
                        const newStatus = checked ? "نشط" : "موقف";
                        const { error } = await supabase
                          .from("profiles")
                          .update({ status: newStatus })
                          .eq("id", detailUser.id);
                        if (error) {
                          toast.error("فشل تحديث حالة الحساب");
                          setFormStatus(!checked);
                        } else {
                          toast.success(`تم تغيير حالة الحساب إلى "${newStatus}"`);
                          queryClient.invalidateQueries({ queryKey: ["job-roles"] });
      queryClient.invalidateQueries({ queryKey: ["settings-users"] });
                        }
                      }
                    }} dir="ltr" />
                  </div>
                </div>

                {detailUser && (
                  <div className="space-y-2">
                    <Label>كلمة مرور نقطة البيع (POS Password)</Label>
                    <Input
                      className="glass-input"
                      type="text"
                      value={(detailUser as any)?.pos_password || ""}
                      onChange={async (e) => {
                        const val = e.target.value;
                        const { error } = await supabase
                          .from("profiles")
                          .update({ pos_password: val || null } as any)
                          .eq("id", detailUser.id);
                        if (!error) {
                          setDetailUser({ ...detailUser, pos_password: val });
                          queryClient.invalidateQueries({ queryKey: ["job-roles"] });
      queryClient.invalidateQueries({ queryKey: ["settings-users"] });
                        }
                      }}
                      placeholder="اتركه فارغاً لإلغاء الحماية"
                      dir="ltr"
                    />
                    <p className="text-xs text-muted-foreground">يستخدم عند فتح وإغلاق الشيفت في نقطة البيع</p>
                  </div>
                )}

                <div className="space-y-3 p-3 rounded-xl border border-border/50 bg-muted/30">
                  <Label className="font-bold">مدة الاشتراك</Label>
                  {/* Avatar upload - قسم صورة المستخدم */}
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
                    <div className="flex items-center gap-3">
                      {formAvatarUrl ? (
                        <img src={formAvatarUrl} alt="avatar" className="w-12 h-12 rounded-full object-cover border-2 border-primary/30 shadow-md" />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/60 to-primary flex items-center justify-center text-primary-foreground text-lg font-bold shadow-md">
                          {(formName || "U").charAt(0)}
                        </div>
                      )}
                      <div>
                        <Label className="font-bold">قسم رفع صورة المستخدم</Label>
                        <p className="text-[10px] text-muted-foreground">JPG/PNG • أقصى حجم 5MB</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="file"
                        accept="image/*"
                        id="avatar-upload"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 5 * 1024 * 1024) {
                            toast.error("حجم الصورة أكبر من 5MB");
                            return;
                          }
                          setAvatarUploading(true);
                          try {
                            const dataUrl = await new Promise<string>((resolve, reject) => {
                              const reader = new FileReader();
                              reader.onload = () => {
                                const img = new Image();
                                img.onload = () => {
                                  const size = 256;
                                  const canvas = document.createElement("canvas");
                                  canvas.width = size;
                                  canvas.height = size;
                                  const ctx = canvas.getContext("2d")!;
                                  const scale = Math.max(size / img.width, size / img.height);
                                  const w = img.width * scale;
                                  const h = img.height * scale;
                                  ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
                                  resolve(canvas.toDataURL("image/jpeg", 0.8));
                                };
                                img.onerror = reject;
                                img.src = reader.result as string;
                              };
                              reader.onerror = reject;
                              reader.readAsDataURL(file);
                            });
                            setFormAvatarUrl(dataUrl);
                            if (detailUser) {
                              const { error } = await supabase
                                .from("profiles")
                                .update({ avatar_url: dataUrl } as any)
                                .eq("id", detailUser.id);
                              if (error) throw error;
                              queryClient.invalidateQueries({ queryKey: ["job-roles"] });
      queryClient.invalidateQueries({ queryKey: ["settings-users"] });
                              toast.success("تم تحديث الصورة");
                            }
                          } catch (err: any) {
                            toast.error("فشل رفع الصورة: " + (err?.message || ""));
                          } finally {
                            setAvatarUploading(false);
                            e.target.value = "";
                          }
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={avatarUploading}
                        onClick={() => document.getElementById("avatar-upload")?.click()}
                      >
                        {avatarUploading ? "جاري الرفع..." : formAvatarUrl ? "تغيير" : "رفع"}
                      </Button>
                      {formAvatarUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          onClick={async () => {
                            setFormAvatarUrl(null);
                            if (detailUser) {
                              await supabase.from("profiles").update({ avatar_url: null } as any).eq("id", detailUser.id);
                              queryClient.invalidateQueries({ queryKey: ["job-roles"] });
      queryClient.invalidateQueries({ queryKey: ["settings-users"] });
                              toast.success("تم حذف الصورة");
                            }
                          }}
                        >
                          حذف
                        </Button>
                      )}
                    </div>
                  </div>
                  <Select value={formSubscriptionType} onValueChange={setFormSubscriptionType}>
                    <SelectTrigger className="glass-input"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unlimited">غير محدود</SelectItem>
                      <SelectItem value="minutes">بالدقائق</SelectItem>
                      <SelectItem value="date_range">بالتاريخ (من - إلى)</SelectItem>
                    </SelectContent>
                  </Select>

                  {formSubscriptionType === "minutes" && (
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <Input type="number" className="glass-input" placeholder="عدد الدقائق" value={formSubscriptionMinutes} onChange={(e) => setFormSubscriptionMinutes(e.target.value ? Number(e.target.value) : "")} />
                      <span className="text-sm text-muted-foreground shrink-0">دقيقة</span>
                    </div>
                  )}

                  {formSubscriptionType === "date_range" && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">من</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="outline" className={cn("glass-input w-full justify-start text-sm", !formSubscriptionStart && "text-muted-foreground")}>
                              <CalendarIcon className="h-4 w-4 ml-1" />
                              {formSubscriptionStart ? format(formSubscriptionStart, "yyyy/MM/dd") : "اختر التاريخ"}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar mode="single" selected={formSubscriptionStart} onSelect={setFormSubscriptionStart} className="pointer-events-auto" />
                          </PopoverContent>
                        </Popover>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">إلى</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="outline" className={cn("glass-input w-full justify-start text-sm", !formSubscriptionEnd && "text-muted-foreground")}>
                              <CalendarIcon className="h-4 w-4 ml-1" />
                              {formSubscriptionEnd ? format(formSubscriptionEnd, "yyyy/MM/dd") : "اختر التاريخ"}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar mode="single" selected={formSubscriptionEnd} onSelect={setFormSubscriptionEnd} className="pointer-events-auto" />
                          </PopoverContent>
                        </Popover>
                      </div>
                    </div>
                  )}
                </div>

              </div>
            )}

            {activeTab === "permissions" && (
              <div className="space-y-3 py-2 pr-1">
                <p className="text-sm text-muted-foreground">اختر الصفحات التي يمكن لهذا المستخدم الوصول إليها:</p>
                <div className="space-y-2 pr-1">
                  {ALL_PERMISSIONS.map((perm) => (
                    <div
                      key={perm.key}
                      className="flex items-center gap-3 p-3 rounded-xl border border-border/50 bg-muted/30 cursor-pointer hover:border-primary/30 transition-colors"
                      onClick={() => togglePermission(perm.key)}
                    >
                      <Checkbox checked={formPermissions.includes(perm.key)} onClick={(e) => e.stopPropagation()} onCheckedChange={() => togglePermission(perm.key)} />
                      <span className="text-sm font-medium">{perm.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </ScrollArea>

          <div className="flex gap-2 pt-3 border-t border-border">
            <Button className="flex-1 gradient-primary text-primary-foreground font-bold" onClick={handleSave} disabled={createUser.isPending || updateUser.isPending}>
              {detailUser ? "حفظ التعديلات" : "إضافة المستخدم"}
            </Button>
            <Button variant="outline" onClick={() => { setIsDialogOpen(false); resetForm(); }}>إلغاء</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Password Change Dialog */}
      <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>تغيير كلمة المرور</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            تغيير كلمة المرور للمستخدم: <strong>{passwordTargetUser?.full_name}</strong>
          </p>
          <div className="space-y-2">
            <Label>كلمة المرور الجديدة</Label>
            <Input
              className="glass-input"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="أدخل كلمة المرور الجديدة"
              dir="ltr"
            />
          </div>
          <div className="flex gap-2 pt-2">
            <Button
              className="flex-1 gradient-primary text-primary-foreground font-bold"
              onClick={() => changePassword.mutate()}
              disabled={changePassword.isPending || !newPassword}
            >
              تغيير كلمة المرور
            </Button>
            <Button variant="outline" onClick={() => setIsPasswordDialogOpen(false)}>إلغاء</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد حذف المستخدم</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف المستخدم <strong>{deleteTargetUser?.full_name}</strong>؟ هذا الإجراء لا يمكن التراجع عنه.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse gap-2">
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteUser.mutate()}
              disabled={deleteUser.isPending}
            >
              حذف
            </AlertDialogAction>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reset Data - Step 1: First Warning */}
      <AlertDialog open={resetStep === 1} onOpenChange={(open) => { if (!open) { setResetStep(0); setResetTargetUser(null); } }}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-orange-600">
              <AlertTriangle className="h-5 w-5" />
              تحذير - تصفير البيانات
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              أنت على وشك تصفير <strong>جميع البيانات التشغيلية</strong> للشركة بالكامل.
              <br /><br />
              سيتم حذف: المبيعات، المشتريات، الإنتاج، الجرد، الهالك، التحويلات، تعديلات التكلفة، الوصفات، وإعادة تعيين أرصدة المخزون إلى صفر.
              <br /><br />
              <strong className="text-destructive">هذا الإجراء لا يمكن التراجع عنه!</strong>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse gap-2">
            <AlertDialogAction
              className="bg-orange-600 text-white hover:bg-orange-700"
              onClick={(e) => { e.preventDefault(); setResetStep(2); }}
            >
              متابعة
            </AlertDialogAction>
            <AlertDialogCancel onClick={() => { setResetStep(0); setResetTargetUser(null); }}>إلغاء</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reset Data - Step 2: Second Confirmation */}
      <AlertDialog open={resetStep === 2} onOpenChange={(open) => { if (!open) { setResetStep(0); setResetTargetUser(null); } }}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              تأكيد نهائي - هل أنت متأكد تماماً؟
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              ستقوم بحذف <strong>كل</strong> البيانات التشغيلية. لن تتمكن من استرجاع أي بيانات بعد هذه العملية.
              <br /><br />
              المستخدمين والإعدادات والأصناف والفروع والموردين <strong>لن يتم حذفها</strong>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse gap-2">
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => { e.preventDefault(); setResetStep(3); }}
            >
              نعم، أنا متأكد
            </AlertDialogAction>
            <AlertDialogCancel onClick={() => { setResetStep(0); setResetTargetUser(null); }}>إلغاء</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reset Data - Step 3: Type to confirm */}
      <Dialog open={resetStep === 3} onOpenChange={(open) => { if (!open) { setResetStep(0); setResetTargetUser(null); setResetConfirmText(""); } }}>
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              الخطوة الأخيرة - اكتب "تصفير" للتأكيد
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              اكتب كلمة <strong className="text-destructive">"تصفير"</strong> في الحقل أدناه لتأكيد حذف جميع البيانات التشغيلية.
            </p>
            <Input
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder='اكتب "تصفير" هنا'
              className="text-center text-lg font-bold border-destructive/50 focus:border-destructive"
            />
          </div>
          <div className="flex gap-2 pt-2">
            <Button
              className="flex-1 bg-destructive text-destructive-foreground hover:bg-destructive/90 font-bold"
              onClick={handleResetData}
              disabled={resetConfirmText !== "تصفير" || isResetting}
            >
              {isResetting ? "جاري التصفير..." : "تصفير البيانات نهائياً"}
            </Button>
            <Button variant="outline" onClick={() => { setResetStep(0); setResetTargetUser(null); setResetConfirmText(""); }}>
              إلغاء
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* User Limit Dialog */}
      <Dialog open={isLimitDialogOpen} onOpenChange={setIsLimitDialogOpen}>
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-orange-600">
              <AlertTriangle className="h-5 w-5" />
              تم الوصول للحد الأقصى
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              لقد وصلت للحد الأقصى المسموح به من المستخدمين في خطتك الحالية:
            </p>
            <div className="p-3 rounded-xl border border-border/50 bg-muted/30 text-center">
              <p className="text-xs text-muted-foreground">حد المستخدمين</p>
              <p className="text-2xl font-black text-foreground">{maxUsers}</p>
            </div>
            <p className="text-sm text-muted-foreground">
              يمكنك طلب ترقية حسابك لزيادة عدد المستخدمين.
            </p>
            <Button
              className="w-full gap-2 gradient-primary text-primary-foreground font-bold"
              onClick={sendUpgradeRequest}
              disabled={upgradeLoading}
            >
              {upgradeLoading ? "جاري الإرسال..." : "إرسال طلب ترقية"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
