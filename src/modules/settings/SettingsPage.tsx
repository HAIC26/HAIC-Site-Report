import { useMemo, useState, type ReactNode } from "react";
import { doc, orderBy, serverTimestamp, updateDoc } from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { Download, Upload } from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { useT } from "@/app/providers/LanguageProvider";
import { useAuth } from "@/app/providers/AuthProvider";
import { useProjects } from "@/app/providers/ProjectProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { useCollection } from "@/lib/useFirestore";
import { can } from "@/core/permissions";
import { errorMessage } from "@/core/errors";
import { logActivity } from "@/core/activity";
import { LanguageSwitcher, ThemeSwitcher } from "@/components/layout/Switchers";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/Display";
import { Select, TextInput } from "@/components/ui/Form";
import { safeFileName } from "@/modules/daily-report/export";
import type { Role, UserProfile, UserStatus } from "@/types";
import { PersonalizationSection } from "./PersonalizationSection";
import { exportProject, importProject, InvalidBackupError } from "./backup";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="card p-4"><h2 className="mb-3 text-lg font-semibold text-fg">{title}</h2>{children}</section>;
}

function ProfileSection() {
  const { t } = useT();
  const { profile } = useAuth();
  const { toast } = useFeedback();
  const [name, setName] = useState(profile?.name ?? "");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!profile || !name.trim()) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, "users", profile.uid), { name: name.trim() });
      if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: name.trim() });
      toast("success", t("common.saved"));
    } catch (e) { console.warn(e); toast("error", t("common.error")); } finally { setBusy(false); }
  };
  return (
    <Section title={t("set.profile")}>
      <div className="grid max-w-xl gap-3 sm:grid-cols-2">
        <TextInput label={t("auth.fullName")} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
        <TextInput label={t("auth.email")} value={profile?.email ?? ""} disabled readOnly />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button className="btn btn-primary btn-sm" onClick={() => void save()} disabled={busy || !name.trim() || name.trim() === profile?.name}>{t("common.save")}</button>
        <span className="badge badge-info">{profile ? t(`role.${profile.role}`) : ""}</span>
      </div>
    </Section>
  );
}

function PasswordSection() {
  const { t } = useT();
  const { changePassword } = useAuth();
  const { toast } = useFeedback();
  const [cur, setCur] = useState(""); const [n1, setN1] = useState(""); const [n2, setN2] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async () => {
    setErr("");
    if (n1.length < 6) { setErr(t("auth.err.weakPassword")); return; }
    if (n1 !== n2) { setErr(t("auth.passwordMismatch")); return; }
    setBusy(true);
    try { await changePassword(cur, n1); toast("success", t("set.passwordChanged")); setCur(""); setN1(""); setN2(""); }
    catch (e) { const c = String((e as { code?: string }).code ?? ""); setErr(/invalid-credential|wrong-password/.test(c) ? t("set.passwordWrong") : /weak/.test(c) ? t("auth.err.weakPassword") : t("auth.err.generic")); }
    finally { setBusy(false); }
  };
  return (
    <Section title={t("set.changePassword")}>
      <div className="grid max-w-xl gap-3 sm:grid-cols-3">
        <TextInput label={t("set.currentPassword")} type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" />
        <TextInput label={t("set.newPassword")} type="password" value={n1} onChange={(e) => setN1(e.target.value)} autoComplete="new-password" />
        <TextInput label={t("set.confirmNewPassword")} type="password" value={n2} onChange={(e) => setN2(e.target.value)} autoComplete="new-password" />
      </div>
      {err && <p className="mt-2 text-sm text-danger" role="alert">{err}</p>}
      <button className="btn btn-primary btn-sm mt-3" onClick={() => void submit()} disabled={busy || !cur || !n1}>{t("common.save")}</button>
    </Section>
  );
}

