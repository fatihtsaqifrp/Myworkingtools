export function FolderMark() {
  return (
    <svg className="folder-mark" viewBox="0 0 48 44" aria-hidden="true" fill="none" stroke="#242447" strokeWidth="2.5" strokeLinejoin="round">
      <path d="M3 34V9Q3 4 8 4H18L23 9H39Q44 9 44 14V34Z" fill="#ffa944" />
      <path d="M12 20 10 8 36 3 39 20" fill="#fff" />
      <path d="M3 19Q3 14 8 14H40Q45 14 45 19L43 35Q43 40 38 40H10Q5 40 5 35Z" fill="#ffd34c" />
      <g className="folder-eyes" strokeLinecap="round" strokeWidth="3.5">
        <path d="M15 24v3M33 24v3" />
      </g>
      <path d="M20 29Q24 35 28 29" strokeLinecap="round"/>
      <path d="M10 30h3M35 30h3" stroke="#f78b68" strokeWidth="3" strokeLinecap="round"/>
    </svg>
  );
}
