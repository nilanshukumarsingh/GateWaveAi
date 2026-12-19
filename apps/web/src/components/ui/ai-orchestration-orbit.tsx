import { useState } from "react";
import {
  BadgeCheck,
  Cloud,
  FileCheck2,
  FileText,
  GitBranch,
  KeyRound,
  Laptop,
  MessageCircle,
  MessageSquare,
  Network,
  Users,
  UserRoundCog,
  Workflow,
} from "lucide-react";

const orbitNodes = [
  { name: "GitHub", icon: GitBranch, x: 0, y: -310, detail: "Repository and organization access" },
  { name: "Google Drive", icon: Cloud, x: 155, y: -270, detail: "File access and ownership" },
  { name: "Google Docs", icon: FileText, x: 270, y: -155, detail: "Documents and shared resources" },
  { name: "Google Workspace", icon: Users, x: 310, y: 0, detail: "Employee identity and workspace" },
  { name: "Slack", icon: MessageSquare, x: 270, y: 155, detail: "Workspace and channel membership" },
  { name: "Discord", icon: MessageCircle, x: 155, y: 270, detail: "Server membership and roles" },
  { name: "Jira", icon: Network, x: 0, y: 310, detail: "Project access and assignments" },
  { name: "Devices", icon: Laptop, x: -155, y: 270, detail: "Assigned hardware and returns" },
  { name: "Approvals", icon: BadgeCheck, x: -270, y: 155, detail: "Manager and IT sign-off" },
  { name: "Access", icon: KeyRound, x: -310, y: 0, detail: "Accounts and permissions" },
  { name: "Evidence", icon: FileCheck2, x: -270, y: -155, detail: "Completion records and follow-up" },
  { name: "Employees", icon: UserRoundCog, x: -155, y: -270, detail: "Employee lifecycle and context" },
] as const;

export function AiOrchestrationOrbit({ className = "" }: { className?: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const activeNode = orbitNodes.find((node) => node.name === selected);

  return (
    <div className={`gw-orbit ${className}`}>
      <style>{`
        .gw-orbit{container-type:inline-size;width:100%;max-width:620px;margin-inline:auto;color:#10172b}
        .gw-orbit-plane{position:relative;width:100%;aspect-ratio:1;isolation:isolate}
        .gw-orbit-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
        .gw-orbit-ring{fill:none;stroke:#d8dcef;stroke-width:1.4}
        .gw-orbit-link{stroke:#c6cbe0;stroke-width:1.15;stroke-dasharray:5 7;opacity:.72}
        .gw-orbit-dots{transform-origin:465px 465px;animation:gw-orbit-spin 52s linear infinite}
        .gw-orbit-dots circle{fill:#6456f5;filter:drop-shadow(0 0 7px #8d84ff)}
        .gw-orbit-node{position:absolute;z-index:1;display:grid;place-items:center;width:clamp(36px,9.6cqw,58px);aspect-ratio:1;transform:translate(-50%,-50%);border:1px solid #e0e4f0;border-radius:50%;background:#fff;color:#5147d9;box-shadow:0 8px 24px rgb(28 35 74 / .10);cursor:pointer;transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
        .gw-orbit-node:hover,.gw-orbit-node[data-active]{z-index:3;transform:translate(-50%,-50%) scale(1.1);border-color:#8d84ff;box-shadow:0 0 0 4px rgb(100 86 245 / .10),0 10px 30px rgb(53 45 115 / .16)}
        .gw-orbit-node:focus-visible{outline:3px solid #6456f5;outline-offset:3px}
        .gw-orbit-node svg{width:42%;height:42%;stroke-width:1.7}
        .gw-orbit-core{position:absolute;z-index:2;left:50%;top:50%;display:grid;width:20%;aspect-ratio:1;place-items:center;transform:translate(-50%,-50%);border:1px solid #c9c5ff;border-radius:50%;background:radial-gradient(circle at 50% 45%,#fff 10%,#eeecff 56%,#ddd9ff 100%);color:#4b3ce1;box-shadow:0 14px 40px rgb(63 55 153 / .18)}
        .gw-orbit-core svg{width:40%;height:40%;stroke-width:1.7}
        .gw-orbit-label{position:absolute;left:50%;top:calc(100% + 7px);transform:translateX(-50%);padding:4px 8px;border:1px solid #e5e7f0;border-radius:999px;background:#fff;color:#20263a;font:600 clamp(9px,1.55cqw,12px)/1.25 system-ui,sans-serif;white-space:nowrap;box-shadow:0 5px 16px rgb(28 35 74 / .1);pointer-events:none}
        .gw-orbit-node[data-side="left"] .gw-orbit-label{left:auto;right:calc(100% + 7px);top:50%;transform:translateY(-50%)}
        .gw-orbit-node[data-side="right"] .gw-orbit-label{left:calc(100% + 7px);top:50%;transform:translateY(-50%)}
        .gw-orbit-status{min-height:46px;margin:0 auto;display:flex;align-items:center;justify-content:center;gap:8px;text-align:center;color:#64708a;font-size:13px;line-height:1.5}
        .gw-orbit-status strong{color:#26304b;font-weight:600}
        @keyframes gw-orbit-spin{to{transform:rotate(360deg)}}
        @media(prefers-reduced-motion:reduce){.gw-orbit-dots{animation:none}.gw-orbit-node{transition:none}}
      `}</style>
      <div className="gw-orbit-plane" role="group" aria-label="GateWeave connected systems and workflow">
        <svg className="gw-orbit-svg" viewBox="0 0 930 930" aria-hidden="true">
          <circle className="gw-orbit-ring" cx="465" cy="465" r="375" />
          <circle className="gw-orbit-ring" cx="465" cy="465" r="260" />
          <circle className="gw-orbit-ring" cx="465" cy="465" r="145" />
          <g className="gw-orbit-link">
            {orbitNodes.map(({ name, x, y }) => <line key={name} x1="465" y1="465" x2={465 + x} y2={465 + y} />)}
          </g>
          <g className="gw-orbit-dots">
            {[0, 120, 240].map((angle) => <circle key={angle} cx="465" cy="90" r="5" transform={`rotate(${angle} 465 465)`} />)}
          </g>
        </svg>
        <div className="gw-orbit-core" aria-label="GateWeave AI"><Workflow aria-hidden="true" /></div>
        {orbitNodes.map(({ name, icon: Icon, x, y }) => (
          <button
            key={name}
            type="button"
            className="gw-orbit-node"
            style={{ left: `${50 + x / 9.3}%`, top: `${50 + y / 9.3}%` }}
            data-active={selected === name ? "" : undefined}
            data-side={x > 270 ? "left" : x < -270 ? "right" : undefined}
            aria-label={name}
            aria-pressed={selected === name}
            onClick={() => setSelected(selected === name ? null : name)}
          >
            <Icon aria-hidden="true" />
            {selected === name && <span className="gw-orbit-label" aria-hidden="true">{name}</span>}
          </button>
        ))}
      </div>
      <p className="gw-orbit-status" aria-live="polite">
        {activeNode ? <><strong>{activeNode.name}</strong><span>{activeNode.detail}</span></> : <><Workflow className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" /><span>Select a node to explore connected systems and workflow steps.</span></>}
      </p>
    </div>
  );
}
