import type { Project } from '#lib/types/project.ts';

export interface ProjectMeta {
  name: string;
}

/** Derive ProjectMeta from API Project data */
export function projectToMeta(
  project: Project | null | undefined,
  fallbackId?: string
): ProjectMeta {
  if (!project) {
    return {
      name: fallbackId ?? '',
    };
  }
  return {
    name: project.name,
  };
}
