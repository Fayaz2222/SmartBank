// Safe text formatter: **bold**, "- " / "* " bullets, "1." lists and "Label:" lines. No HTML injection.
function inline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part
  );
}
export default function Formatted({ text }) {
  const blocks = [];
  let list = null;
  text.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    const bullet = line.match(/^[-*•]\s+(.*)/);
    const numbered = line.match(/^\d+[.)]\s+(.*)/);
    if (bullet || numbered) {
      const kind = bullet ? "ul" : "ol";
      if (!list || list.kind !== kind) { list = { kind, items: [] }; blocks.push(list); }
      list.items.push((bullet || numbered)[1]);
    } else if (line) {
      list = null;
      blocks.push({ kind: "p", text: line.replace(/^#+\s*/, ""), key: i });
    }
  });
  return blocks.map((b, i) => {
    if (b.kind === "p") {
      const m = b.text.match(/^(Summary|Likely type|Urgency|Next steps):\s*(.*)$/);
      return m
        ? <p key={i}><strong>{m[1]}:</strong> {inline(m[2])}</p>
        : <p key={i}>{inline(b.text)}</p>;
    }
    const Tag = b.kind;
    return <Tag key={i}>{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</Tag>;
  });
}

