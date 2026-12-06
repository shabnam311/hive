// SubjectWorkspace.tsx
// Study workspace for a subject: Sources (uploaded notes/docs), Personal Notes, and Flashcards.

import { useCallback, useRef, useState } from "react";
import { playFlip, playSoftClick } from "@/lib/sounds";
import { motion } from "framer-motion";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface StudyDoc {
  id: string;
  name: string;
  content: string;
  sizeKB: number;
  uploadedAt: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  difficulty: "hard" | "okay" | "easy" | null;
  createdAt: string;
}

export interface WorkspaceSubject {
  id: string;
  name: string;
  color: string;
  hoursStudied: number;
  confidence: number;
  notes: string;
  documents: StudyDoc[];
  chatHistory?: Message[];
  flashcards: Flashcard[];
  lastStudied: string | null;
}

interface Props {
  subject: WorkspaceSubject;
  onUpdate: (patch: Partial<WorkspaceSubject>) => void;
  onClose: () => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

// ─── Sources Panel ────────────────────────────────────────────────────────────

function SourcesPanel({
  subject,
  onUpdate,
  selectedDocId,
  onSelectDoc,
}: {
  subject: WorkspaceSubject;
  onUpdate: (patch: Partial<WorkspaceSubject>) => void;
  selectedDocId: string | null;
  onSelectDoc: (id: string | null) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files) return;
      const newDocs: StudyDoc[] = [];
      for (const file of Array.from(files)) {
        let content = "";
        if (file.type === "application/pdf") {
          content = `[PDF: ${file.name}]`;
        } else {
          content = await file.text();
        }
        newDocs.push({
          id: uid(),
          name: file.name,
          content: content.slice(0, 12000),
          sizeKB: Math.max(1, Math.round(file.size / 1024)),
          uploadedAt: new Date().toISOString(),
        });
      }
      onUpdate({ documents: [...subject.documents, ...newDocs] });
      playSoftClick();
    },
    [subject.documents, onUpdate],
  );

  const removeDoc = (id: string) => {
    if (selectedDocId === id) onSelectDoc(null);
    onUpdate({ documents: subject.documents.filter((d) => d.id !== id) });
  };

  return (
    <div className="sources-panel">
      <div className="panel-section-label">SOURCES</div>
      <div
        className="upload-zone"
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFiles(e.dataTransfer.files);
        }}
        style={{ borderRadius: "12px" }}
      >
        <span className="upload-icon text-[#c9a84c]/60" style={{ fontSize: "1.4rem" }}>
          ✒️
        </span>
        <span className="upload-text">drop notes or texts</span>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept=".pdf,.txt,.md,.text"
          style={{ display: "none" }}
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>
      <div className="doc-list">
        {subject.documents.length === 0 ? (
          <p className="empty-hint">
            upload your notes or text files to keep them organized here.
          </p>
        ) : (
          subject.documents.map((d) => (
            <div
              key={d.id}
              className={`doc-item ${selectedDocId === d.id ? "selected" : ""}`}
              onClick={() => onSelectDoc(selectedDocId === d.id ? null : d.id)}
              style={{ cursor: "pointer" }}
            >
              <span className="doc-icon">📄</span>
              <span className="doc-name" title={d.name}>
                {d.name}
              </span>
              <span className="doc-size">{d.sizeKB}kb</span>
              <button
                className="doc-remove"
                onClick={(e) => {
                  e.stopPropagation();
                  removeDoc(d.id);
                }}
              >
                ✕
              </button>
            </div>
          ))
        )}
      </div>
      <div className="section-divider" />
      <div className="stats-row">
        <div className="stat-item bg-[#0a0604] border border-[#1a1005] shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)] px-3 py-2 rounded-lg flex-1">
          <div className="stat-label">HOURS</div>
          <div className="stat-value">{subject.hoursStudied.toFixed(1)}</div>
        </div>
        <div className="stat-item bg-[#0a0604] border border-[#1a1005] shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)] px-3 py-2 rounded-lg flex-1">
          <div className="stat-label">DOCS</div>
          <div className="stat-value">{subject.documents.length}</div>
        </div>
      </div>
    </div>
  );
}

// ─── Flashcards Tab ───────────────────────────────────────────────────────────

