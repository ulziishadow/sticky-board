import { parseRich } from "../lib/richtext";

/** `*үг*` хэсгүүдийг тод харуулна, одыг нь далд болгоно */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {parseRich(text).map((s, i) => (s.bold ? <strong key={i}>{s.text}</strong> : <span key={i}>{s.text}</span>))}
    </>
  );
}
