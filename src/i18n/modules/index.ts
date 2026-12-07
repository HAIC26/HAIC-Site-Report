import * as drillLog from "./drillLog";
import * as equipment from "./equipment";
import * as drillTeam from "./drillTeam";
import * as materials from "./materials";

/** Gộp bảng dịch của các module vào bảng chung. Mỗi module có file riêng để làm việc song song, không đụng nhau. */
export const moduleVi = { ...drillLog.vi, ...equipment.vi, ...drillTeam.vi, ...materials.vi };
export const moduleEn: Record<keyof typeof moduleVi, string> = { ...drillLog.en, ...equipment.en, ...drillTeam.en, ...materials.en };
