"use client";

import { useState } from "react";
import { Id } from "../convex/_generated/dataModel";
import LeftSidebar from "@/components/LeftSidebar";
import ChatArea from "@/components/ChatArea";
import RightSidebar from "@/components/RightSidebar";

export default function Home() {
  const [activeSessionId, setActiveSessionId] = useState<Id<"sessions"> | null>(
    null,
  );
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);

  function handleSelectSession(id: Id<"sessions"> | null) {
    setActiveSessionId(id);
    setLeftOpen(false); // close drawer on mobile after selecting
  }

  return (
    <div className="app-layout">
      {/* Backdrop — closes drawers on tap outside (mobile) */}
      <div
        className={`sidebar-backdrop${leftOpen || rightOpen ? " visible" : ""}`}
        onClick={() => {
          setLeftOpen(false);
          setRightOpen(false);
        }}
      />

      {/* Left sidebar — desktop: static flex child; mobile: slide-in drawer */}
      <div
        className={`sidebar-drawer-wrapper drawer-left${leftOpen ? " sidebar-open" : ""}`}
      >
        <LeftSidebar
          activeSessionId={activeSessionId}
          onSelectSession={handleSelectSession}
          onClose={() => setLeftOpen(false)}
        />
      </div>

      {/* Chat area */}
      <div className="chat-area-wrapper">
        <ChatArea
          sessionId={activeSessionId}
          onOpenLeft={() => setLeftOpen(true)}
          onOpenRight={() => setRightOpen(true)}
        />
      </div>

      {/* Right sidebar — desktop: static flex child; mobile: slide-in drawer */}
      <div
        className={`sidebar-drawer-wrapper drawer-right${rightOpen ? " sidebar-open" : ""}`}
      >
        <RightSidebar
          sessionId={activeSessionId}
          onClose={() => setRightOpen(false)}
        />
      </div>
    </div>
  );
}