function UsersSection() {
  const { t, lang } = useT();
  const { profile } = useAuth();
  const { toast } = useFeedback();
  const users = useCollection<UserProfile & { id: string }>("users", [orderBy("createdAt", "desc")]);
  const [roleFor, setRoleFor] = useState<Record<string, Role>>({});
  const pending = users.data.filter((u) => u.status === "pending");
  const others = users.data.filter((u) => u.status !== "pending");

  const apply = async (u: UserProfile & { id: string }, patch: { role?: Role; status?: UserStatus }) => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, "users", u.id), {
        role: patch.role ?? u.role, status: patch.status ?? u.status, statusChangedBy: profile.uid, statusChangedAt: serverTimestamp(),
      });
      const code = patch.status === "active" && u.status === "pending" ? "approved" : patch.status === "rejected" ? "rejected" : "updated";
      await logActivity(null, { uid: profile.uid, name: profile.name }, code, "user", `${u.name} <${u.email}>`);
      toast("success", t("set.userUpdated"));
    } catch (e) { console.warn(e); toast("error", errorMessage(e, t)); }
  };
  const created = (u: UserProfile) => { const d = (u.createdAt as unknown as { toDate?: () => Date } | null)?.toDate?.(); return d ? d.toLocaleDateString(lang === "vi" ? "vi-VN" : "en-GB") : "—"; };

  return (
    <Section title={t("set.users")}>
      {users.loading ? <LoadingState /> : (<>
        <h3 className="mb-2 flex items-center gap-2 font-semibold text-fg">{t("set.usersPending")} {pending.length > 0 && <span className="badge badge-danger">{pending.length}</span>}</h3>
        {pending.length === 0 ? <p className="mb-4 text-sm text-muted">{t("set.noPending")}</p> : (
          <div className="mb-5 overflow-x-auto"><table className="tbl">
            <thead><tr><th>{t("auth.fullName")}</th><th>{t("auth.email")}</th><th>{t("set.createdAt")}</th><th>{t("set.roleAfterApprove")}</th><th /></tr></thead>
            <tbody>{pending.map((u) => (
              <tr key={u.id}><td className="font-semibold">{u.name}</td><td>{u.email}</td><td>{created(u)}</td>
                <td><select className="ctl !h-8 !w-auto" value={roleFor[u.id] ?? "engineer"} onChange={(e) => setRoleFor((r) => ({ ...r, [u.id]: e.target.value as Role }))} aria-label={t("set.roleAfterApprove")}>
                  <option value="engineer">{t("role.engineer")}</option><option value="admin">{t("role.admin")}</option></select></td>
                <td className="whitespace-nowrap text-right">
                  <button className="btn btn-primary btn-sm mr-2" onClick={() => void apply(u, { role: roleFor[u.id] ?? "engineer", status: "active" })}>{t("set.approve")}</button>
                  <button className="btn btn-secondary btn-sm" onClick={() => void apply(u, { status: "rejected" })}>{t("set.reject")}</button></td></tr>
            ))}</tbody></table></div>
        )}
        <h3 className="mb-2 font-semibold text-fg">{t("set.usersAll")}</h3>
        <div className="overflow-x-auto"><table className="tbl">
          <thead><tr><th>{t("auth.fullName")}</th><th>{t("auth.email")}</th><th>{t("role.engineer")}/{t("role.admin")}</th><th /><th /></tr></thead>
          <tbody>{others.map((u) => {
            const self = u.id === profile?.uid;
            return (
              <tr key={u.id}><td className="font-semibold">{u.name}</td><td>{u.email}</td>
                <td><select className="ctl !h-8 !w-auto" value={u.role} disabled={self || u.status !== "active"} onChange={(e) => void apply(u, { role: e.target.value as Role })} aria-label={t("role.admin")} title={self ? t("set.cannotSelf") : undefined}>
                  <option value="engineer">{t("role.engineer")}</option><option value="admin">{t("role.admin")}</option></select></td>
                <td><span className={`badge ${u.status === "active" ? "badge-success" : "badge-danger"}`}>{t(`userStatus.${u.status}`)}</span></td>
                <td className="text-right">{!self && (u.status === "active"
                  ? <button className="btn btn-secondary btn-sm" onClick={() => void apply(u, { status: "disabled" })}>{t("set.disable")}</button>
                  : <button className="btn btn-secondary btn-sm" onClick={() => void apply(u, { status: "active" })}>{t("set.enable")}</button>)}</td></tr>
            );
          })}</tbody></table></div>
      </>)}
    </Section>
  );
}

function BackupSection() {
  const { t } = useT();
  const { profile } = useAuth();
  const { projects, selectedId, select } = useProjects();
  const { toast } = useFeedback();
  const [pid, setPid] = useState(selectedId ?? "");
  const [busy, setBusy] = useState(false);
  const actor = useMemo(() => ({ uid: profile!.uid, name: profile!.name }), [profile]);
  const writable = can(profile?.role, "data.write");

  const doExport = async () => {
    if (!pid) return;
    setBusy(true);
    try {
      const { name, json } = await exportProject(pid);
      const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      const a = document.createElement("a"); a.href = url; a.download = `HAIC_backup_${safeFileName(name)}_${new Date().toISOString().slice(0, 10)}.json`; a.click();
      URL.revokeObjectURL(url);
      toast("success", t("set.exportDone"));
    } catch (e) { console.warn(e); toast("error", t("common.error")); } finally { setBusy(false); }
  };
  const doImport = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const r = await importProject(await file.text(), actor);
      select(r.id);
      if (r.legacy && r.counts) {
        toast("success", t("set.importLegacyDone", { name: file.name, bh: r.counts.boreholes, sv: r.counts.surveyItems, days: r.counts.days }));
        if (r.warnings.length) { console.warn("Cảnh báo chuyển đổi file app cũ:", r.warnings); toast("info", t("set.importWarnings", { n: r.warnings.length })); }
      } else toast("success", t("set.importDone", { name: file.name }));
    }
    catch (e) { console.warn(e); toast("error", e instanceof InvalidBackupError ? t("set.importInvalid") : t("common.error")); }
    finally { setBusy(false); }
  };
  return (
    <Section title={t("set.backup")}>
      <p className="mb-3 max-w-2xl text-sm text-muted">{t("set.backupHint")}</p>
      <div className="flex flex-wrap items-end gap-3">
        <Select label={t("set.selectProject")} value={pid} onChange={(e) => setPid(e.target.value)} className="min-w-[220px]">
          <option value="">—</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
        <button className="btn btn-secondary" onClick={() => void doExport()} disabled={busy || !pid}><Download size={16} /> {t("set.exportJson")}</button>
        {writable && <label className={`btn btn-secondary cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}><Upload size={16} /> {t("set.importJson")}
          <input type="file" accept="application/json,.json" hidden onChange={(e) => { void doImport(e.target.files?.[0]); e.target.value = ""; }} /></label>}
      </div>
    </Section>
  );
}

export default function SettingsPage() {
  const { t } = useT();
  const { profile } = useAuth();
  const isAdmin = can(profile?.role, "users.manage");
  return (
    <>
      <PageHeader title={t("set.title")} />
      <div className="flex flex-col gap-4">
        {isAdmin && <UsersSection />}
        <ProfileSection />
        <Section title={t("set.appearance")}><div className="flex flex-wrap items-center gap-3"><LanguageSwitcher /><ThemeSwitcher /></div></Section>
        <PersonalizationSection />
        <PasswordSection />
        <BackupSection />
        {!profile && <EmptyState text={t("common.noData")} />}
      </div>
    </>
  );
}
