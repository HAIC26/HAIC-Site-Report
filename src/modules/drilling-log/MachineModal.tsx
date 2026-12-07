import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { TextInput } from "@/components/ui/Form";
import { useT } from "@/app/providers/LanguageProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import type { Actor } from "@/core/activity";
import { addMachine, updateMachine } from "./data";
import type { DrillMachine } from "./types";

/** Thêm / sửa tên máy khoan (tên không được rỗng, như app cũ). */
export function MachineModal({ projectId, machine, actor, onClose }: { projectId: string; machine?: DrillMachine; actor: Actor; onClose: () => void }) {
  const { t } = useT();
  const { toast } = useFeedback();
  const [name, setName] = useState(machine?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const clean = name.trim();

  const save = async () => {
    setTouched(true);
    if (!clean || busy) return;
    setBusy(true);
    try {
      if (machine) await updateMachine(projectId, machine.id, clean, actor);
      else await addMachine(projectId, clean, actor);
      onClose();
    } catch (e) { console.warn(e); toast("error", t("drillLog.saveError")); setBusy(false); }
  };

  return (
    <Modal title={t("drillLog.machine")} onClose={onClose} size="sm"
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>{t("common.cancel")}</button>
        <button className="btn btn-primary" onClick={() => void save()} disabled={busy}>{t("common.save")}</button>
      </>}>
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <TextInput label={t("drillLog.machineName")} value={name} autoFocus placeholder={t("drillLog.machineNamePlaceholder")}
          onChange={(e) => setName(e.target.value)} error={touched && !clean ? t("common.required") : undefined} />
      </form>
    </Modal>
  );
}
