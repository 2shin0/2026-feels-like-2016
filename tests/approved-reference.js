// Adapt only an in-memory reference copy. Never edit recap-prototype.html.
// Keep the full-frame regression comparison while allowing these explicit
// user-approved changes in both the Node trace test and browser pixel test.
export function approvedReference(source) {
  const removals = [
    "g.fillStyle = '#0002'; g.fillRect(x, 74, W, 474);",
    "txt(months[i], x + 180, 331, 70, '#fff', '600', 'center', 'Georgia');",
    "g.fillStyle = '#f9f9f9'; g.fillRect(44, 389, 272, 45);",
    "txt('Keep these memories', 180, 417, 15, '#007aff', '600', 'center');",
  ];
  for (const drawing of removals) {
    if (!source.includes(drawing)) throw new Error('원본의 월별 사진 장면을 확인할 수 없습니다.');
    source = source.replace(drawing, '');
  }
  const originalCaption = 'Saved to Camera Roll ♡';
  if (!source.includes(originalCaption)) throw new Error('원본의 마무리 문구를 확인할 수 없습니다.');
  source = source.replace(originalCaption, 'Your memories have been saved ♡');
  return source;
}
