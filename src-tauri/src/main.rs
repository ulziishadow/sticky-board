// Release build-д Windows дээр нэмэлт консол цонх гаргахгүй
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    sticky_board_lib::run()
}
