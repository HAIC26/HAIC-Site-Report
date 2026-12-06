import { useEffect, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { Modal } from "@/components/ui/Modal";
import { Checkbox, DateInput, TextInput } from "@/components/ui/Form";
import { compressImage, ImageTooBigError } from "@/core/images";
import type { Project } from "@/types";
import { loadSiteImage } from "./shared";
import type { ProjectForm } from "./data";

interface Props {
  project?: Project;
  onClose: () => void;
  onSave: (form: ProjectForm, siteImage: string | null | undefined) => Promise<void>;
}

export function ProjectFormModal({ project, onClose, onSave }: Props) {
  const { t } = useT();
  const { toast } = useFeedback();
  const [f, setF] = useState<ProjectForm>({
    name: project?.name ?? "", location: project?.location ?? "", siteEngineer: project?.siteEngineer ?? "", manager: project?.manager ?? "",
    startDateSite: project?.startDateSite ?? "", endDateSite: project?.endDateSite ?? "",
    workTypes: { soil: project?.workTypes?.soil ?? true, survey: project?.workTypes?.survey ?? false },
  });
  const [image, setImage] = useState<string | null | undefined>(undefined); // undefined = không đổi
  const [current, setCurrent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [nameErr, setNameErr] = useState("");

  useEffect(() => { if (project) void loadSiteImage(project.id).then(setCurrent); }, [project]);

  const set = <K extends keyof ProjectForm>(k: K, v: ProjectForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const shown = image === undefined ? current : image;

  const pick = async (file?: File) => {
    if (!file) return;
    try { setImage(await compressImage(file, { maxWidth: 1280, maxHeight: 960, type: "image/jpeg", quality: 0.78, maxBytes: 600_000 })); }
    catch (e) { toast("error", e instanceof ImageTooBigError ? t("rp.imageTooBig") : t("common.error")); }
  };

  const submit = async () => {
    if (!f.name.trim()) { setNameErr(t("common.required")); return; }
    setBusy(true);
    try { await onSave({ ...f, name: f.name.trim() }, image); onClose(); }
    catch (e) { console.warn(e); toast("error", t("common.error")); }
    finally { setBusy(false); }
  };

  return (
    <Modal title={project ? t("project.edit") : t("project.create")} onClose={onClose}
      footer={<><button className="btn btn-secondary" onClick={onClose}>{t("common.cancel")}</button>
        <button className="btn btn-primary" onClick={submit} disabled={busy}>{t("common.save")}</button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput className="sm:col-span-2" label={t("project.name")} value={f.name} error={nameErr} onChange={(e) => { set("name", e.target.value); setNameErr(""); }} maxLength={200} autoFocus />
        <TextInput className="sm:col-span-2" label={t("project.location")} value={f.location} onChange={(e) => set("location", e.target.value)} maxLength={300} />
        <TextInput label={t("project.siteEngineer")} value={f.siteEngineer} onChange={(e) => set("siteEngineer", e.target.value)} maxLength={100} />
        <TextInput label={t("project.manager")} value={f.manager} onChange={(e) => set("manager", e.target.value)} maxLength={100} />
        <DateInput label={t("project.startDate")} value={f.startDateSite} onChange={(e) => set("startDateSite", e.target.value)} />
        <DateInput label={t("project.endDate")} value={f.endDateSite} onChange={(e) => set("endDateSite", e.target.value)} />
        <div className="sm:col-span-2">
          <span className="lbl">{t("project.workTypes")}</span>
          <div className="flex flex-wrap gap-4">
            <Checkbox label={t("project.soil")} checked={f.workTypes.soil} onChange={(e) => set("workTypes", { ...f.workTypes, soil: e.target.checked })} />
            <Checkbox label={t("project.survey")} checked={f.workTypes.survey} onChange={(e) => set("workTypes", { ...f.workTypes, survey: e.target.checked })} />
          </div>
        </div>
        <div className="sm:col-span-2">
          <span className="lbl">{t("project.siteImage")}</span>
          <div className="flex items-center gap-3">
            <div className="flex h-20 w-32 items-center justify-center overflow-hidden rounded-md border border-line bg-bg-2 text-muted">
              {shown ? <img src={shown} alt="" className="h-full w-full object-cover" /> : <ImageIcon size={24} />}
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="btn btn-secondary btn-sm cursor-pointer">{shown ? t("common.changeImage") : t("common.upload")}
                <input type="file" accept="image/*" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              {shown && <button className="btn btn-ghost btn-sm" onClick={() => setImage(null)}>{t("common.remove")}</button>}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
