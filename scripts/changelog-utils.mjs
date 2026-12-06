export function formatChangelogEntry({ date, hash, version, subject }) {
  const versionPart = version ? ` · \`v${version}\`` : '';
  const readableSubject = subject.replace(/^\[v\d+\.\d+\.\d+\.\d+\]\s*/, '');
  return `- ${date} · \`${hash}\`${versionPart} — ${readableSubject}`;
}

export function insertChangelogEntry(contents, entry, date, hash) {
  if (contents.includes(`\`${hash}\``)) return contents;

  const heading = `## ${date}`;
  const headingIndex = contents.indexOf(`${heading}\n`);
  if (headingIndex >= 0) {
    const insertAt = headingIndex + heading.length + 1;
    return `${contents.slice(0, insertAt)}\n${entry}${contents.slice(insertAt)}`;
  }

  const firstDateHeading = contents.indexOf('\n## ');
  const newSection = `\n${heading}\n\n${entry}\n`;
  if (firstDateHeading >= 0) {
    return `${contents.slice(0, firstDateHeading)}${newSection}${contents.slice(firstDateHeading)}`;
  }
  return `${contents.trimEnd()}\n${newSection}`;
}
