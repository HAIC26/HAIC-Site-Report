import { Hammer } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import type { TranslationKey } from "@/i18n";
import { PageHeader } from "@/components/ui/Display";

export default function ComingSoonPage({ titleKey }: { titleKey: TranslationKey }) {
  const { t } = useT();
  return (
    <>
      <PageHeader title={t(titleKey)} />
      <div className="card flex flex-col items-center gap-3 py-16 text-center">
        <Hammer size={32} className="text-muted" />
        <div className="text-lg font-semibold text-fg">{t("soon.title")}</div>
        <p className="text-muted">{t("soon.body")}</p>
      </div>
    </>
  );
}
