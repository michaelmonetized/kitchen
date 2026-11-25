"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { getErrorMessage } from "@/lib/errors";
import { api } from "../../../convex/_generated/api";

export function ProjectList() {
  const projects = useQuery(api.queries.projectsForUser, {});
  const createProject = useMutation(api.admin.createProject);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (projects === undefined) {
    return <p className="text-stone-500">Loading projects…</p>;
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await createProject({ name: name.trim() });
      setName("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not create project"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-stone-600">New personal project</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="notes"
            className="rounded-md border border-stone-300 px-3 py-2"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-50"
        >
          Create
        </button>
        {error && <p className="text-sm text-red-700">{error}</p>}
      </form>

      {projects.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stone-300 p-8 text-center">
          <p className="text-stone-600">No projects yet.</p>
          <p className="mt-2 text-sm text-stone-500">
            Create a personal project here, or an org project in Settings.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {projects.map(({ org, project, mirrorName }) => (
            <li key={String(project._id)}>
              <Link
                href={`/app/projects/${String(project._id)}`}
                className="block rounded-lg border border-stone-200 bg-white p-4 hover:border-stone-400"
              >
                <p className="font-medium text-stone-900">{String(project.name)}</p>
                <p className="text-sm text-stone-500">
                  {org ? String(org.name) : "Personal"}
                  <span className="ml-2 font-mono text-xs text-stone-400">
                    ~/Projects/{mirrorName}
                  </span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
