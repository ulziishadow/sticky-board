import { useEffect, useRef, useState } from "react";
import type { Theme } from "../lib/types";
import { AutoIcon, FolderIcon, PageIcon, FrameIcon, HelpIcon, InfoIcon, LinkIcon, LockIcon, HistoryIcon, MenuIcon, MoonIcon, NoteIcon, StickerIcon, SunIcon, TableIcon, TemplateIcon, TextIcon } from "./icons";

const THEMES: { id: Theme; label: string; icon: () => React.ReactElement }[] = [
  { id: "light", label: "Өдөр", icon: SunIcon },
  { id: "dark", label: "Шөнө", icon: MoonIcon },
  { id: "system", label: "Систем", icon: AutoIcon },
];

/** Board-ын зүүн дээд буланд жижиг ☰ цэс. Цаашид нэмэгдэх цэсүүд ч эндээс гарна. */
interface Props {
  onDrawFrame: () => void;
  onCreateTable: () => void;
  onCreateNote: () => void;
  onCreateDoc: () => void;
  /** Дан бичвэр */
  onCreateText: () => void;
  /** Sticker сонгох самбар */
  onStickers: () => void;
  /** Word загварууд */
  onTemplates: () => void;
  /** Үндсэн board дээр л folder үүсгэнэ (folder дотор folder байхгүй) */
  onCreateFolder?: () => void;
  onConnect: () => void;
  onAbout: () => void;
  onPrivacy: () => void;
  onHelp: () => void;
  onHistory: () => void;
  theme: Theme;
  onTheme: (t: Theme) => void;
}

export function BoardMenu({ onDrawFrame, onCreateTable, onCreateNote, onCreateDoc, onCreateText, onStickers, onTemplates, onCreateFolder, onConnect, onAbout, onPrivacy, onHelp, onHistory, theme, onTheme }: Props) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  /** Сонгоод цэсийг хаана */
  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  // Шинээр үүсгэх: том дүрстэй хавтангууд (бүтэн нэр нь aria-label, title-д)
  const tiles: { name: string; short: string; kbd: string; tone: string; icon: React.ReactElement; run: () => void }[] = [
    { name: "Энгийн note", short: "Note", kbd: "⌥⌘N", tone: "note", icon: <NoteIcon />, run: onCreateNote },
    { name: "Хүснэгт үүсгэх", short: "Хүснэгт", kbd: "⌥⌘T", tone: "table", icon: <TableIcon />, run: onCreateTable },
    { name: "Word хуудас (A4)", short: "Хуудас", kbd: "⌥⌘P", tone: "page", icon: <PageIcon />, run: onCreateDoc },
    { name: "Дан бичвэр", short: "Бичвэр", kbd: "⌥⌘X", tone: "text", icon: <TextIcon />, run: onCreateText },
    { name: "Sticker нэмэх", short: "Sticker", kbd: "⌥⌘S", tone: "sticker", icon: <StickerIcon />, run: onStickers },
    { name: "Word загвараас", short: "Загвар", kbd: "", tone: "tpl", icon: <TemplateIcon />, run: onTemplates },
    { name: "Хүрээ зурах", short: "Хүрээ", kbd: "⌥⌘F", tone: "frame", icon: <FrameIcon />, run: onDrawFrame },
    { name: "Холбох зураас", short: "Холбоос", kbd: "⌥⌘L", tone: "link", icon: <LinkIcon />, run: onConnect },
  ];

  const Row = ({ icon, label, kbd, run }: { icon: React.ReactElement; label: string; kbd?: string; run: () => void }) => (
    <button type="button" role="menuitem" className="menu-item" onClick={pick(run)}>
      <span className="menu-ic" aria-hidden="true">
        {icon}
      </span>
      <span className="menu-label">{label}</span>
      {kbd && <span className="menu-kbd">{kbd}</span>}
    </button>
  );

  return (
    <div className="board-menu" ref={wrap} onPointerDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={open ? "board-menu-btn open" : "board-menu-btn"}
        aria-label="Цэс"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <MenuIcon />
      </button>
      {open && (
        <div className="menu board-menu-pop" role="menu">
          <div className="menu-head">Шинээр үүсгэх</div>
          <div className="menu-tiles">
            {tiles.map((t) => (
              <button key={t.name} type="button" role="menuitem" className={`menu-tile t-${t.tone}`} aria-label={t.name} title={t.kbd ? `${t.name} (${t.kbd})` : t.name} onClick={pick(t.run)}>
                <span className="tile-ic" aria-hidden="true">
                  {t.icon}
                </span>
                <span className="tile-label">{t.short}</span>
                <span className="tile-kbd">{t.kbd || "\u00a0"}</span>
              </button>
            ))}
          </div>

          <div className="menu-sep" />
          {onCreateFolder && <Row icon={<FolderIcon />} label="Folder үүсгэх" kbd="⇧⌘N" run={onCreateFolder} />}
          <Row icon={<HistoryIcon />} label="Түүх · 7 хоног" kbd="⌘Y" run={onHistory} />
          <Row icon={<LockIcon />} label="Нууц горим" kbd="⌘L" run={onPrivacy} />

          <div className="menu-sep" />
          <Row icon={<HelpIcon />} label="Заавар ба товчлол" kbd="⌘/" run={onHelp} />
          <Row icon={<InfoIcon />} label="Апп-ын тухай" run={onAbout} />

          <div className="menu-sep" />
          <div className="theme-row" role="radiogroup" aria-label="Өдөр / шөнийн горим">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={theme === t.id}
                className={theme === t.id ? "theme-opt active" : "theme-opt"}
                onClick={() => onTheme(t.id)}
              >
                <t.icon />
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
