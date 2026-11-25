"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { getErrorMessage } from "@/lib/errors";
import { api } from "../../../../../convex/_generated/api";

export default function PublicProjectPage() {
  const params = useParams<{ username: string; project: string }>();
  const username = params.username;
  const projectName = params.project;

  const data = useQuery(api.social.getPublicProjectByPath, {
    username,
    projectName,
  });

  const tree = useQuery(
    api.social.listPublicProjectTree,
    data?.project?._id ? { projectId: data.project._id } : "skip",
  );
  const forkProject = useMutation(api.admin.forkProject);
  const router = useRouter();
  const [forkError, setForkError] = useState<string | null>(null);
  const [forking, setForking] = useState(false);

  if (data === undefined) {
    return <p className="mx-auto max-w-3xl px-5 pb-24 pt-28 text-muted sm:px-8">Loading…</p>;
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-3xl px-5 pb-24 pt-28 sm:px-8">
        <h1 className="text-2xl font-semibold">Not found</h1>
        <p className="mt-2 text-muted">This project is private or does not exist.</p>
        <Link href="/discover" className="mt-6 inline-block text-accent hover:underline">
          Browse public projects
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-5 pb-24 pt-28 sm:px-8">
      <p className="text-sm text-muted">
        <Link href="/discover" className="hover:text-foreground">
          Discover
        </Link>{" "}
        / {username}
      </p>
      <h1 className="mt-2 font-mono text-3xl font-semibold text-foreground">
        {username}/{projectName}
      </h1>
      <p className="mt-3 text-muted">
        FOSS project by {data.owner.displayName ?? data.owner.username}. Per-file ACL may hide
        paths like <span className="font-mono">.env</span> from this tree.
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        {data.isOwner && (
          <Link
            href={`/app/projects/${data.project._id}`}
            className="inline-block rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-surface"
          >
            Open in app
          </Link>
        )}
        <button
          type="button"
          disabled={forking}
          onClick={async () => {
            setForkError(null);
            setForking(true);
            try {
              const id = await forkProject({ projectId: data.project._id });
              router.push(`/app/projects/${id}`);
            } catch (err) {
              setForkError(getErrorMessage(err, "Sign in to fork this project"));
            } finally {
              setForking(false);
            }
          }}
          className="rounded-lg border border-border-strong px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-muted disabled:opacity-50"
        >
          {forking ? "Forking…" : "Fork to my account"}
        </button>
      </div>
      {forkError && <p className="mt-3 text-sm text-red-700">{forkError}</p>}

      <h2 className="mt-10 text-sm font-medium uppercase tracking-wide text-muted">Tree</h2>
      <ul className="mt-4 space-y-1 font-mono text-sm">
        {(tree ?? []).map((node) => (
          <li key={node._id} className="text-foreground">
            {node.type === "dir" ? "📁" : "📄"} {node.name}
            {node.forked ? " (forked)" : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}