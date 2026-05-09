const BASE = '/api'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail || `Request failed: ${res.status}`)
  }
  if (res.status === 204) return undefined as T
  return res.json()
}

// ── Projects ──────────────────────────────────────────────────────────────
export const api = {
  // Projects
  getProjects: () => request<Project[]>('/projects'),
  createProject: (data: ProjectCreate) =>
    request<Project>('/projects', { method: 'POST', body: JSON.stringify(data) }),
  getProject: (id: number) => request<Project>(`/projects/${id}`),
  updateProject: (id: number, data: ProjectCreate) =>
    request<Project>(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProject: (id: number) =>
    request<void>(`/projects/${id}`, { method: 'DELETE' }),

  // Charter
  getCharter: (pid: number) => request<Charter | null>(`/projects/${pid}/charter`),
  saveCharter: (pid: number, data: Partial<Charter>) =>
    request<Charter>(`/projects/${pid}/charter`, { method: 'POST', body: JSON.stringify(data) }),
  generateCharter: (pid: number) =>
    request<{ content: string }>(`/projects/${pid}/charter/generate`, { method: 'POST' }),

  // Stakeholders
  getStakeholders: (pid: number) => request<Stakeholder[]>(`/projects/${pid}/stakeholders`),
  createStakeholder: (pid: number, data: StakeholderCreate) =>
    request<Stakeholder>(`/projects/${pid}/stakeholders`, { method: 'POST', body: JSON.stringify(data) }),
  updateStakeholder: (pid: number, id: number, data: StakeholderCreate) =>
    request<Stakeholder>(`/projects/${pid}/stakeholders/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteStakeholder: (pid: number, id: number) =>
    request<void>(`/projects/${pid}/stakeholders/${id}`, { method: 'DELETE' }),

  // Requirements
  getRequirements: (pid: number) => request<Requirement[]>(`/projects/${pid}/requirements`),
  createRequirement: (pid: number, data: RequirementCreate) =>
    request<Requirement>(`/projects/${pid}/requirements`, { method: 'POST', body: JSON.stringify(data) }),
  updateRequirement: (pid: number, id: number, data: RequirementCreate) =>
    request<Requirement>(`/projects/${pid}/requirements/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteRequirement: (pid: number, id: number) =>
    request<void>(`/projects/${pid}/requirements/${id}`, { method: 'DELETE' }),

  // WBS
  getWBS: (pid: number) => request<WBSItem[]>(`/projects/${pid}/wbs`),
  getWBSTree: (pid: number) => request<{ tree: WBSNode[] }>(`/projects/${pid}/wbs/tree`),
  createWBSItem: (pid: number, data: WBSItemCreate) =>
    request<WBSItem>(`/projects/${pid}/wbs`, { method: 'POST', body: JSON.stringify(data) }),
  updateWBSItem: (pid: number, id: number, data: WBSItemCreate) =>
    request<WBSItem>(`/projects/${pid}/wbs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteWBSItem: (pid: number, id: number) =>
    request<void>(`/projects/${pid}/wbs/${id}`, { method: 'DELETE' }),
  generateWBS: (pid: number, confirm: boolean) =>
    request<{ content: string ,confirm: boolean}>(`/projects/${pid}/wbs/generate?confirm=${confirm}`, { method: 'POST' }),

  // Schedule
  getActivities: (pid: number) => request<Activity[]>(`/projects/${pid}/schedule`),
  createActivity: (pid: number, data: ActivityCreate) =>
    request<Activity>(`/projects/${pid}/schedule`, { method: 'POST', body: JSON.stringify(data) }),
  updateActivity: (pid: number, id: number, data: ActivityCreate) =>
    request<Activity>(`/projects/${pid}/schedule/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteActivity: (pid: number, id: number) =>
    request<void>(`/projects/${pid}/schedule/${id}`, { method: 'DELETE' }),
  computeCPM: (pid: number) =>
    request<CPMResult>(`/projects/${pid}/schedule/compute-cpm`, { method: 'POST' }),

  // Costs
  getCosts: (pid: number) => request<CostItem[]>(`/projects/${pid}/costs`),
  getCostSummary: (pid: number) => request<CostSummary>(`/projects/${pid}/costs/summary`),
  createCost: (pid: number, data: CostCreate) =>
    request<CostItem>(`/projects/${pid}/costs`, { method: 'POST', body: JSON.stringify(data) }),
  updateCost: (pid: number, id: number, data: CostCreate) =>
    request<CostItem>(`/projects/${pid}/costs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCost: (pid: number, id: number) =>
    request<void>(`/projects/${pid}/costs/${id}`, { method: 'DELETE' }),

  // EVM
  recordEVM: (pid: number, data: EVMInput) =>
    request<EVMReport>(`/projects/${pid}/evm/status`, { method: 'POST', body: JSON.stringify(data) }),
  getEVMReport: (pid: number) => request<{ snapshots: EVMSnapshot[] }>(`/projects/${pid}/evm/report`),
  getLatestEVM: (pid: number) => request<EVMSnapshot>(`/projects/${pid}/evm/latest`),

  // Risks
  getRisks: (pid: number) => request<Risk[]>(`/projects/${pid}/risks`),
  getRiskHeatmap: (pid: number) => request<RiskHeatmap>(`/projects/${pid}/risks/heatmap`),
  createRisk: (pid: number, data: RiskCreate) =>
    request<Risk>(`/projects/${pid}/risks`, { method: 'POST', body: JSON.stringify(data) }),
  updateRisk: (pid: number, id: number, data: RiskCreate) =>
    request<Risk>(`/projects/${pid}/risks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteRisk: (pid: number, id: number) =>
    request<void>(`/projects/${pid}/risks/${id}`, { method: 'DELETE' }),

  // Quality
  getQuality: (pid: number) => request<QualityItem[]>(`/projects/${pid}/quality`),
  createQuality: (pid: number, data: QualityCreate) =>
    request<QualityItem>(`/projects/${pid}/quality`, { method: 'POST', body: JSON.stringify(data) }),
  updateQuality: (pid: number, id: number, data: QualityCreate) =>
    request<QualityItem>(`/projects/${pid}/quality/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteQuality: (pid: number, id: number) =>
    request<void>(`/projects/${pid}/quality/${id}`, { method: 'DELETE' }),

  // Resources
  getResources: (pid: number) => request<Resource[]>(`/projects/${pid}/resources`),
  createResource: (pid: number, data: ResourceCreate) =>
    request<Resource>(`/projects/${pid}/resources`, { method: 'POST', body: JSON.stringify(data) }),
  updateResource: (pid: number, id: number, data: ResourceCreate) =>
    request<Resource>(`/projects/${pid}/resources/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteResource: (pid: number, id: number) =>
    request<void>(`/projects/${pid}/resources/${id}`, { method: 'DELETE' }),
  getRACIMatrix: (pid: number) => request<RACIMatrix>(`/projects/${pid}/resources/raci/matrix`),
  createRACIEntry: (pid: number, data: RACICreate) =>
    request<RACIEntry>(`/projects/${pid}/resources/raci`, { method: 'POST', body: JSON.stringify(data) }),

  // Assistant
  getChatHistory: (pid: number) => request<ChatMessage[]>(`/projects/${pid}/assistant/history`),
  sendMessage: (pid: number, message: string) =>
    request<ChatMessage>(`/projects/${pid}/assistant/chat`, { method: 'POST', body: JSON.stringify({ message }) }),
  clearHistory: (pid: number) =>
    request<void>(`/projects/${pid}/assistant/history`, { method: 'DELETE' }),

  // Settings
  getLLMSettings: () => request<LLMSettings>('/settings/llm'),
  updateLLMSettings: (data: Partial<LLMSettings>) =>
    request<LLMSettings>('/settings/llm', { method: 'PUT', body: JSON.stringify(data) }),
  testLLMConnection: () =>
    request<{ ok: boolean; response?: string; error?: string }>('/settings/llm/test', { method: 'POST' }),
}

// ── Types ────────────────────────────────────────────────────────────────────
export interface Project { id: number; name: string; description?: string; status: string; created_at: string; updated_at: string }
export interface ProjectCreate { name: string; description?: string; status?: string }
export interface Charter { id: number; project_id: number; version: number; objectives?: string; scope?: string; out_of_scope?: string; constraints?: string; assumptions?: string; deliverables?: string; success_criteria?: string; sponsor?: string; budget_estimate?: number; timeline?: string; content_md?: string; created_at: string }
export interface Stakeholder { id: number; project_id: number; name: string; role?: string; organization?: string; email?: string; power: number; interest: number; engagement_level: string; engagement_plan?: string; notes?: string }
export interface StakeholderCreate { name: string; role?: string; organization?: string; email?: string; power: number; interest: number; engagement_level: string; engagement_plan?: string; notes?: string }
export interface Requirement { id: number; project_id: number; req_id: string; title: string; description?: string; category: string; source?: string; priority: string; status: string; rationale?: string; linked_deliverables?: string; linked_tests?: string }
export interface RequirementCreate { title: string; description?: string; category: string; source?: string; priority: string; status: string; rationale?: string; linked_deliverables?: string; linked_tests?: string }
export interface WBSItem { id: number; project_id: number; wbs_code: string; title: string; description?: string; parent_id?: number; level: number; is_work_package: boolean; deliverable?: string; responsible?: string; estimated_cost?: number; estimated_duration?: number; wbs_dictionary?: string }
export interface WBSItemCreate { wbs_code: string; title: string; description?: string; parent_id?: number; level: number; is_work_package: boolean; deliverable?: string; responsible?: string; estimated_cost?: number; estimated_duration?: number; wbs_dictionary?: string }
export interface WBSNode extends WBSItem { children: WBSNode[] }
export interface Activity { id: number; project_id: number; activity_id: string; title: string; description?: string; wbs_item_id?: number; duration: number; predecessors: number[]; resource_names?: string; is_milestone: boolean; early_start?: number; early_finish?: number; late_start?: number; late_finish?: number; total_float?: number; is_critical: boolean }
export interface ActivityCreate { title: string; description?: string; wbs_item_id?: number; duration: number; predecessors: number[]; resource_names?: string; is_milestone: boolean }
export interface CPMResult { project_duration_days: number; critical_path: string[] }
export interface CostItem { id: number; project_id: number; description: string; cost_type: string; wbs_item_id?: number; estimated_cost: number; actual_cost: number; contingency_percent: number; total_with_contingency: number }
export interface CostCreate { description: string; cost_type: string; wbs_item_id?: number; estimated_cost: number; actual_cost: number; contingency_percent: number }
export interface CostSummary { bac: number; total_actual: number; by_type: Record<string, number>; item_count: number }
export interface EVMInput { status_date: string; bac: number; pv: number; ev: number; ac: number; eac_method: string }
export interface EVMReport { snapshot_id: number; status_date: string; bac: number; pv: number; ev: number; ac: number; cv?: number; sv?: number; cpi?: number; spi?: number; eac?: number; etc?: number; vac?: number; tcpi?: number; eac_method: string; narrative?: string; warnings: string[] }
export interface EVMSnapshot extends EVMReport { id: number; project_id: number; created_at: string }
export interface Risk { id: number; project_id: number; risk_id: string; title: string; description?: string; category: string; probability: number; impact: number; risk_score?: number; strategy: string; owner?: string; status: string; response_plan?: string; emv?: number; notes?: string }
export interface RiskCreate { title: string; description?: string; category: string; probability: number; impact: number; strategy: string; owner?: string; status: string; response_plan?: string; emv?: number; notes?: string }
export interface RiskHeatmap { heatmap: string[][][]; risks: { risk_id: string; title: string; probability: number; impact: number; score: number }[] }
export interface QualityItem { id: number; project_id: number; deliverable: string; acceptance_criteria?: string; checklist?: string[]; audit_date?: string; status: string; ncr_description?: string; corrective_action?: string; responsible?: string }
export interface QualityCreate { deliverable: string; acceptance_criteria?: string; checklist?: string[]; audit_date?: string; status: string; ncr_description?: string; corrective_action?: string; responsible?: string }
export interface Resource { id: number; project_id: number; name: string; role?: string; resource_type: string; rate?: number; availability_percent: number; notes?: string }
export interface ResourceCreate { name: string; role?: string; resource_type: string; rate?: number; availability_percent: number; notes?: string }
export interface RACIEntry { id: number; project_id: number; wbs_or_activity: string; resource_id: number; raci_role: string }
export interface RACICreate { wbs_or_activity: string; resource_id: number; raci_role: string }
export interface RACIMatrix { activities: string[]; resources: string[]; matrix: Record<string, Record<string, string>> }
export interface ChatMessage { id: number; role: string; content: string; created_at: string; structured_data?: unknown }
export interface LLMSettings { id: number; provider: string; base_url: string; api_key?: string; model: string; temperature: number }
