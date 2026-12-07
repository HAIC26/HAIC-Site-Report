import { useState } from "react";
import { useT } from "@/app/providers/LanguageProvider";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Form";
import type { Project } from "@/types";

/** Chọn dự án để lấy phiếu xuất gần nhất làm mẫu ("Lặp lại dự án trước"). */
export function RepeatModal({ projects, currentId, busy, onPick, onClose }: { projects: Project[]; currentId: string; busy: boolean; onPick: (p: Project) => void; onClose: () => void }) {
  const { t } = useT();
  const [id, setId] = useState((projects.find((p) => p.id !== currentId) ?? projects[0])?.id ?? "");
  return (
    <Modal title={t("equipment.repeatPick")} size="sm" onClose={onClose}
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>{t("common.cancel")}</button>
        <button className="btn btn-primary" disabled={!id || busy} onClick={() => { const p = projects.find((x) => x.id === id); if (p) onPick(p); }}>{t("common.confirm")}</button>
      </>}>
      <Select label={t("equipment.repeatProject")} value={id} onChange={(e) => setId(e.target.value)}>
        {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </Select>
    </Modal>
  );
}
