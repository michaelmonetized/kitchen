import { diffArrays } from "diff";

export type BlameLine = {
  lineNumber: number;
  text: string;
  authorUserId: string;
  authorLabel: string;
  versionId: string;
  timestamp: number;
};

export type VersionSnapshot = {
  _id: string;
  _creationTime: number;
  authorUserId: string;
  authorLabel: string;
  content: string;
};

type LineMeta = {
  authorUserId: string;
  authorLabel: string;
  versionId: string;
  timestamp: number;
};

function linesFromContent(value: string): string[] {
  if (value === "") return [];
  const trimmed = value.endsWith("\n") ? value.slice(0, -1) : value;
  if (trimmed === "") return [""];
  return trimmed.split("\n");
}

function lineMeta(version: VersionSnapshot): LineMeta {
  return {
    authorUserId: version.authorUserId,
    authorLabel: version.authorLabel,
    versionId: version._id,
    timestamp: version._creationTime,
  };
}

export function computeBlame(versions: VersionSnapshot[]): BlameLine[] {
  if (versions.length === 0) return [];
  const sorted =
    versions.length > 1
      ? [...versions].sort((a, b) => a._creationTime - b._creationTime)
      : versions;

  let lines: string[] = [];
  let meta: LineMeta[] = [];
  let prevContent: string | null = null;

  for (const version of sorted) {
    if (prevContent !== null && version.content === prevContent) {
      continue;
    }
    prevContent = version.content;

    const currentMeta = lineMeta(version);
    const nextLines = linesFromContent(version.content);

    if (lines.length === 0) {
      lines = nextLines;
      meta = new Array<LineMeta>(lines.length).fill(currentMeta);
      continue;
    }

    if (nextLines.length === 0) {
      lines = [];
      meta = [];
      continue;
    }

    const prevLen = lines.length;
    const nextLen = nextLines.length;
    const minLen = prevLen < nextLen ? prevLen : nextLen;

    let prefix = 0;
    while (prefix < minLen && lines[prefix] === nextLines[prefix]) {
      prefix++;
    }

    let suffix = 0;
    const maxSuffix = minLen - prefix;
    while (
      suffix < maxSuffix &&
      lines[prevLen - 1 - suffix] === nextLines[nextLen - 1 - suffix]
    ) {
      suffix++;
    }

    // Identical line content (e.g., only trailing newline differed)
    if (prefix === prevLen && prefix === nextLen) {
      continue;
    }

    const nextMeta = new Array<LineMeta>(nextLen);
    for (let i = 0; i < prefix; i++) {
      nextMeta[i] = meta[i];
    }

    const prevMidEnd = prevLen - suffix;
    const nextMidEnd = nextLen - suffix;

    if (prefix === prevMidEnd) {
      // Pure insertion in the middle
      for (let i = prefix; i < nextMidEnd; i++) {
        nextMeta[i] = currentMeta;
      }
    } else if (prefix === nextMidEnd) {
      // Pure deletion in the middle — nothing to write between prefix and suffix
    } else {
      const prevMid = lines.slice(prefix, prevMidEnd);
      const nextMid = nextLines.slice(prefix, nextMidEnd);
      const changes = diffArrays(prevMid, nextMid);
      let srcIdx = prefix;
      let dstIdx = prefix;

      for (let i = 0; i < changes.length; i++) {
        const change = changes[i];
        const count = change.value.length;

        if (!change.added && !change.removed) {
          for (let k = 0; k < count; k++) {
            nextMeta[dstIdx++] = meta[srcIdx++] ?? currentMeta;
          }
          continue;
        }

        if (change.removed) {
          srcIdx += count;
          continue;
        }

        if (change.added) {
          for (let k = 0; k < count; k++) {
            nextMeta[dstIdx++] = currentMeta;
          }
        }
      }
    }

    for (let i = 0; i < suffix; i++) {
      nextMeta[nextLen - 1 - i] = meta[prevLen - 1 - i];
    }

    lines = nextLines;
    meta = nextMeta;
  }

  return lines.map((text, index) => {
    const m = meta[index];
    return {
      lineNumber: index + 1,
      text,
      authorUserId: m.authorUserId,
      authorLabel: m.authorLabel,
      versionId: m.versionId,
      timestamp: m.timestamp,
    };
  });
}