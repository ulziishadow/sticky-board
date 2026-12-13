/** Апп-ын тухай мэдээлэл («☰ → Апп-ын тухай») */
export const ABOUT = {
  name: "Sticky Board",
  /** package.json, src-tauri/tauri.conf.json-ийн хувилбартай ижил байлгана */
  version: "0.2.0",
  tagline: "Өдөр тутмын ажил, санаа, хүснэгтээ нэг самбар дээр",
  author: "Б.Өлзий-Эрдэнэ",
  email: "ulzii.shadow@gmail.com",
  built: "Tauri + React",
  /** Ажиллах орчин (tauri.conf.json: minimumSystemVersion, build-ийн процессор) */
  system: "macOS 11 (Big Sur) ба шинэ",
  chip: "Apple чип (M1 ба шинэ)",
  extra: "Шаардлагагүй",
  /** Өгөгдлийн хавтас (Tauri-ийн appDataDir) */
  dataDir: "~/Library/Application Support/mn.stickyboard.app",
  files: [
    ["board.json", "Үндсэн board: note, хүснэгт, Word хуудас"],
    ["folders.json", "Folder-уудын доторх бүх зүйл"],
    ["history.json", "Сүүлийн 7 хоногийн түүх"],
    ["assets.json", "Word хуудсан дахь зургууд"],
    ["templates.json", "Өөрийн Word загварууд"],
  ] as [string, string][],
};
