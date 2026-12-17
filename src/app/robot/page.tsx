import { buildRig } from "../../../scripts/robot/rig.mjs";
import RobotWorkflow from "@/features/robot/RobotWorkflow";
import "@/features/robot/anatomy/iso.css";

export const metadata = { title: "Knee Robotics · 膝关节规划与导航 — Zhong Yun" };

// Solve the moving assembly once. Only the packed scene and SVG are sent
// to the browser. The geometry compiler stays out of the client bundle.
const { svg, out: { data, css } } = buildRig();

export default function RobotPage() {
  return <RobotWorkflow model={data} drawing={svg} ink={css} />;
}
