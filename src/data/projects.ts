import type { Project } from '@/types/content'
import { ledgerFlowProject } from './projects/ledgerApi'
import { jobQueueProject } from './projects/jobQueue'
import { vaultDropProject } from './projects/vaultDrop'
import { pulseBoardProject } from './projects/pulseBoard'
import { retailAnalyticsProject } from './projects/retailAnalytics'

export const projects: Project[] = [
  ledgerFlowProject,
  jobQueueProject,
  vaultDropProject,
  pulseBoardProject,
  retailAnalyticsProject,
]

export function findProject(slug: string): Project | undefined {
  return projects.find((project) => project.slug === slug)
}