function FlashcardsTab({
  flashcards,
  onUpdate,
}: {
  flashcards: Flashcard[];
  onUpdate: (cards: Flashcard[]) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [adding, setAdding] = useState(false);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");

  const addCard = () => {
    if (!front.trim() || !back.trim()) return;
    const card: Flashcard = {
      id: uid(),
      front: front.trim(),
      back: back.trim(),
      difficulty: null,
      createdAt: new Date().toISOString(),
    };
    const next = [...flashcards, card];
    onUpdate(next);
    setFront("");
    setBack("");
    setAdding(false);
    setIdx(next.length - 1);
    setFlipped(false);
    playSoftClick();
  };

  if (adding) {
    return (
      <div className="flashcards-tab">
        <div className="fc-form">
          <div className="panel-section-label">NEW FLASHCARD</div>
          <textarea
            className="notes-area"
            style={{ flex: "none", minHeight: 90 }}
            placeholder="Question / front..."
            value={front}
            onChange={(e) => setFront(e.target.value)}
            autoFocus
          />
          <textarea
            className="notes-area"
            style={{ flex: "none", minHeight: 90 }}
            placeholder="Answer / back..."
            value={back}
            onChange={(e) => setBack(e.target.value)}
          />
          <div style={{ display: "flex", gap: "0.6rem", justifyContent: "flex-end" }}>
            <button className="fc-clear" onClick={() => setAdding(false)}>
              cancel
            </button>
            <button
              className="lib-action-btn"
              onClick={addCard}
              disabled={!front.trim() || !back.trim()}
            >
              save card
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (flashcards.length === 0) {
    return (
      <div className="tab-empty">
        <p>no flashcards yet.</p>
        <button className="lib-action-btn" onClick={() => setAdding(true)}>
          + add flashcard
        </button>
      </div>
    );
  }

  const safeIdx = Math.min(idx, flashcards.length - 1);
  const fc = flashcards[safeIdx];
  const setDiff = (d: Flashcard["difficulty"]) => {
    onUpdate(flashcards.map((c) => (c.id === fc.id ? { ...c, difficulty: d } : c)));
    setFlipped(false);
    setIdx((i) => (i + 1) % flashcards.length);
    playFlip();
  };

  return (
    <div className="flashcards-tab">
      <div className="fc-progress">
        <span>
          {safeIdx + 1} / {flashcards.length}
        </span>
        <div className="fc-progress-bar">
          <div
            className="fc-progress-fill"
            style={{ width: `${((safeIdx + 1) / flashcards.length) * 100}%` }}
          />
        </div>
        <button className="lib-action-btn" style={{ padding: "0.25rem 0.6rem", fontSize: "0.62rem" }} onClick={() => setAdding(true)}>
          + add
        </button>
        <button
          className="fc-clear"
          onClick={() => {
            onUpdate([]);
            setIdx(0);
            setFlipped(false);
          }}
        >
          clear all
        </button>
      </div>
      <div
        className={`fc-card ${flipped ? "flipped" : ""}`}
        onClick={() => {
          setFlipped(!flipped);
          playFlip();
        }}
      >
        <div className="fc-inner">
          <div className="fc-front">
            <span className="fc-side-label">QUESTION</span>
            <p>{fc.front}</p>
            <span className="fc-hint">tap to reveal</span>
          </div>
          <div className="fc-back">
            <span className="fc-side-label">ANSWER</span>
            <p>{fc.back}</p>
          </div>
        </div>
      </div>
      {flipped && (
        <div className="fc-difficulty">
          <button className="diff-btn hard" onClick={() => setDiff("hard")}>
            😓 Hard
          </button>
          <button className="diff-btn okay" onClick={() => setDiff("okay")}>
            😐 Okay
          </button>
          <button className="diff-btn easy" onClick={() => setDiff("easy")}>
            😊 Easy
          </button>
        </div>
      )}
      <div className="fc-nav">
        <button
          onClick={() => {
            setIdx((i) => (i - 1 + flashcards.length) % flashcards.length);
            setFlipped(false);
          }}
        >
          ←
        </button>
        <button
          onClick={() => {
            setIdx((i) => (i + 1) % flashcards.length);
            setFlipped(false);
          }}
        >
          →
        </button>
      </div>
    </div>
  );
}

// ─── Notes Tab ────────────────────────────────────────────────────────────────

function NotesTab({ notes, onChange }: { notes: string; onChange: (n: string) => void }) {
  return (
    <div className="notes-tab">
      <textarea
        className="notes-area"
        placeholder="scribble what you learned..."
        value={notes}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="notes-footer">
        <span>{notes.length} chars</span>
      </div>
    </div>
  );
}

// ─── Main Export ──────────────────────────────────────────────────────────────

export function SubjectWorkspace({ subject, onUpdate, onClose }: Props) {
  const [activeTab, setActiveTab] = useState<"notes" | "flashcards">("notes");
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);

  const selectedDoc = subject.documents.find((d) => d.id === selectedDocId) ?? null;

  return (
    <>
      <style>{STYLES}</style>
      <div className="workspace-root">
        <div className="workspace-header">
          <div className="ws-title bg-[#0a0604] border border-[#1a1005] shadow-[inset_0_2px_4px_rgba(0,0,0,0.8),0_1px_1px_rgba(255,255,255,0.05)] px-3 py-1.5 rounded-lg flex items-center gap-3">
            <span
              className="ws-color-dot shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)]"
              style={{ background: subject.color }}
            />
            <span className="ws-name text-[#f4e4c1] tracking-widest">{subject.name}</span>
          </div>
          <div className="ws-header-right">
            <div className="ws-meta flex items-center gap-1.5 bg-[#0a0604] border border-[#1a1005] shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)] px-2.5 py-1 rounded-md">
              <span className="text-[#c9a84c]/60 text-[10px]">⏳</span>
              <span className="text-[#f4e4c1]/60 font-mono text-[10px] pt-px">
                {subject.hoursStudied.toFixed(1)}h
              </span>
            </div>
            <button className="ws-close" onClick={onClose}>
              ✕
            </button>
          </div>
        </div>
        <div className="workspace-body">
          <SourcesPanel
            subject={subject}
            onUpdate={onUpdate}
            selectedDocId={selectedDocId}
            onSelectDoc={setSelectedDocId}
          />
          <div className="divider-v" />
          <div className="chat-panel">
            <div className="tab-bar relative flex gap-1 px-4 pt-3 bg-[#0a0604] border-b border-[rgba(201,168,76,0.25)] shadow-[inset_0_2px_10px_rgba(0,0,0,0.5)]">
              {(["notes", "flashcards"] as const).map((t) => (
                <button
                  key={t}
                  className={`relative px-5 py-2.5 font-display text-[10px] font-bold uppercase tracking-[0.25em] transition-all duration-300 rounded-t-md z-10 border-t border-l border-r ${
                    activeTab === t && !selectedDoc
                      ? "bg-[#0d0905] text-[#c9a84c] border-[rgba(201,168,76,0.4)] shadow-[0_-4px_12px_rgba(201,168,76,0.08)]"
                      : "bg-[#140c07] text-[#f4e4c1]/40 border-transparent hover:bg-[#1a100a] hover:text-[#f4e4c1]/70"
                  }`}
                  style={{
                    marginBottom: "-1px",
                    paddingBottom: activeTab === t && !selectedDoc ? "calc(0.625rem + 1px)" : "0.625rem",
                  }}
                  onClick={() => {
                    setSelectedDocId(null);
                    setActiveTab(t);
                  }}
                >
                  {t === "notes" ? "📝 Notes" : "🃏 Cards"}
                  {t === "flashcards" && subject.flashcards.length > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#8b1c1c] text-[8px] text-[#f4e4c1] shadow-md border border-[#5a0c0c]">
                      {subject.flashcards.length}
                    </span>
                  )}
                  {activeTab === t && !selectedDoc && (
                    <motion.div
                      layoutId="activeTabIndicator"
                      className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#c9a84c] to-transparent"
                    />
                  )}
                </button>
              ))}
            </div>

            {selectedDoc ? (
              <div className="notes-tab">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.4rem" }}>
                  <span className="panel-section-label">📄 {selectedDoc.name}</span>
                  <button className="fc-clear" onClick={() => setSelectedDocId(null)}>
                    back to {activeTab}
                  </button>
                </div>
                <pre className="notes-area" style={{ overflowY: "auto", whiteSpace: "pre-wrap", margin: 0 }}>
                  {selectedDoc.content}
                </pre>
              </div>
            ) : (
              <>
                {activeTab === "notes" && (
                  <NotesTab
                    notes={subject.notes}
                    onChange={(notes) =>
                      onUpdate({ notes, lastStudied: new Date().toISOString() })
                    }
                  />
                )}
                {activeTab === "flashcards" && (
                  <FlashcardsTab
                    flashcards={subject.flashcards}
                    onUpdate={(cards) => onUpdate({ flashcards: cards })}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const STYLES = `
.workspace-root {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #0d0905;
  font-family: 'Crimson Text', serif;
  color: #f4e4c1;
  overflow: hidden;
}
.workspace-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.85rem 1.4rem;
  border-bottom: 1px solid rgba(201,168,76,0.2);
  flex-shrink: 0;
  background: rgba(20,12,4,0.6);
}
.ws-title { display: flex; align-items: center; gap: 0.6rem; }
.ws-color-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
.ws-name { font-family: 'Cinzel', serif; font-size: 1rem; color: #c9a84c; letter-spacing: 0.04em; }
.ws-header-right { display: flex; align-items: center; gap: 1rem; }
.ws-meta { font-size: 0.78rem; color: rgba(244,228,193,0.5); font-style: italic; }
.ws-close { background: none; border: none; color: rgba(244,228,193,0.4); font-size: 1rem; cursor: pointer; padding: 0.2rem 0.4rem; transition: color 0.15s; }
.ws-close:hover { color: #f4e4c1; }
.workspace-body { display: flex; flex: 1; overflow: hidden; min-height: 0; }
.divider-v { width: 1px; background: rgba(201,168,76,0.15); flex-shrink: 0; }
.sources-panel { width: 260px; min-width: 220px; max-width: 280px; display: flex; flex-direction: column; gap: 0.6rem; padding: 1rem; overflow-y: auto; background: rgba(16,10,4,0.5); flex-shrink: 0; }
.panel-section-label { font-family: 'Cinzel', serif; font-size: 0.58rem; letter-spacing: 0.22em; color: rgba(201,168,76,0.6); padding: 0.2rem 0; }
.upload-zone { display: flex; flex-direction: column; align-items: center; gap: 0.3rem; border: 1px dashed rgba(201,168,76,0.35); border-radius: 4px; padding: 0.9rem 0.5rem; cursor: pointer; transition: border-color 0.2s, background 0.2s; }
.upload-zone:hover { border-color: rgba(201,168,76,0.7); background: rgba(201,168,76,0.04); }
.upload-icon { font-size: 1.2rem; color: rgba(201,168,76,0.5); }
.upload-text { font-size: 0.78rem; color: rgba(244,228,193,0.45); text-align: center; }
.doc-list { display: flex; flex-direction: column; gap: 0.3rem; flex: 1; }
.empty-hint { font-size: 0.78rem; font-style: italic; color: rgba(244,228,193,0.35); text-align: center; line-height: 1.5; padding: 0.4rem 0; }
.doc-item { display: flex; align-items: center; gap: 0.4rem; padding: 0.35rem 0.5rem; border-radius: 3px; background: rgba(201,168,76,0.06); border: 1px solid rgba(201,168,76,0.12); font-size: 0.8rem; transition: border-color 0.15s, background 0.15s; }
.doc-item:hover, .doc-item.selected { background: rgba(201,168,76,0.12); border-color: rgba(201,168,76,0.4); }
.doc-icon { flex-shrink: 0; }
.doc-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: rgba(244,228,193,0.75); }
.doc-size { font-size: 0.7rem; color: rgba(244,228,193,0.35); flex-shrink: 0; }
.doc-remove { background: none; border: none; color: rgba(244,228,193,0.3); cursor: pointer; font-size: 0.7rem; padding: 0 0.2rem; transition: color 0.15s; }
.doc-remove:hover { color: #c0392b; }
.section-divider { height: 1px; background: rgba(201,168,76,0.12); margin: 0.2rem 0; }
.stats-row { display: flex; gap: 1rem; }
.stat-item { display: flex; flex-direction: column; gap: 0.15rem; }
.stat-label { font-family: 'Cinzel', serif; font-size: 0.55rem; letter-spacing: 0.18em; color: rgba(201,168,76,0.5); }
.stat-value { font-size: 0.95rem; color: #c9a84c; }
.chat-panel { flex: 1; display: flex; flex-direction: column; overflow: hidden; min-width: 0; }
.tab-bar { display: flex; border-bottom: 1px solid rgba(201,168,76,0.15); flex-shrink: 0; padding: 0 1rem; }
.flashcards-tab { flex: 1; display: flex; flex-direction: column; align-items: center; padding: 1.5rem 2rem; gap: 1rem; overflow-y: auto; }
.fc-form { width: 100%; max-width: 480px; display: flex; flex-direction: column; gap: 0.8rem; }
.fc-progress { display: flex; align-items: center; gap: 0.8rem; width: 100%; max-width: 480px; font-size: 0.8rem; color: rgba(244,228,193,0.5); }
.fc-progress-bar { flex: 1; height: 3px; background: rgba(201,168,76,0.15); border-radius: 2px; overflow: hidden; }
.fc-progress-fill { height: 100%; background: #c9a84c; transition: width 0.3s; }
.fc-clear { background: none; border: none; color: rgba(244,228,193,0.3); font-size: 0.72rem; cursor: pointer; transition: color 0.15s; }
.fc-clear:hover { color: #c0392b; }
.fc-card { width: 100%; max-width: 480px; height: 240px; perspective: 1000px; cursor: pointer; }
.fc-inner { width: 100%; height: 100%; position: relative; transform-style: preserve-3d; transition: transform 0.45s cubic-bezier(0.4,0,0.2,1); }
.fc-card.flipped .fc-inner { transform: rotateY(180deg); }
.fc-front, .fc-back { position: absolute; inset: 0; backface-visibility: hidden; border-radius: 8px; padding: 1.5rem; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 0.6rem; text-align: center; }
.fc-front { background: rgba(26,14,4,0.9); border: 1px solid rgba(201,168,76,0.3); }
.fc-back { background: rgba(20,18,8,0.95); border: 1px solid rgba(201,168,76,0.5); transform: rotateY(180deg); }
.fc-side-label { font-family: 'Cinzel', serif; font-size: 0.55rem; letter-spacing: 0.22em; color: rgba(201,168,76,0.5); }
.fc-front p, .fc-back p { font-size: 1rem; line-height: 1.6; color: #f4e4c1; margin: 0; }
.fc-hint { font-size: 0.72rem; color: rgba(244,228,193,0.3); font-style: italic; }
.fc-difficulty { display: flex; gap: 0.8rem; }
.diff-btn { padding: 0.45rem 1.2rem; border-radius: 4px; font-family: 'Crimson Text', serif; font-size: 0.88rem; cursor: pointer; transition: all 0.18s; border: 1px solid; }
.diff-btn.hard { background: rgba(139,32,32,0.2); border-color: #8b2020; color: #e87878; }
.diff-btn.hard:hover { background: rgba(139,32,32,0.4); }
.diff-btn.okay { background: rgba(139,105,20,0.2); border-color: #8b6914; color: #c9a84c; }
.diff-btn.okay:hover { background: rgba(139,105,20,0.4); }
.diff-btn.easy { background: rgba(26,74,40,0.2); border-color: #1a4a28; color: #5aaa70; }
.diff-btn.easy:hover { background: rgba(26,74,40,0.4); }
.fc-nav { display: flex; gap: 1.5rem; }
.fc-nav button { background: rgba(201,168,76,0.1); border: 1px solid rgba(201,168,76,0.25); border-radius: 4px; color: #c9a84c; width: 36px; height: 36px; cursor: pointer; font-size: 1rem; transition: all 0.15s; }
.fc-nav button:hover { background: rgba(201,168,76,0.22); }
.tab-empty { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.6rem; color: rgba(244,228,193,0.45); font-style: italic; font-size: 0.95rem; text-align: center; padding: 2rem; }
.lib-action-btn { background: rgba(201,168,76,0.1); border: 1px solid rgba(201,168,76,0.35); border-radius: 4px; color: #c9a84c; font-family: 'Cinzel', serif; font-size: 0.7rem; letter-spacing: 0.1em; padding: 0.5rem 1.1rem; cursor: pointer; transition: all 0.18s; }
.lib-action-btn:hover { background: rgba(201,168,76,0.2); border-color: #c9a84c; }
.lib-action-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.notes-tab { flex: 1; display: flex; flex-direction: column; padding: 1rem 1.4rem; gap: 0.4rem; overflow: hidden; }
.notes-area { flex: 1; background: rgba(20,12,4,0.7); border: 1px solid rgba(201,168,76,0.18); border-radius: 4px; color: #f4e4c1; font-family: 'Crimson Text', serif; font-size: 0.95rem; line-height: 1.7; padding: 0.9rem; resize: none; outline: none; transition: border-color 0.18s; }
.notes-area:focus { border-color: rgba(201,168,76,0.4); }
.notes-area::placeholder { color: rgba(244,228,193,0.25); font-style: italic; }
.notes-footer { font-size: 0.68rem; color: rgba(244,228,193,0.25); text-align: right; }
`;
