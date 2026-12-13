import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { resolveImages, type Assets } from "../lib/assets";
import { DOC_MARGIN, docSize } from "../lib/board";
import { sanitizeHtml } from "../lib/html";
import {
  DATE_LONG_TOKEN,
  DATE_TOKEN,
  duplicateTemplate,
  fillDate,
  hiddenBuiltins,
  listTemplates,
  newTemplateId,
  removeTemplate,
  renameTemplate,
  resetTemplate,
  type TemplateStore,
  type TemplateView,
} from "../lib/templates";
import { CopyIcon, PencilIcon, PlusIcon, RestoreIcon, TrashIcon, XIcon } from "./icons";
import { NoteMenu, type MenuItem } from "./NoteMenu";

interface Props {
  templates: TemplateStore;
  assets: Assets;
  /** Сая хадгалсан загвар: тодруулж, нэрийг нь шууд засуулна */
  focusId?: string;
  renameFocus?: boolean;
  onChange: (next: TemplateStore) => void;
  /** Загвараас шинэ хуудас үүсгэх */
  onUse: (t: TemplateView) => void;
  /** Загварыг board дээр хуудас болгон засах (null — шинэ загвар) */
  onEdit: (t: TemplateView | null) => void;
  onClose: () => void;
}

/** Загварын жижиг A4 зураг */
function Thumb({ t, assets }: { t: TemplateView; assets: Assets }) {
  const ref = useRef<HTMLDivElement>(null);
  const { w, h } = docSize(t);
  const box = t.orient === "landscape" ? 196 : 138;
  const k = box / w;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = sanitizeHtml(fillDate(t.source, new Date()));
    resolveImages(el, assets);
  }, [t.source, assets]);
  return (
    <div className="tpl-thumb" style={{ width: box, height: h * k }} aria-hidden="true">
      <div className="tpl-sheet" style={{ width: w, height: h, transform: `scale(${k})`, padding: DOC_MARGIN }}>
        <div ref={ref} className="doc-body tpl-mini" />
      </div>
    </div>
  );
}

