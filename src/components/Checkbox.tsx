import { CheckIcon } from "./icons";

interface Props {
  checked: boolean;
  onToggle: () => void;
  label: string;
  small?: boolean;
}

export function Checkbox({ checked, onToggle, label, small }: Props) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className={small ? "check small" : "check"}
      onClick={onToggle}
    >
      <span className="check-box">{checked && <CheckIcon size={small ? 10 : 12} />}</span>
    </button>
  );
}
