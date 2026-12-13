#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // board.json файлыг апп-ын өгөгдлийн хавтаст хадгална
        // (~/Library/Application Support/mn.stickyboard.app/)
        .plugin(tauri_plugin_store::Builder::new().build())
        // Цонхны хэмжээ, байрлал, аль дэлгэц дээр байсныг хаахад хадгалж,
        // дахин нээхэд сэргээнэ
        .plugin(tauri_plugin_window_state::Builder::default().build())
        // Word хуудсыг PDF / .docx болгон хадгалах: «Хадгалах» цонх ба файл бичих
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .run(tauri::generate_context!())
        .expect("Sticky Board-ыг ажиллуулахад алдаа гарлаа");
}
