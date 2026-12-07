import { useEffect, useState } from "react";
import { useT } from "@/app/providers/LanguageProvider";
import { useAuth } from "@/app/providers/AuthProvider";
import { useProjects } from "@/app/providers/ProjectProvider";
import { can } from "@/core/permissions";
import { EmptyState, ErrorState, LoadingState, PageHeader, Tabs } from "@/components/ui/Display";
import { ConsumablesTab } from "./ConsumablesTab";
import { LogsTab } from "./LogsTab";

type Tab = "logs" | "consumables";

/** Xuất/Nhập thiết bị + Vật tư tiêu hao của dự án đang chọn ở thanh trên cùng. */
export default function EquipmentPage() {
  const { t } = useT();
  const { profile } = useAuth();
  const { selected, loading, error } = useProjects();
  const [tab, setTab] = useState<Tab>("logs");
  const [editing, setEditing] = useState(false);
  useEffect(() => { setEditing(false); }, [selected?.id]);
  const writable = can(profile?.role, "data.write");
  const actor = { uid: profile?.uid ?? "", name: profile?.name ?? "" };

  return (
    <div>
      <PageHeader title={t("equipment.title")} subtitle={selected?.name} />
      {loading ? <LoadingState /> : error ? <ErrorState /> : !selected ? <EmptyState text={t("equipment.noProject")} /> : (
        <div className="space-y-4">
          {!editing && <Tabs<Tab> value={tab} onChange={setTab} tabs={[{ id: "logs", label: t("equipment.tab.logs") }, { id: "consumables", label: t("equipment.tab.consumables") }]} />}
          {/* key theo dự án: đổi dự án thì bỏ bản nháp đang dở */}
          {tab === "logs"
            ? <LogsTab key={selected.id} project={selected} writable={writable} isAdmin={profile?.role === "admin"} actor={actor} onEditing={setEditing} />
            : <ConsumablesTab key={selected.id} project={selected} writable={writable} actor={actor} />}
        </div>
      )}
    </div>
  );
}
