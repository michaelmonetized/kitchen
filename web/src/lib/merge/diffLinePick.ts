import { diffArrays } from "diff";

export type PickSide = "left" | "right" | "both" | "skip";

export type MergeRow = {
  id: string;
  left: string | null;
  right: string | null;
  kind: "equal" | "left" | "right" | "conflict";
  pick: PickSide;
};

function linesFromContent(value: string): string[] {
  if (value === "") return [];
  const trimmed = value.endsWith("\n") ? value.slice(0, -1) : value;
  if (trimmed === "") return [""];
  return trimmed.split("\n");
}

export function buildMergeRows(left: string, right: string): MergeRow[] {
  const leftLines = linesFromContent(left);
  const rightLines = linesFromContent(right);
  const leftLen = leftLines.length;
  const rightLen = rightLines.length;
  const minLen = leftLen < rightLen ? leftLen : rightLen;

  let prefix = 0;
  while (prefix < minLen && leftLines[prefix] === rightLines[prefix]) {
    prefix++;
  }

  let suffix = 0;
  const maxSuffix = minLen - prefix;
  while (
    suffix < maxSuffix &&
    leftLines[leftLen - 1 - suffix] === rightLines[rightLen - 1 - suffix]
  ) {
    suffix++;
  }

  const rows: MergeRow[] = [];
  let id = 0;

  for (let i = 0; i < prefix; i++) {
    const line = leftLines[i];
    rows.push({
      id: String(id++),
      left: line,
      right: line,
      kind: "equal",
      pick: "both",
    });
  }

  const leftMidEnd = leftLen - suffix;
  const rightMidEnd = rightLen - suffix;

  if (prefix === leftMidEnd) {
    for (let i = prefix; i < rightMidEnd; i++) {
      rows.push({
        id: String(id++),
        left: null,
        right: rightLines[i],
        kind: "right",
        pick: "right",
      });
    }
  } else if (prefix === rightMidEnd) {
    for (let i = prefix; i < leftMidEnd; i++) {
      rows.push({
        id: String(id++),
        left: leftLines[i],
        right: null,
        kind: "left",
        pick: "left",
      });
    }
  } else {
    const changes = diffArrays(
      leftLines.slice(prefix, leftMidEnd),
      rightLines.slice(prefix, rightMidEnd),
    );

    for (let i = 0; i < changes.length; i++) {
      const change = changes[i];

      if (!change.added && !change.removed) {
        for (const line of change.value) {
          rows.push({
            id: String(id++),
            left: line,
            right: line,
            kind: "equal",
            pick: "both",
          });
        }
        continue;
      }

      if (
        change.removed &&
        i + 1 < changes.length &&
        changes[i + 1].added
      ) {
        const removedLines = change.value;
        const addedLines = changes[i + 1].value;
        const maxLen = Math.max(removedLines.length, addedLines.length);

        for (let j = 0; j < maxLen; j++) {
          const leftLine = removedLines[j] ?? null;
          const rightLine = addedLines[j] ?? null;
          rows.push({
            id: String(id++),
            left: leftLine,
            right: rightLine,
            kind: "conflict",
            pick:
              leftLine !== null && rightLine === null
                ? "left"
                : rightLine !== null && leftLine === null
                  ? "right"
                  : "left",
          });
        }
        i++;
        continue;
      }

      if (change.removed) {
        for (const line of change.value) {
          rows.push({
            id: String(id++),
            left: line,
            right: null,
            kind: "left",
            pick: "left",
          });
        }
        continue;
      }

      if (change.added) {
        for (const line of change.value) {
          rows.push({
            id: String(id++),
            left: null,
            right: line,
            kind: "right",
            pick: "right",
          });
        }
      }
    }
  }

  for (let i = leftMidEnd; i < leftLen; i++) {
    const line = leftLines[i];
    rows.push({
      id: String(id++),
      left: line,
      right: line,
      kind: "equal",
      pick: "both",
    });
  }

  return rows;
}

export function composeMergedContent(rows: MergeRow[]): string {
  const result: string[] = [];

  for (const row of rows) {
    switch (row.pick) {
      case "left":
        if (row.left !== null) result.push(row.left);
        break;
      case "right":
        if (row.right !== null) result.push(row.right);
        break;
      case "both":
        if (row.left !== null) result.push(row.left);
        else if (row.right !== null) result.push(row.right);
        break;
      case "skip":
        break;
    }
  }

  return result.join("\n");
}