// Trang kiểm tra giao diện — CHỈ chạy khi phát triển (npm run dev, thêm ?harness=report hoặc ?harness=ui). Không đi vào bản build.
import { ActivityPanel } from "@/modules/daily-report/ActivityPanel";
import { SectionOrder } from "@/modules/daily-report/SectionOrder";
import { Tabs } from "@/components/ui/Display";
import type { ReportConfig as RC, ReportMeta as RM } from "@/types";
import { ProjectCharts } from "@/modules/projects/ProjectCharts";
import { SearchPicker } from "@/components/ui/SearchPicker";
import { useEffect, useState } from "react";
import { useTheme } from "@/app/providers/ThemeProvider";
import { FeedbackProvider } from "@/app/providers/FeedbackProvider";
import { PersonalizationSection } from "@/modules/settings/PersonalizationSection";
import { normalizePrefs } from "@/theme/themes";
import seed from "@/modules/guide/seed/techoSeed.json";
import { GuideSectionBody } from "@/modules/guide/GuideSectionBody";
import { RichEditor, type EditorHandle } from "@/modules/guide/RichEditor";
import { useRef } from "react";
import { GuidePrint } from "@/modules/guide/GuidePrint";
import { ReportDocument, type ReportData } from "@/modules/daily-report/ReportDocument";
import { buildRows } from "@/modules/projects/progress";
import { useT } from "@/app/providers/LanguageProvider";
import { LanguageSwitcher, ThemeSwitcher } from "@/components/layout/Switchers";
import { PctBadge, ProgressBar, StatCard } from "@/components/ui/Display";
import { Select, TextInput } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { makeReportT, type ReportLang } from "@/modules/daily-report/reportLang";
import type { Borehole, SurveyItem } from "@/types";

function svg(w: number, h: number, body: string) { return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`)}`; }
const LOGO = svg(240, 90, `<rect width="240" height="90" rx="10" fill="#17365d"/><text x="120" y="58" font-size="40" font-weight="700" text-anchor="middle" fill="#fff" font-family="Arial">HAI</text>`);
const LAYOUT = svg(1200, 800, `<rect width="1200" height="800" fill="#eaf5ee"/><rect x="60" y="60" width="1080" height="680" fill="none" stroke="#dc2626" stroke-width="6"/><circle cx="400" cy="300" r="14" fill="#16a36a"/><circle cx="700" cy="420" r="14" fill="#e9a23b"/><text x="420" y="306" font-size="28" font-family="Arial">HK1</text><text x="720" y="426" font-size="28" font-family="Arial">HK2</text>`);
const SIGN = svg(300, 100, `<path d="M10 70 C40 10 70 90 100 40 S170 80 200 30 S260 70 290 50" stroke="#1d3f8f" stroke-width="4" fill="none"/>`);

