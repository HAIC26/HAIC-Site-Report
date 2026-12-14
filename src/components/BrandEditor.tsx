import { ImageIcon } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { TextInput } from "@/components/ui/Form";
import { compressImage, ImageTooBigError } from "@/core/images";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import type { ReportConfig } from "@/types";

type Brand = Pick<ReportConfig, "brandNameVi" | "brandNameEn" | "brandTagVi" | "brandTagEn" | "brandLogo">;

/** Sửa tiêu đề PDF riêng cho dự án (tên, khẩu hiệu, logo). Để trống = dùng mặc định. */
export function BrandEditor({ value, onChange, onCommit, ro, showTagline = true }: { value: Brand; onChange: (patch: Brand) => void; onCommit?: (patch?: Brand) => void; ro?: boolean; showTagline?: boolean }) {
  const { t } = useT();
  const { toast } = useFeedback();
  const pick = async (file?: File) => {
    if (!file) return;
    try { const u = await compressImage(file, { maxWidth: 480, maxHeight: 240, type: "image/png", maxBytes: 150_000 }); onChange({ brandLogo: u }); onCommit?.({ brandLogo: u }); }
    catch (e) { toast("error", e instanceof ImageTooBigError ? t("rp.imageTooBig") : t("common.error")); }
  };
  return (
    <div>
      <p className="mb-2 text-xs text-muted">{t("brand.note")}</p>
      <div className="mb-3 flex items-center gap-3">
        <div className="flex h-14 w-28 items-center justify-center overflow-hidden rounded-md border border-line bg-white">
          {value.brandLogo ? <img src={value.brandLogo} alt="" className="max-h-full max-w-full object-contain" /> : <ImageIcon size={20} className="text-muted" />}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className={`btn btn-secondary btn-sm cursor-pointer ${ro ? "pointer-events-none opacity-50" : ""}`}>{value.brandLogo ? t("common.changeImage") : t("rp.logo")}
            <input type="file" accept="image/*" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
          {value.brandLogo && !ro && <button className="btn btn-ghost btn-sm" onClick={() => { onChange({ brandLogo: "" }); onCommit?.({ brandLogo: "" }); }}>{t("common.default")}</button>}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput label={`${t("rp.companyName")} (VI)`} value={value.brandNameVi ?? ""} maxLength={120} disabled={ro} onChange={(e) => onChange({ brandNameVi: e.target.value })} onBlur={() => onCommit?.()} />
        <TextInput label={`${t("rp.companyName")} (EN)`} value={value.brandNameEn ?? ""} maxLength={120} disabled={ro} onChange={(e) => onChange({ brandNameEn: e.target.value })} onBlur={() => onCommit?.()} />
        {showTagline && <>
          <TextInput label={`${t("brand.tagline")} (VI)`} value={value.brandTagVi ?? ""} maxLength={160} disabled={ro} onChange={(e) => onChange({ brandTagVi: e.target.value })} onBlur={() => onCommit?.()} />
          <TextInput label={`${t("brand.tagline")} (EN)`} value={value.brandTagEn ?? ""} maxLength={160} disabled={ro} onChange={(e) => onChange({ brandTagEn: e.target.value })} onBlur={() => onCommit?.()} />
        </>}
      </div>
    </div>
  );
}
