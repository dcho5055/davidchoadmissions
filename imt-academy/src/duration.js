// 3.67 hours → "3시간 40분" / "3 hr 40 min"
export function duration(hours, ko) {
  const total = Math.round(Math.abs(hours) * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  const parts = [h && (ko ? `${h}시간` : `${h} hr`), m && (ko ? `${m}분` : `${m} min`)].filter(Boolean);
  return (hours < 0 && total ? "-" : "") + (parts.join(" ") || (ko ? "0시간" : "0 hr"));
}