export function sampleData(t: ReportData["t"], lang: ReportLang, n = 30, long = false): ReportData {
  const longBh = typeof location !== "undefined" && new URLSearchParams(location.search).get("longbh") === "1";
  const bh: Borehole[] = Array.from({ length: n }, (_, i) => ({
    id: `b${i}`, name: longBh && i === 1 ? "BH-5B NCT2-01 (hố bổ sung phía Đông)" : longBh && i === 2 ? "BH-5BNCT2-01-EXTRA-LONGNAME" : `HK${i + 1}`, startDate: "2026-12-0" + (1 + (i % 8)), endDate: i % 2 ? "2026-12-1" + (i % 5) : undefined, waterLevel: i % 3 ? "-" + (1.5 + i * 0.4).toFixed(1) : undefined, team: i % 2 ? "Đội khoan A" : "Đội khoan B", contractVolume: 30 - (i % 3) * 5, note: i === 0 ? "Gặp nước ngầm" : longBh && i === 1 ? "Stopped due to the dog attack on site, wait for client instruction before resuming work next week" : longBh && i === 2 ? "Tạm dừng do mưa lớn, chờ xác nhận của chủ đầu tư rồi tiếp tục khoan vào tuần sau" : undefined, coordN: (1209772.92 + i).toFixed(2), coordE: (463967.98 - i).toFixed(2), elevation: (40 + i / 10).toFixed(2), actualN: (1209772.95 + i).toFixed(2), actualE: (463967.9 - i).toFixed(2), soilM: 12 + i, rockM: 3,
    dailyLog: (i % 4 === 0 ? { "2026-12-05": 10, "2026-12-04": 20 } : i % 4 === 1 ? { "2026-12-05": 12 } : {}) as Record<string, number>,
  }));
  const names = ["benchmark_place", "benchmark_bury", "benchmark_check", "leveling", "rtk", "underground", "drone"] as const;
  const noTopo = typeof location !== "undefined" && new URLSearchParams(location.search).get("notopo") === "1";
  const sv: SurveyItem[] = (noTopo ? [] : [...names]).map((k, i) => ({ id: `s${i}`, type: k, unit: i > 3 ? "Ha" : "mốc", contractQty: 12, assignee: "Tổ trắc địa", dailyLog: i % 2 ? { "2026-12-05": 6 } : { "2026-12-05": 12 } }));
  const rows = buildRows(bh, sv, "2026-12-05", (s) => t(`sv.type.${s.type}` as never), (u) => (u === "mốc" ? t("unit.benchmark") : u));
  return {
    project: { id: "p", name: "TRUNG TÂM HUẤN LUYỆN THỂ THAO QUỐC GIA - MŨI NÉ", location: "Nguyễn Thông, Phú Thủy, Lâm Đồng", siteEngineer: "VŨ SỸ LƯƠNG" },
    dKey: "2026-12-05", rows, lang, t,
    meta: { reportNo: "DR-01", weather: "Nắng ráo / Sunny", equipment: "Máy khoan XY-1, Máy toàn đạc điện tử", engineer: "VŨ SỸ LƯƠNG", signDate: "2026-12-05",
      workToday: [
        { id: "w1", loc: "HK1", from: "08:00", to: "12:00", content: "Khoan HK1", note: "Khoan: 7m\nD: 7 | SPT: 7" },
        { id: "w2", loc: "HK1", from: "12:00", to: "13:00", content: "Nghỉ trưa", note: "" },
        { id: "w3", loc: "HK1", from: "13:00", to: "17:00", content: "Khoan HK1", note: "Khoan: 2m" },
      ],
      workNext: [{ id: "n1", loc: "HK2", from: "08:00", to: "12:00", content: "Khoan HK2", note: "" }, { id: "n2", loc: "HK2", from: "13:00", to: "17:00", content: "Khoan HK2", note: "" }] },
    photos: Array.from({ length: Number(new URLSearchParams(location.search).get("photos") ?? 5) }, (_, i) => ({ id: `p${i}`, dKey: "2026-12-05", order: i, caption: ["Toolbox meeting", "Install casing", "SPT Sample", "UD Sample", "Borehole Termination", "Borehole coordinate"][i % 6],
      image: `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="hsl(${i * 50},45%,60%)"/><text x="200" y="160" font-size="40" text-anchor="middle" fill="#fff">Ảnh ${i + 1}</text></svg>`)}` })),
    config: { showActualCoord: new URLSearchParams(location.search).get("ac") !== "0", footerMode: (new URLSearchParams(location.search).get("fm") ?? "default") as never, footerText: new URLSearchParams(location.search).get("ft") ?? "", footerShowDate: new URLSearchParams(location.search).get("fd") !== "0", footerShowPage: new URLSearchParams(location.search).get("fp") !== "0", sectionOrder: (new URLSearchParams(location.search).get("order") ?? "").split(",").filter(Boolean) as never, autoFill: new URLSearchParams(location.search).get("fill") === "1", showPhotos: new URLSearchParams(location.search).get("act") !== "0", showTodayWork: new URLSearchParams(location.search).get("act") !== "0", showNextWork: new URLSearchParams(location.search).get("act") !== "0", showBoreholeSummary: typeof location !== "undefined" && new URLSearchParams(location.search).get("bh") !== "0", layoutImage: LAYOUT, layoutHeightMm: 150, layoutFit: "contain", signName: "Vũ Sỹ Lương", signRole: t("rp.signRoleDefault"), signature: SIGN },
    company: { logo: LOGO, nameVi: "CÔNG TY KHẢO SÁT VÀ XÂY DỰNG HAI", nameEn: "HAI SURVEY & CONSTRUCTION CO., LTD" },
    plan: long ? "Tiếp tục khoan và thí nghiệm SPT tại hố khoan HK2; chuẩn bị di chuyển máy khoan sang HK3.\n".repeat(6) : "Tiếp tục khoan tại HK2; chuẩn bị di chuyển máy khoan sang HK3.",
  };
}

function PickerDemo() {
  const [q, setQ] = useState("ong"); const [sel, setSel] = useState("");
  const all = [["1", "Ống chống PVC", "Ø90 · Vật tư"], ["2", "Ống lấy mẫu SPT", "Ø51"], ["3", "Mũi khoan HQ3", "Kim cương"], ["4", "Ống nối ren", "Ø76"]];
  const opts = all.filter(([, n, s2]) => `${n} ${s2}`.toLowerCase().includes(q.toLowerCase()) || q === "ong").map(([id, label, sub]) => ({ id, label, sub }));
  return <div className="max-w-xl p-6"><SearchPicker label="Tìm & chọn thiết bị" query={q} onQuery={(v) => { setQ(v); setSel(""); }} options={opts} selectedId={sel}
    onPick={(id) => { setSel(id); setQ(opts.find((o) => o.id === id)?.label ?? ""); }} onClear={() => { setQ(""); setSel(""); }} emptyText="Không tìm thấy" onUseTyped={() => {}} useTypedText={(x) => `+ Dùng "${x}" làm tên tự nhập`} /></div>;
}

export function Harness({ mode }: { mode: string }) {
  if (mode === "editor") return <FeedbackProvider><div className="mx-auto max-w-md p-2"><EditorDemo /></div></FeedbackProvider>;
  if (mode === "charts") return <div className="mx-auto max-w-6xl p-3"><ChartsDemo /></div>;
  if (mode === "picker") return <PickerDemo />;
  const { t } = useT();
  const th = useTheme();
  const q = new URLSearchParams(location.search);
  const skin = q.get("skin"), pdfT = q.get("pdf");
  useEffect(() => {
    if (skin) th.save(normalizePrefs({ themeId: skin, mode: q.get("mode") ?? "light", accentColor: q.get("accent") ?? "theme", neonGlow: q.get("glow") === "1", gradients: q.get("grad") === "1" }));
    if (pdfT) th.setPdfTheme(pdfT as never);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (mode === "gprint") {
    const one = q.get("scope") === "section";
    const toc = seed.sections.map((i) => ({ id: i.id, kind: i.kind, num: i.num, title: i.title, visible: true })) as never[];
    const test = Object.fromEntries(seed.sections.map((x) => [x.id, { id: x.id, html: x.html, published: true }]));
    const version = { id: "v1", versionNumber: "1.0", status: "published", changeSummary: "", toc, intro: seed.intro, footer: seed.footer, publishedAt: { toDate: () => new Date(2026, 11, 20) } } as never;
    const s0 = seed.sections[0];
    return <><div className="p-4"><GuideSectionBody toc={{ id: s0.id, kind: "procedure", num: s0.num, title: s0.title, visible: true }} html={s0.html} mode="both" project={{ name: "Demo" }} term="" missing={[]} t={t} /></div><GuidePrint pid="demo" project={{ name: "Demo Project" }} guide={{ title: { en: "Borehole Sampling & Logging Guide", vi: "Hướng dẫn lấy mẫu & ghi nhật ký hố khoan" } } as never} version={version}
      mode={(q.get("gm") ?? "both") as "en" | "vi" | "both"} isAdmin job={one ? { scope: "section", sectionId: q.get("sec") ?? "s1" } : { scope: "all" }} onDone={() => {}} onError={() => {}} test={test} /></>;
  }
  if (mode === "gedit") {
    const sec = q.get("sec") ?? "s1", it = seed.sections.find((x) => x.id === sec)!;
    return <FeedbackProvider><GEditHarness html={it.html} mode={(q.get("gm") ?? "both") as "en" | "vi" | "both"} /></FeedbackProvider>;
  }
  if (mode === "guide") {
    const gm = (q.get("gm") ?? "both") as "en" | "vi" | "both", sec = q.get("sec") ?? "s1";
    const it = seed.sections.find((x) => x.id === sec)!;
    return <div className="mx-auto max-w-4xl p-4"><div className="card p-6">
      <GuideSectionBody toc={{ id: it.id, kind: it.kind as "procedure" | "appendix", num: it.num, title: it.title, visible: true }} html={it.html} mode={gm} project={{ name: "Demo Project" }} term={q.get("term") ?? ""} missing={[]} t={t} />
    </div></div>;
  }
  if (mode === "pz") return <FeedbackProvider><div className="mx-auto max-w-6xl p-4"><PersonalizationSection /></div></FeedbackProvider>;
  if (mode === "report") {
    const n = Number(new URLSearchParams(location.search).get("n") ?? 30);
    const long = new URLSearchParams(location.search).get("long") === "1";
    const noLayout = new URLSearchParams(location.search).get("nolayout") === "1";
    const rl = (new URLSearchParams(location.search).get("rl") as ReportLang | null) ?? (document.documentElement.lang === "en" ? "en" : "vi");
    const d = sampleData(makeReportT(rl), rl, n, long);
    if (noLayout) d.config.layoutImage = "";
    return <div className="flex flex-col items-center gap-3 bg-bg-2 p-4"><div id="print-root" style={{ display: "flex", flexDirection: "column", gap: 12 }}><ReportDocument data={d} /></div></div>;
  }
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 p-4">
      <div className="flex items-center gap-2"><LanguageSwitcher /><ThemeSwitcher /><h1 className="text-xl font-bold">{t("app.name")}</h1></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard value="12" label={t("dash.totalProjects")} /><StatCard value="73%" label={t("dash.avgProgress")} tone="teal" />
        <StatCard value="3" label={t("dash.completed")} tone="success" /><StatCard value="1" label={t("dash.notStarted")} tone="danger" />
      </div>
      <div className="card grid gap-3 p-4 sm:grid-cols-2">
        <TextInput label={t("project.name")} placeholder={t("project.search")} defaultValue="Techo Airport" />
        <TextInput label={t("auth.email")} error={t("common.required")} defaultValue="" />
        <Select label={t("sv.type")}><option>{t("sv.type.rtk")}</option></Select>
        <TextInput label={t("auth.password")} disabled defaultValue="••••" />
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button className="btn btn-primary">{t("common.save")}</button><button className="btn btn-secondary">{t("common.cancel")}</button>
          <button className="btn btn-danger">{t("common.delete")}</button><button className="btn btn-ghost">{t("common.edit")}</button><button className="btn btn-primary" disabled>{t("common.saving")}</button>
        </div>
      </div>
      <div className="card overflow-x-auto"><table className="tbl"><thead><tr><th>{t("bh.name")}</th><th className="num">{t("qty.contract")}</th><th>{t("qty.progress")}</th></tr></thead>
        <tbody><tr><td>HK1</td><td className="num">30</td><td><PctBadge pct={100} /></td></tr><tr><td>HK2</td><td className="num">30</td><td><PctBadge pct={73.3} /></td></tr><tr><td>HK3</td><td className="num">20</td><td><PctBadge pct={0} /></td></tr></tbody></table>
        <div className="p-3"><ProgressBar pct={62} /></div></div>
      <div className="flex gap-2"><span className="badge badge-success">{t("project.statusDone")}</span><span className="badge badge-warning">{t("project.statusInProgress")}</span><span className="badge badge-danger">{t("userStatus.rejected")}</span><span className="badge badge-info">{t("role.admin")}</span></div>
      {mode === "modal" && <Modal title={t("project.create")} onClose={() => {}} footer={<button className="btn btn-primary">{t("common.save")}</button>}><TextInput label={t("project.name")} /></Modal>}
    </div>
  );
}

function GEditHarness({ html, mode }: { html: string; mode: "en" | "vi" | "both" }) {
  const ref = useRef<EditorHandle>(null);
  const [n, setN] = useState(0);
  return <div className="mx-auto max-w-4xl p-4"><div className="card p-4">
    <RichEditor ref={ref} resetKey="x" html={html} mode={mode} pid="demo" actor={{ uid: "u", name: "Admin" }} onDirty={() => setN((v) => v + 1)} />
    <button id="getHtml" className="btn btn-secondary mt-3" onClick={() => { (window as unknown as { __html: string }).__html = ref.current?.getHtml() ?? ""; }}>get</button>
    <span id="dirtyN">{n}</span>
  </div></div>;
}

function ChartsDemo() {
  const n = Number(new URLSearchParams(location.search).get("n") ?? 6);
  const bhs: Borehole[] = Array.from({ length: n }, (_, i) => ({
    id: `b${i}`, name: `BGLBK-${i + 1}`, team: i % 2 ? "Đội khoan B" : "Đội khoan A", contractVolume: 30, soilM: 12 + i, rockM: 4 + (i % 3),
    dailyLog: Object.fromEntries(Array.from({ length: 12 }, (_, k) => [`2026-11-${String(10 + k).padStart(2, "0")}`, ((i * 7 + k * 3) % 5) === 0 ? 0 : 1 + ((i + k) % 3) * (i < 3 ? 1 : 0.4)])),
  }));
  const rows = buildRows(bhs, [], "2026-11-21", () => "", (u) => u);
  return <ProjectCharts rows={rows} boreholes={bhs} />;
}

function EditorDemo() {
  const { t } = useT();
  const [tab, setTab] = useState("activity");
  const [cfg, setCfg] = useState<RC>({ showPhotos: true, showTodayWork: true });
  const [meta, setMeta] = useState<RM>({ workToday: [{ id: "a", loc: "HK1", from: "08:00", to: "12:00", content: "Khoan HK1", note: "" }] } as RM);
  return (
    <div className="card flex flex-col">
      <Tabs value={tab} onChange={setTab} fit tabs={[{ id: "info", label: t("rp.tabInfo") }, { id: "data", label: t("rp.tabData") }, { id: "activity", label: t("rp.tabActivity") }, { id: "layout", label: t("rp.tabLayout") }, { id: "sign", label: t("rp.tabSignature") }]} />
      <div className="grid gap-4 p-3">
        <SectionOrder cfg={cfg} setCfg={(p) => setCfg({ ...cfg, ...p })} />
        <ActivityPanel projectId="x" dKey="2026-12-12" ro={false} meta={meta} setMeta={(p) => setMeta({ ...meta, ...p })} cfg={cfg} setCfg={(p) => setCfg({ ...cfg, ...p })} photos={[]} photosLoading={false} boreholes={["HK1"]} />
      </div>
    </div>
  );
}
