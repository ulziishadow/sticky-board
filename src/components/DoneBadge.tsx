import { CheckIcon } from "./icons";

/** «Done» болгосон note-ийн баруун доод буланд ногоон ✓ тэмдэг */
export function DoneBadge() {
  return (
    <span className="done-badge" role="img" aria-label="Дууссан" title="Дууссан">
      <CheckIcon size={12} color="#fff" />
    </span>
  );
}