/** Word хуудасны загварууд: ашиглах, засах, шинээр үүсгэх, нэр өөрчлөх, устгах */
export function TemplatePanel(p: Props) {
  const all = listTemplates(p.templates);
  const hidden = hiddenBuiltins(p.templates);
  const [renaming, setRenaming] = useState<string | null>(p.renameFocus && p.focusId ? p.focusId : null);
  const [name, setName] = useState(() => (p.renameFocus && p.focusId ? (all.find((t) => t.id === p.focusId)?.name ?? "") : ""));
  /** Сүүлд устгасныг буцаах */
  const [undo, setUndo] = useState<{ store: TemplateStore; text: string } | null>(null);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!renaming) dialog.current?.focus();
    if (p.focusId) dialog.current?.querySelector(`[data-tpl="${p.focusId}"]`)?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startRename = (id: string) => {
    setName(all.find((t) => t.id === id)?.name ?? "");
    setRenaming(id);
  };

  // Esc — хаана (нэр засаж байхад нэр засахаа л болино)
  const renamingRef = useRef(renaming);
  renamingRef.current = renaming;
  const closeRef = useRef(p.onClose);
  closeRef.current = p.onClose;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || renamingRef.current) return;
      e.stopPropagation();
      closeRef.current();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  const commitName = () => {
    if (!renaming) return;
    p.onChange(renameTemplate(p.templates, renaming, name, Date.now()));
    setRenaming(null);
  };

  const menu = (t: TemplateView): MenuItem[] => {
    const items: MenuItem[] = [
      { label: "Нэр өөрчлөх", icon: <PencilIcon />, onSelect: () => startRename(t.id) },
      {
        label: "Хуулбарлах",
        icon: <CopyIcon />,
        onSelect: () => p.onChange(duplicateTemplate(p.templates, t, newTemplateId(), Date.now())),
      },
    ];
    if (t.edited)
      items.push({
        label: "Анхны загвар руу буцаах",
        icon: <RestoreIcon />,
        sep: true,
        onSelect: () => {
          setUndo({ store: p.templates, text: `«${t.name}» анхны хэлбэрт орлоо` });
          p.onChange(resetTemplate(p.templates, t.id));
        },
      });
    items.push({
      label: t.builtin ? "Жагсаалтаас нуух" : "Устгах",
      icon: <TrashIcon />,
      danger: true,
      sep: !t.edited,
      onSelect: () => {
        setUndo({ store: p.templates, text: t.builtin ? `«${t.name}» нуугдлаа` : `«${t.name}» устгагдлаа` });
        p.onChange(removeTemplate(p.templates, t.id, Date.now()));
      },
    });
    return items;
  };

  return (
    <div className="help-backdrop" onPointerDown={(e) => e.target === e.currentTarget && p.onClose()}>
      <div
        className="help tpl-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Word загварууд"
        tabIndex={-1}
        ref={dialog}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <header className="help-head">
          <div>
            <strong>Word загварууд</strong>
            <span>
              Хоосон хуудсанд загвар сонговол агуулга нь орно. {DATE_TOKEN} гэж бичсэн газар тухайн өдрийн огноо (2026.12.13),{" "}
              {DATE_LONG_TOKEN} — «2026 оны 12 сарын 13» болно.
            </span>
          </div>
          <button type="button" className="history-close" aria-label="Хаах" onClick={p.onClose}>
            <XIcon size={11} />
          </button>
        </header>
        <div className="help-body tpl-body">
          <div className="tpl-grid">
            <button type="button" className="tpl-card tpl-new" onClick={() => p.onEdit(null)}>
              <span className="tpl-new-sheet" aria-hidden="true">
                <PlusIcon />
              </span>
              <strong>Шинэ загвар</strong>
              <span>Хоосон хуудаснаас өөрөө зохионо</span>
            </button>
            {all.map((t) => (
              <article key={t.id} data-tpl={t.id} className={`tpl-card${p.focusId === t.id ? " fresh" : ""}`}>
                <button type="button" className="tpl-preview" title={`«${t.name}»-аар шинэ хуудас`} onClick={() => p.onUse(t)}>
                  <Thumb t={t} assets={p.assets} />
                </button>
                <div className="tpl-meta">
                  {renaming === t.id ? (
                    <input
                      className="tpl-name-input"
                      aria-label="Загварын нэр"
                      value={name}
                      autoFocus
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => setName(e.target.value)}
                      onBlur={commitName}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitName();
                        else if (e.key === "Escape") {
                          e.stopPropagation();
                          setRenaming(null);
                        }
                      }}
                    />
                  ) : (
                    <strong className="tpl-name" onDoubleClick={() => startRename(t.id)}>
                      {t.name}
                    </strong>
                  )}
                  <span className={`tpl-badge${t.builtin && !t.edited ? "" : " own"}`}>
                    {t.builtin ? (t.edited ? "Засварласан" : "Бэлэн") : "Миний"}
                    {t.orient === "landscape" ? " · хэвтээ" : ""}
                  </span>
                  <span className="tpl-hint">{t.hint}</span>
                </div>
                <div className="tpl-actions">
                  <button type="button" className="tpl-use" onClick={() => p.onUse(t)}>
                    Ашиглах
                  </button>
                  <button type="button" className="tpl-edit" onClick={() => p.onEdit(t)}>
                    Засах
                  </button>
                  <NoteMenu items={menu(t)} label={`${t.name} загварын цэс`} />
                </div>
              </article>
            ))}
          </div>
          {hidden.length > 0 && (
            <button
              type="button"
              className="tpl-restore"
              onClick={() => p.onChange(hidden.reduce((s, t) => resetTemplate(s, t.id), p.templates))}
            >
              Нуусан бэлэн загвар ({hidden.map((t) => t.name).join(", ")}) — сэргээх
            </button>
          )}
        </div>
        {undo && (
          <div className="tpl-undo" role="status">
            <span>{undo.text}</span>
            <button
              type="button"
              onClick={() => {
                p.onChange(undo.store);
                setUndo(null);
              }}
            >
              Буцаах
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
