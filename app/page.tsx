'use client'

import React, { useState, useCallback, useMemo } from 'react'
import { callAIAgent, AIAgentResponse } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
// Card components available via GlassCard
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Checkbox } from '@/components/ui/checkbox'
import {
  HiOutlineUsers, HiOutlineBriefcase, HiOutlineCalendar, HiOutlineChartBar,
  HiOutlineMail, HiOutlineSearch, HiOutlinePlus, HiOutlineChevronRight,
  HiOutlineCheck, HiOutlineX,
  HiOutlineClock, HiOutlineLocationMarker,
  HiOutlineCurrencyDollar,
  HiOutlineExternalLink
} from 'react-icons/hi'
import {
  FiTarget, FiSend, FiClipboard, FiTrendingUp,
  FiTrendingDown, FiBarChart2, FiMessageSquare, FiSettings, FiMenu, FiChevronLeft
} from 'react-icons/fi'

// ─── Agent IDs ───
const AGENT_IDS = {
  SOURCING: '699fe8d32f2d2960b9e28513',
  MATCHING: '699fe8d37bf6b8522023831d',
  EVALUATION: '699fe8d310134bfe58ea5f8f',
  SCHEDULER: '699fe8ff10134bfe58ea5f91',
  ANALYSIS: '699fe91c3b7d3bd4ac508d49',
  NEGOTIATION: '699fe8d42f2d2960b9e28517',
  COMMUNICATION: '699fe8ff97fc9c57f69998a3',
} as const

// ─── Types ───
type Stage = 'sourced' | 'matched' | 'screening' | 'interview' | 'evaluation' | 'offer' | 'hired' | 'rejected'

interface Candidate {
  id: string; name: string; currentRole: string; company: string; location: string; email: string
  skills: string[]; experienceYears: number; relevanceScore: number; matchScore?: number
  skillsMatch?: number; experienceMatch?: number; culturalFit?: number
  strengths?: string[]; gaps?: string[]; reasoning?: string; stage: Stage
  screeningResults?: any; interviewNotes?: string; analysisReport?: any; offerData?: any
  communications?: { type: string; date: string; subject: string }[]
  lastActivity: string; roleId: string; sourceUrl?: string; summary?: string
}

interface Role {
  id: string; title: string; department: string; description: string; requirements: string
  skills: string[]; experience: string; location: string; salaryRange: string
  status: 'active' | 'paused' | 'closed'; createdAt: string
}

interface Interview {
  id: string; candidateId: string; candidateName: string; candidateEmail: string
  interviewer: string; date: string; time: string; duration: string; meetingLink: string
  status: 'scheduled' | 'completed' | 'cancelled'; notes?: string; analysis?: any; roleId: string
}

type NavItem = 'dashboard' | 'roles' | 'candidates' | 'interviews' | 'offers' | 'communications' | 'settings'

// ─── Helpers ───
const genId = () => Math.random().toString(36).substring(2, 11)

const parseAgentResponse = (result: AIAgentResponse) => {
  if (!result.success || !result.response) return null
  const data = result.response.result
  if (data && typeof data === 'object' && Object.keys(data).length > 0) return data
  if (result.response.message) {
    try { return JSON.parse(result.response.message) } catch { /* noop */ }
  }
  return null
}

const safeArr = (val: any): any[] => Array.isArray(val) ? val : []

const fmtDate = (d: string) => {
  try { return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) }
  catch { return d }
}

const stageLabels: Record<Stage, string> = {
  sourced: 'Sourced', matched: 'Matched', screening: 'Screening', interview: 'Interview',
  evaluation: 'Evaluation', offer: 'Offer', hired: 'Hired', rejected: 'Rejected'
}
const stageBg: Record<Stage, string> = {
  sourced: 'bg-blue-100 text-blue-700 border-blue-200',
  matched: 'bg-purple-100 text-purple-700 border-purple-200',
  screening: 'bg-amber-100 text-amber-700 border-amber-200',
  interview: 'bg-cyan-100 text-cyan-700 border-cyan-200',
  evaluation: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  offer: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  hired: 'bg-green-100 text-green-800 border-green-200',
  rejected: 'bg-red-100 text-red-700 border-red-200'
}

// ─── Sample Data ───
const initRoles: Role[] = [
  { id: 'r1', title: 'Senior Frontend Engineer', department: 'Engineering', description: 'We are looking for a Senior Frontend Engineer with expertise in React, TypeScript, and modern web technologies to build scalable user interfaces.', requirements: '5+ years frontend development. Expert in React and TypeScript. Next.js experience. Strong web performance and accessibility.', skills: ['React', 'TypeScript', 'Next.js', 'Tailwind CSS', 'GraphQL'], experience: '5+ years', location: 'Remote', salaryRange: '$150,000 - $200,000', status: 'active', createdAt: '2026-02-10' },
  { id: 'r2', title: 'Product Manager', department: 'Product', description: 'Seeking a Product Manager to own product strategy for our B2B SaaS platform.', requirements: '4+ years product management in B2B SaaS. Data-driven approach. Agile experience.', skills: ['Product Strategy', 'Agile', 'Data Analysis', 'Stakeholder Management'], experience: '4+ years', location: 'New York, NY', salaryRange: '$130,000 - $170,000', status: 'active', createdAt: '2026-02-15' },
  { id: 'r3', title: 'Data Scientist', department: 'Analytics', description: 'Looking for a Data Scientist to develop ML models and data pipelines.', requirements: '3+ years data science or ML. Python, SQL, ML frameworks. Cloud platforms experience.', skills: ['Python', 'Machine Learning', 'SQL', 'TensorFlow', 'AWS'], experience: '3+ years', location: 'San Francisco, CA', salaryRange: '$160,000 - $210,000', status: 'active', createdAt: '2026-02-20' },
]

const initCandidates: Candidate[] = [
  { id: 'c1', name: 'Sarah Chen', currentRole: 'Frontend Developer', company: 'TechCorp', location: 'San Francisco, CA', email: 'sarah.chen@email.com', skills: ['React', 'TypeScript', 'Next.js', 'CSS'], experienceYears: 6, relevanceScore: 92, matchScore: 92, skillsMatch: 95, experienceMatch: 88, culturalFit: 90, strengths: ['Strong React expertise', 'Open source contributor'], gaps: ['Limited GraphQL'], stage: 'matched', lastActivity: '2026-02-25', roleId: 'r1', summary: 'Experienced frontend developer with 6 years building React applications.' },
  { id: 'c2', name: 'James Wilson', currentRole: 'Senior UI Engineer', company: 'DesignLab', location: 'Remote', email: 'james.w@email.com', skills: ['React', 'Vue.js', 'TypeScript', 'Tailwind CSS', 'GraphQL'], experienceYears: 8, relevanceScore: 88, matchScore: 88, skillsMatch: 90, experienceMatch: 92, culturalFit: 82, strengths: ['Full-stack capabilities', 'Design system experience'], gaps: ['No Next.js production experience'], stage: 'screening', lastActivity: '2026-02-24', roleId: 'r1', summary: 'Senior UI engineer with design system experience.' },
  { id: 'c3', name: 'Emily Rodriguez', currentRole: 'React Developer', company: 'StartupXYZ', location: 'Austin, TX', email: 'emily.r@email.com', skills: ['React', 'JavaScript', 'Node.js'], experienceYears: 4, relevanceScore: 78, stage: 'sourced', lastActivity: '2026-02-23', roleId: 'r1', summary: 'React developer transitioning from startup.' },
  { id: 'c4', name: 'Michael Park', currentRole: 'Product Lead', company: 'SaaS Inc', location: 'New York, NY', email: 'michael.p@email.com', skills: ['Product Strategy', 'Agile', 'SQL', 'User Research'], experienceYears: 6, relevanceScore: 90, matchScore: 85, skillsMatch: 82, experienceMatch: 90, culturalFit: 88, strengths: ['Strong B2B experience'], gaps: ['Limited enterprise'], stage: 'interview', lastActivity: '2026-02-24', roleId: 'r2', summary: 'Product leader with B2B SaaS background.' },
  { id: 'c5', name: 'Lisa Thompson', currentRole: 'Associate PM', company: 'BigTech', location: 'Seattle, WA', email: 'lisa.t@email.com', skills: ['Roadmapping', 'Analytics', 'Scrum'], experienceYears: 3, relevanceScore: 72, stage: 'sourced', lastActivity: '2026-02-22', roleId: 'r2', summary: 'Associate PM with strong analytics.' },
  { id: 'c6', name: 'David Kim', currentRole: 'ML Engineer', company: 'AI Labs', location: 'San Francisco, CA', email: 'david.k@email.com', skills: ['Python', 'TensorFlow', 'PyTorch', 'SQL', 'AWS'], experienceYears: 5, relevanceScore: 95, matchScore: 94, skillsMatch: 96, experienceMatch: 92, culturalFit: 91, strengths: ['Published ML researcher', 'Production ML'], gaps: [], stage: 'evaluation', lastActivity: '2026-02-25', roleId: 'r3', summary: 'ML engineer with research publications.', analysisReport: { candidate_name: 'David Kim', competency_scores: { technical_ability: 9, problem_solving: 8, communication: 7, leadership_potential: 7, cultural_alignment: 8 }, key_strengths: ['Deep ML knowledge', 'Production systems experience'], areas_of_concern: ['Communication could improve'], bias_flags: [], recommendation: 'strong_hire', recommendation_reasoning: 'Exceptional technical skills with production experience.', follow_up_questions: [], overall_score: 88 } },
  { id: 'c7', name: 'Anna Kowalski', currentRole: 'Data Analyst', company: 'DataCo', location: 'Chicago, IL', email: 'anna.k@email.com', skills: ['Python', 'SQL', 'Tableau'], experienceYears: 3, relevanceScore: 68, stage: 'rejected', lastActivity: '2026-02-20', roleId: 'r3' },
  { id: 'c8', name: 'Robert Chang', currentRole: 'Full Stack Developer', company: 'WebDev Co', location: 'Portland, OR', email: 'robert.c@email.com', skills: ['React', 'TypeScript', 'Node.js', 'Next.js'], experienceYears: 7, relevanceScore: 85, matchScore: 86, skillsMatch: 88, experienceMatch: 85, culturalFit: 84, strengths: ['Next.js production experience'], gaps: ['More backend focused'], stage: 'offer', lastActivity: '2026-02-26', roleId: 'r1', summary: 'Full stack developer with strong Next.js experience.', offerData: { market_data: { role: 'Senior Frontend Engineer', location: 'Remote', percentile_25: '$145,000', percentile_50: '$175,000', percentile_75: '$200,000', percentile_90: '$225,000', data_sources: ['Levels.fyi', 'Glassdoor'] }, recommended_offer: { base_salary: '$180,000', signing_bonus: '$15,000', annual_bonus: '15%', equity: '$40,000/yr RSUs', benefits_highlights: ['Full health', 'Unlimited PTO', '401k match'], total_compensation: '$210,000' }, negotiation_strategy: { approach: 'Competitive but fair market offer', talking_points: ['Above median market rate', 'Strong equity package', 'Comprehensive benefits'], counter_scenarios: [{ scenario: 'Candidate asks for $200k base', response: 'Offer increased signing bonus instead' }] }, summary: 'Offer positioned at 75th percentile.' } },
]

const initInterviews: Interview[] = [
  { id: 'i1', candidateId: 'c4', candidateName: 'Michael Park', candidateEmail: 'michael.p@email.com', interviewer: 'hiring-manager@company.com', date: '2026-02-27', time: '10:00 AM', duration: '60 min', meetingLink: 'https://meet.google.com/abc-def', status: 'scheduled', roleId: 'r2' },
  { id: 'i2', candidateId: 'c6', candidateName: 'David Kim', candidateEmail: 'david.k@email.com', interviewer: 'tech-lead@company.com', date: '2026-02-25', time: '2:00 PM', duration: '45 min', meetingLink: 'https://meet.google.com/xyz-uvw', status: 'completed', notes: 'Strong technical depth. Excellent problem-solving. Good communication of complex concepts.', roleId: 'r3' },
]

// ─── Sub-components ───
function GlassCard({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem] shadow-md", className)} {...props}>{children}</div>
}

function StatCard({ title, value, trend, up, icon: Icon }: { title: string; value: string | number; trend: string; up: boolean; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <GlassCard className="p-5 hover:shadow-lg transition-shadow">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground tracking-[-0.01em]">{title}</p>
          <p className="text-3xl font-semibold mt-1 tracking-[-0.01em]">{value}</p>
          <div className={cn("flex items-center gap-1 mt-2 text-xs font-medium", up ? "text-emerald-600" : "text-red-500")}>
            {up ? <FiTrendingUp className="w-3 h-3" /> : <FiTrendingDown className="w-3 h-3" />}
            {trend}
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-primary/10"><Icon className="w-5 h-5 text-primary" /></div>
      </div>
    </GlassCard>
  )
}

function ScoreBadge({ score, size = 'md' }: { score: number; size?: 'sm' | 'md' | 'lg' }) {
  const c = score >= 85 ? 'text-emerald-600 bg-emerald-50 border-emerald-200' : score >= 70 ? 'text-amber-600 bg-amber-50 border-amber-200' : 'text-red-600 bg-red-50 border-red-200'
  const s = size === 'sm' ? 'text-xs px-1.5 py-0.5' : size === 'lg' ? 'text-lg px-3 py-1.5 font-semibold' : 'text-sm px-2 py-1'
  return <span className={cn("rounded-full border font-medium inline-flex", c, s)}>{score}%</span>
}

function Loader({ msg }: { msg: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-4">
      <div className="w-12 h-12 border-4 border-primary/20 rounded-full animate-spin border-t-primary" />
      <p className="text-sm text-muted-foreground font-medium animate-pulse">{msg}</p>
    </div>
  )
}

function Empty({ icon: Icon, title, desc, action, onAction }: { icon: React.ComponentType<{ className?: string }>; title: string; desc: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
      <div className="p-4 rounded-2xl bg-muted/50"><Icon className="w-8 h-8 text-muted-foreground" /></div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-md">{desc}</p>
      {action && onAction && <Button onClick={onAction} className="mt-2">{action}</Button>}
    </div>
  )
}

function StatusMsg({ type, msg }: { type: 'success' | 'error'; msg: string }) {
  return (
    <div className={cn("flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium",
      type === 'success' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'
    )}>
      {type === 'success' ? <HiOutlineCheck className="w-4 h-4 flex-shrink-0" /> : <HiOutlineX className="w-4 h-4 flex-shrink-0" />}
      <span>{msg}</span>
    </div>
  )
}

// ─── Main ───
export default function RecruitmentApp() {
  const [nav, setNav] = useState<NavItem>('dashboard')
  const [collapsed, setCollapsed] = useState(false)
  const [roles, setRoles] = useState<Role[]>(initRoles)
  const [candidates, setCandidates] = useState<Candidate[]>(initCandidates)
  const [interviews, setInterviews] = useState<Interview[]>(initInterviews)
  const [selRoleId, setSelRoleId] = useState<string | null>(null)
  const [selCandId, setSelCandId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [showCreateRole, setShowCreateRole] = useState(false)
  const [candDetail, setCandDetail] = useState(false)
  const [loading, setLoading] = useState<Record<string, boolean>>({})
  const [status, setStatus] = useState<Record<string, { type: 'success' | 'error'; msg: string } | null>>({})
  const [showSchedule, setShowSchedule] = useState(false)
  const [showAnalysis, setShowAnalysis] = useState(false)
  const [showOffer, setShowOffer] = useState(false)
  const [showComm, setShowComm] = useState(false)
  const [showScreen, setShowScreen] = useState(false)
  const [selIds, setSelIds] = useState<string[]>([])
  const [newRole, setNewRole] = useState<Partial<Role>>({})
  const [schedForm, setSchedForm] = useState({ candidateName: '', candidateEmail: '', interviewerEmail: '', dateRange: '', duration: '60 min' })
  const [analysisForm, setAnalysisForm] = useState({ candidateName: '', notes: '' })
  const [offerForm, setOfferForm] = useState({ candidateName: '', roleTitle: '', location: '', budget: '', expectations: '' })
  const [commForm, setCommForm] = useState({ candidateName: '', candidateEmail: '', type: 'status_update', roleTitle: '', notes: '' })
  const [screenForm, setScreenForm] = useState({ candidateName: '', roleTitle: '', requirements: '' })

  const selRole = useMemo(() => roles.find(r => r.id === selRoleId), [roles, selRoleId])
  const selCand = useMemo(() => candidates.find(c => c.id === selCandId), [candidates, selCandId])
  const roleCands = useMemo(() => selRoleId ? candidates.filter(c => c.roleId === selRoleId) : [], [candidates, selRoleId])

  const stats = useMemo(() => ({
    openRoles: roles.filter(r => r.status === 'active').length,
    activeCands: candidates.filter(c => !['hired', 'rejected'].includes(c.stage)).length,
    intThisWeek: interviews.filter(i => i.status === 'scheduled').length,
    offersPending: candidates.filter(c => c.stage === 'offer').length,
  }), [roles, candidates, interviews])

  const setLd = (k: string, v: boolean) => setLoading(p => ({ ...p, [k]: v }))
  const setSt = (k: string, v: { type: 'success' | 'error'; msg: string } | null) => setStatus(p => ({ ...p, [k]: v }))

  // ─── Agent Handlers ───
  const handleSource = useCallback(async () => {
    if (!selRole) return
    setLd('sourcing', true); setSt('sourcing', null)
    try {
      const msg = `Search for candidates matching this job:\n\nRole: ${selRole.title}\nDepartment: ${selRole.department}\nLocation: ${selRole.location}\nExperience: ${selRole.experience}\nSkills: ${selRole.skills.join(', ')}\n\nDescription: ${selRole.description}\n\nRequirements: ${selRole.requirements}\n\nFind 8-10 qualified candidates.`
      const res = await callAIAgent(msg, AGENT_IDS.SOURCING)
      const data = parseAgentResponse(res)
      if (data) {
        const newC: Candidate[] = safeArr(data.candidates).map((c: any, i: number) => ({
          id: genId(), name: c.name || `Candidate ${i + 1}`, currentRole: c.current_role || 'N/A',
          company: c.company || 'N/A', location: c.location || 'N/A',
          email: `${(c.name || 'candidate').toLowerCase().replace(/\s+/g, '.')}@email.com`,
          skills: safeArr(c.skills), experienceYears: Number(c.experience_years) || 0,
          relevanceScore: Number(c.relevance_score) || 0, stage: 'sourced' as Stage,
          lastActivity: new Date().toISOString().split('T')[0], roleId: selRole.id,
          sourceUrl: c.source_url || '', summary: c.summary || '',
        }))
        setCandidates(p => [...p, ...newC])
        setSt('sourcing', { type: 'success', msg: `Found ${newC.length} candidates. ${data.search_summary || ''}` })
      } else { setSt('sourcing', { type: 'error', msg: 'Failed to parse sourcing results.' }) }
    } catch (e: any) { setSt('sourcing', { type: 'error', msg: e.message || 'Sourcing failed.' }) }
    setLd('sourcing', false)
  }, [selRole])

  const handleMatch = useCallback(async () => {
    if (!selRole || selIds.length === 0) return
    setLd('matching', true); setSt('matching', null)
    try {
      const sel = candidates.filter(c => selIds.includes(c.id))
      const list = sel.map(c => `- ${c.name}: ${c.currentRole} at ${c.company}, Skills: ${c.skills.join(', ')}, ${c.experienceYears}y exp`).join('\n')
      const msg = `Match and rank these candidates against:\n\nRole: ${selRole.title}\nRequirements: ${selRole.requirements}\nSkills: ${selRole.skills.join(', ')}\n\nCandidates:\n${list}\n\nScore each on skills_match, experience_match, cultural_fit with reasoning.`
      const res = await callAIAgent(msg, AGENT_IDS.MATCHING)
      const data = parseAgentResponse(res)
      if (data) {
        const ranked = safeArr(data.ranked_candidates)
        setCandidates(p => p.map(c => {
          if (!selIds.includes(c.id)) return c
          const m = ranked.find((r: any) => r.name && c.name.toLowerCase().includes(r.name.toLowerCase().split(' ')[0]))
          if (m) return { ...c, stage: 'matched' as Stage, matchScore: Number(m.overall_score) || 0, skillsMatch: Number(m.skills_match) || 0, experienceMatch: Number(m.experience_match) || 0, culturalFit: Number(m.cultural_fit) || 0, strengths: safeArr(m.strengths), gaps: safeArr(m.gaps), reasoning: m.reasoning || '', lastActivity: new Date().toISOString().split('T')[0] }
          return { ...c, stage: 'matched' as Stage, lastActivity: new Date().toISOString().split('T')[0] }
        }))
        setSelIds([])
        setSt('matching', { type: 'success', msg: `Ranked ${ranked.length} candidates. ${data.matching_summary || ''}` })
      } else { setSt('matching', { type: 'error', msg: 'Failed to parse matching results.' }) }
    } catch (e: any) { setSt('matching', { type: 'error', msg: e.message || 'Matching failed.' }) }
    setLd('matching', false)
  }, [selRole, selIds, candidates])

  const handleScreen = useCallback(async () => {
    setLd('screening', true); setSt('screening', null)
    try {
      const msg = `Generate screening assessment for ${screenForm.candidateName} applying for ${screenForm.roleTitle}. Requirements: ${screenForm.requirements}\n\nGenerate 5-8 tailored screening questions covering technical skills, problem-solving, soft skills, and cultural fit.`
      const res = await callAIAgent(msg, AGENT_IDS.EVALUATION)
      const data = parseAgentResponse(res)
      if (data) {
        const cand = candidates.find(c => c.name.toLowerCase().includes(screenForm.candidateName.toLowerCase().split(' ')[0]))
        if (cand) setCandidates(p => p.map(c => c.id === cand.id ? { ...c, stage: 'screening' as Stage, screeningResults: data, lastActivity: new Date().toISOString().split('T')[0] } : c))
        setSt('screening', { type: 'success', msg: `Generated ${safeArr(data.questions).length} screening questions.` })
        setShowScreen(false)
      } else { setSt('screening', { type: 'error', msg: 'Failed to generate screening.' }) }
    } catch (e: any) { setSt('screening', { type: 'error', msg: e.message || 'Screening failed.' }) }
    setLd('screening', false)
  }, [screenForm, candidates])

  const handleSchedule = useCallback(async () => {
    setLd('scheduling', true); setSt('scheduling', null)
    try {
      const msg = `Schedule interview for ${schedForm.candidateName} (${schedForm.candidateEmail}) with interviewer ${schedForm.interviewerEmail}. Preferred dates: ${schedForm.dateRange}. Duration: ${schedForm.duration}. Find slots and create calendar events.`
      const res = await callAIAgent(msg, AGENT_IDS.SCHEDULER)
      const data = parseAgentResponse(res)
      if (data) {
        const sched = safeArr(data.scheduled_interviews)
        const newInt: Interview[] = sched.map((si: any) => ({
          id: genId(), candidateId: candidates.find(c => c.name.toLowerCase().includes(schedForm.candidateName.toLowerCase().split(' ')[0]))?.id || '',
          candidateName: si.candidate_name || schedForm.candidateName, candidateEmail: schedForm.candidateEmail,
          interviewer: si.interviewer || schedForm.interviewerEmail, date: si.date || schedForm.dateRange,
          time: si.time || '10:00 AM', duration: si.duration || schedForm.duration,
          meetingLink: si.meeting_link || '', status: 'scheduled' as const, roleId: selRoleId || '',
        }))
        setInterviews(p => [...p, ...newInt])
        const cand = candidates.find(c => c.name.toLowerCase().includes(schedForm.candidateName.toLowerCase().split(' ')[0]))
        if (cand) setCandidates(p => p.map(c => c.id === cand.id ? { ...c, stage: 'interview' as Stage, lastActivity: new Date().toISOString().split('T')[0] } : c))
        setSt('scheduling', { type: 'success', msg: data.scheduling_summary || `Scheduled ${sched.length} interview(s).` })
        setShowSchedule(false)
      } else { setSt('scheduling', { type: 'error', msg: 'Failed to schedule.' }) }
    } catch (e: any) { setSt('scheduling', { type: 'error', msg: e.message || 'Scheduling failed.' }) }
    setLd('scheduling', false)
  }, [schedForm, candidates, selRoleId])

  const handleAnalysis = useCallback(async () => {
    setLd('analysis', true); setSt('analysis', null)
    try {
      const msg = `Analyze interview for ${analysisForm.candidateName}. Notes:\n\n${analysisForm.notes}\n\nProvide competency evaluation, bias detection, and hiring recommendation.`
      const res = await callAIAgent(msg, AGENT_IDS.ANALYSIS)
      const data = parseAgentResponse(res)
      if (data) {
        const cand = candidates.find(c => c.name.toLowerCase().includes(analysisForm.candidateName.toLowerCase().split(' ')[0]))
        if (cand) setCandidates(p => p.map(c => c.id === cand.id ? { ...c, stage: 'evaluation' as Stage, analysisReport: data, lastActivity: new Date().toISOString().split('T')[0] } : c))
        const intv = interviews.find(i => i.candidateName.toLowerCase().includes(analysisForm.candidateName.toLowerCase().split(' ')[0]))
        if (intv) setInterviews(p => p.map(i => i.id === intv.id ? { ...i, status: 'completed' as const, analysis: data } : i))
        setSt('analysis', { type: 'success', msg: `Analysis complete. Recommendation: ${data.recommendation || 'N/A'}` })
        setShowAnalysis(false)
      } else { setSt('analysis', { type: 'error', msg: 'Analysis failed.' }) }
    } catch (e: any) { setSt('analysis', { type: 'error', msg: e.message || 'Analysis failed.' }) }
    setLd('analysis', false)
  }, [analysisForm, candidates, interviews])

  const handleOffer = useCallback(async () => {
    setLd('offer', true); setSt('offer', null)
    try {
      const msg = `Prepare offer for ${offerForm.candidateName} for ${offerForm.roleTitle} in ${offerForm.location}. Budget: ${offerForm.budget}. ${offerForm.expectations ? `Expectations: ${offerForm.expectations}` : ''} Research market rates and recommend package.`
      const res = await callAIAgent(msg, AGENT_IDS.NEGOTIATION)
      const data = parseAgentResponse(res)
      if (data) {
        const cand = candidates.find(c => c.name.toLowerCase().includes(offerForm.candidateName.toLowerCase().split(' ')[0]))
        if (cand) setCandidates(p => p.map(c => c.id === cand.id ? { ...c, stage: 'offer' as Stage, offerData: data, lastActivity: new Date().toISOString().split('T')[0] } : c))
        setSt('offer', { type: 'success', msg: data.summary || 'Offer prepared.' })
        setShowOffer(false)
      } else { setSt('offer', { type: 'error', msg: 'Offer preparation failed.' }) }
    } catch (e: any) { setSt('offer', { type: 'error', msg: e.message || 'Offer failed.' }) }
    setLd('offer', false)
  }, [offerForm, candidates])

  const handleComm = useCallback(async () => {
    setLd('comm', true); setSt('comm', null)
    try {
      const msg = `Send ${commForm.type.replace(/_/g, ' ')} email to ${commForm.candidateName} at ${commForm.candidateEmail} for ${commForm.roleTitle}. ${commForm.notes ? `Notes: ${commForm.notes}` : ''}`
      const res = await callAIAgent(msg, AGENT_IDS.COMMUNICATION)
      const data = parseAgentResponse(res)
      if (data) {
        const cand = candidates.find(c => c.name.toLowerCase().includes(commForm.candidateName.toLowerCase().split(' ')[0]))
        if (cand) setCandidates(p => p.map(c => c.id === cand.id ? { ...c, communications: [...safeArr(c.communications), { type: data.email_type || commForm.type, date: new Date().toISOString().split('T')[0], subject: data.subject || commForm.type }], lastActivity: new Date().toISOString().split('T')[0] } : c))
        setSt('comm', { type: 'success', msg: `Email sent to ${data.recipient || commForm.candidateEmail}.` })
        setShowComm(false)
      } else { setSt('comm', { type: 'error', msg: 'Communication failed.' }) }
    } catch (e: any) { setSt('comm', { type: 'error', msg: e.message || 'Communication failed.' }) }
    setLd('comm', false)
  }, [commForm, candidates])

  const createRole = () => {
    if (!newRole.title) return
    const r: Role = { id: genId(), title: newRole.title!, department: newRole.department || '', description: newRole.description || '', requirements: newRole.requirements || '', skills: newRole.skills?.length ? newRole.skills : [], experience: newRole.experience || '', location: newRole.location || '', salaryRange: newRole.salaryRange || '', status: 'active', createdAt: new Date().toISOString().split('T')[0] }
    setRoles(p => [...p, r]); setShowCreateRole(false); setNewRole({}); setSelRoleId(r.id); setNav('roles')
  }

  const navItems: { key: NavItem; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: HiOutlineChartBar },
    { key: 'roles', label: 'Open Roles', icon: HiOutlineBriefcase },
    { key: 'candidates', label: 'Candidates', icon: HiOutlineUsers },
    { key: 'interviews', label: 'Interviews', icon: HiOutlineCalendar },
    { key: 'offers', label: 'Offers', icon: HiOutlineCurrencyDollar },
    { key: 'communications', label: 'Communications', icon: HiOutlineMail },
    { key: 'settings', label: 'Settings', icon: FiSettings },
  ]

  // ═══ DASHBOARD ═══
  const renderDashboard = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-semibold tracking-[-0.01em]">Dashboard</h1><p className="text-sm text-muted-foreground mt-1">Recruitment pipeline overview</p></div>
        <Button onClick={() => setShowCreateRole(true)} className="gap-2"><HiOutlinePlus className="w-4 h-4" />Create New Role</Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Open Roles" value={stats.openRoles} trend="+1 this week" up icon={HiOutlineBriefcase} />
        <StatCard title="Active Candidates" value={stats.activeCands} trend="+5 this week" up icon={HiOutlineUsers} />
        <StatCard title="Interviews" value={stats.intThisWeek} trend="2 scheduled" up icon={HiOutlineCalendar} />
        <StatCard title="Offers Pending" value={stats.offersPending} trend="1 pending" up={false} icon={HiOutlineCurrencyDollar} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-semibold">Active Roles</h2>
          {roles.filter(r => r.status === 'active').map(role => {
            const rc = candidates.filter(c => c.roleId === role.id && c.stage !== 'rejected')
            const stages = (['sourced', 'matched', 'screening', 'interview', 'evaluation', 'offer', 'hired'] as Stage[]).map(s => ({ s, n: rc.filter(c => c.stage === s).length })).filter(x => x.n > 0)
            return (
              <GlassCard key={role.id} className="p-4 hover:shadow-lg transition-all cursor-pointer" onClick={() => { setSelRoleId(role.id); setNav('roles') }}>
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold">{role.title}</h3>
                    <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                      <span>{role.department}</span>
                      <span className="w-1 h-1 rounded-full bg-muted-foreground" />
                      <span className="flex items-center gap-1"><HiOutlineLocationMarker className="w-3.5 h-3.5" />{role.location}</span>
                      <span className="w-1 h-1 rounded-full bg-muted-foreground" />
                      <span>{rc.length} candidates</span>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">active</Badge>
                </div>
                {stages.length > 0 && <div className="flex flex-wrap gap-1.5 mt-3">{stages.map(({ s, n }) => <Badge key={s} variant="secondary" className={cn("text-xs", stageBg[s])}>{n} {stageLabels[s]}</Badge>)}</div>}
              </GlassCard>
            )
          })}
        </div>
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Upcoming Interviews</h2>
          {interviews.filter(i => i.status === 'scheduled').length === 0 ? (
            <GlassCard className="p-4"><p className="text-sm text-muted-foreground">No upcoming interviews</p></GlassCard>
          ) : interviews.filter(i => i.status === 'scheduled').map(i => (
            <GlassCard key={i.id} className="p-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-primary/10"><HiOutlineCalendar className="w-4 h-4 text-primary" /></div>
                <div>
                  <p className="font-medium text-sm">{i.candidateName}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{fmtDate(i.date)} at {i.time}</p>
                  <p className="text-xs text-muted-foreground">{i.duration}</p>
                </div>
              </div>
            </GlassCard>
          ))}
          <h2 className="text-lg font-semibold mt-6">Recent Activity</h2>
          {[
            { text: 'Sarah Chen moved to Matched', time: '2 hours ago', icon: HiOutlineUsers },
            { text: 'David Kim interview completed', time: '1 day ago', icon: HiOutlineCalendar },
            { text: 'Robert Chang offer prepared', time: '1 day ago', icon: HiOutlineCurrencyDollar },
          ].map((a, i) => (
            <GlassCard key={i} className="p-3">
              <div className="flex items-center gap-3"><a.icon className="w-4 h-4 text-muted-foreground flex-shrink-0" /><div><p className="text-sm">{a.text}</p><p className="text-xs text-muted-foreground">{a.time}</p></div></div>
            </GlassCard>
          ))}
        </div>
      </div>
    </div>
  )

  // ═══ ROLES ═══
  const renderRoles = () => {
    if (selRole) return renderRoleDetail()
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-semibold tracking-[-0.01em]">Open Roles</h1><p className="text-sm text-muted-foreground mt-1">{roles.length} roles</p></div>
          <Button onClick={() => setShowCreateRole(true)} className="gap-2"><HiOutlinePlus className="w-4 h-4" />Create Role</Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map(role => {
            const rc = candidates.filter(c => c.roleId === role.id)
            return (
              <GlassCard key={role.id} className="p-5 hover:shadow-lg transition-all cursor-pointer" onClick={() => setSelRoleId(role.id)}>
                <div className="flex items-start justify-between mb-3">
                  <Badge variant="outline" className={cn(role.status === 'active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-gray-50 text-gray-600 border-gray-200')}>{role.status}</Badge>
                  <span className="text-xs text-muted-foreground">{fmtDate(role.createdAt)}</span>
                </div>
                <h3 className="font-semibold text-lg">{role.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">{role.department}</p>
                <div className="flex items-center gap-2 mt-3 text-sm text-muted-foreground"><HiOutlineLocationMarker className="w-4 h-4" />{role.location}</div>
                <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground"><HiOutlineCurrencyDollar className="w-4 h-4" />{role.salaryRange}</div>
                <Separator className="my-3" />
                <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">{rc.length} candidates</span><HiOutlineChevronRight className="w-4 h-4 text-muted-foreground" /></div>
              </GlassCard>
            )
          })}
        </div>
      </div>
    )
  }

  // ═══ ROLE DETAIL ═══
  const renderRoleDetail = () => {
    if (!selRole) return null
    const rc = roleCands
    const sourced = rc.filter(c => c.stage === 'sourced')
    const matched = rc.filter(c => !['sourced', 'rejected'].includes(c.stage))
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <button onClick={() => setSelRoleId(null)} className="hover:text-foreground transition-colors">Open Roles</button>
          <HiOutlineChevronRight className="w-3.5 h-3.5" /><span className="text-foreground font-medium">{selRole.title}</span>
        </div>
        <GlassCard className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-semibold">{selRole.title}</h1>
              <div className="flex items-center gap-3 mt-2 text-sm text-muted-foreground">
                <span>{selRole.department}</span><span className="w-1 h-1 rounded-full bg-muted-foreground" />
                <span className="flex items-center gap-1"><HiOutlineLocationMarker className="w-3.5 h-3.5" />{selRole.location}</span>
                <span className="w-1 h-1 rounded-full bg-muted-foreground" /><span>{selRole.salaryRange}</span>
              </div>
            </div>
            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">{selRole.status}</Badge>
          </div>
        </GlassCard>
        <Tabs defaultValue="jd" className="w-full">
          <TabsList className="bg-secondary/50">
            <TabsTrigger value="jd">Job Description</TabsTrigger>
            <TabsTrigger value="sourced">Sourced ({sourced.length})</TabsTrigger>
            <TabsTrigger value="shortlist">Shortlist ({matched.length})</TabsTrigger>
            <TabsTrigger value="pipeline">Pipeline ({rc.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="jd" className="mt-4">
            <GlassCard className="p-6 space-y-4">
              <div><Label className="text-sm font-medium">Description</Label><p className="text-sm text-muted-foreground mt-1 leading-relaxed">{selRole.description}</p></div>
              <div><Label className="text-sm font-medium">Requirements</Label><p className="text-sm text-muted-foreground mt-1 leading-relaxed">{selRole.requirements}</p></div>
              <div><Label className="text-sm font-medium">Required Skills</Label><div className="flex flex-wrap gap-2 mt-2">{selRole.skills.map(s => <Badge key={s} variant="secondary">{s}</Badge>)}</div></div>
              <div className="grid grid-cols-3 gap-4">
                <div><Label className="text-sm font-medium">Experience</Label><p className="text-sm text-muted-foreground mt-1">{selRole.experience}</p></div>
                <div><Label className="text-sm font-medium">Location</Label><p className="text-sm text-muted-foreground mt-1">{selRole.location}</p></div>
                <div><Label className="text-sm font-medium">Salary</Label><p className="text-sm text-muted-foreground mt-1">{selRole.salaryRange}</p></div>
              </div>
            </GlassCard>
          </TabsContent>
          <TabsContent value="sourced" className="mt-4 space-y-4">
            <div className="flex items-center gap-3">
              <Button onClick={handleSource} disabled={loading['sourcing']} className="gap-2">
                {loading['sourcing'] ? <div className="w-4 h-4 border-2 border-white/30 rounded-full animate-spin border-t-white" /> : <HiOutlineSearch className="w-4 h-4" />}Source Candidates
              </Button>
              {selIds.length > 0 && <Button onClick={handleMatch} disabled={loading['matching']} variant="outline" className="gap-2">
                {loading['matching'] ? <div className="w-4 h-4 border-2 border-primary/30 rounded-full animate-spin border-t-primary" /> : <FiTarget className="w-4 h-4" />}Match & Rank ({selIds.length})
              </Button>}
            </div>
            {loading['sourcing'] && <Loader msg="Sourcing candidates from job boards..." />}
            {status['sourcing'] && <StatusMsg type={status['sourcing']!.type} msg={status['sourcing']!.msg} />}
            {loading['matching'] && <Loader msg="Matching and ranking candidates..." />}
            {status['matching'] && <StatusMsg type={status['matching']!.type} msg={status['matching']!.msg} />}
            {sourced.length === 0 && !loading['sourcing'] ? (
              <Empty icon={HiOutlineSearch} title="No candidates sourced yet" desc="Click Source Candidates to search job boards and find matching talent." />
            ) : (
              <GlassCard className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-secondary/30">
                      <tr>
                        <th className="px-4 py-3 text-left"><Checkbox checked={selIds.length === sourced.length && sourced.length > 0} onCheckedChange={v => setSelIds(v ? sourced.map(c => c.id) : [])} /></th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Candidate</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Current Role</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Location</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Skills</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Exp</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Relevance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {sourced.map(c => (
                        <tr key={c.id} className="hover:bg-secondary/20 transition-colors">
                          <td className="px-4 py-3"><Checkbox checked={selIds.includes(c.id)} onCheckedChange={v => setSelIds(p => v ? [...p, c.id] : p.filter(x => x !== c.id))} /></td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary">{c.name.split(' ').map(n => n[0]).join('')}</div>
                              <div><p className="text-sm font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{c.email}</p></div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm">{c.currentRole} at {c.company}</td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">{c.location}</td>
                          <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{safeArr(c.skills).slice(0, 3).map(s => <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>)}{c.skills.length > 3 && <Badge variant="secondary" className="text-xs">+{c.skills.length - 3}</Badge>}</div></td>
                          <td className="px-4 py-3 text-sm">{c.experienceYears}y</td>
                          <td className="px-4 py-3"><ScoreBadge score={c.relevanceScore} size="sm" /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </GlassCard>
            )}
          </TabsContent>
          <TabsContent value="shortlist" className="mt-4 space-y-4">
            {matched.length === 0 ? <Empty icon={FiTarget} title="No matched candidates" desc="Source candidates first, then select and click Match & Rank." /> : (
              <div className="space-y-3">
                {matched.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0)).map(c => (
                  <GlassCard key={c.id} className="p-5 hover:shadow-lg transition-all cursor-pointer" onClick={() => { setSelCandId(c.id); setCandDetail(true) }}>
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-4">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">{c.name.split(' ').map(n => n[0]).join('')}</div>
                        <div>
                          <div className="flex items-center gap-2"><h3 className="font-semibold">{c.name}</h3><Badge className={stageBg[c.stage]}>{stageLabels[c.stage]}</Badge></div>
                          <p className="text-sm text-muted-foreground mt-0.5">{c.currentRole} at {c.company}</p>
                          <div className="flex flex-wrap gap-1.5 mt-2">{safeArr(c.skills).slice(0, 4).map(s => <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>)}</div>
                          {safeArr(c.strengths).length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{safeArr(c.strengths).map((s: string, i: number) => <Badge key={i} className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">{s}</Badge>)}</div>}
                          {safeArr(c.gaps).length > 0 && <div className="flex flex-wrap gap-1.5 mt-1">{safeArr(c.gaps).map((g: string, i: number) => <Badge key={i} className="text-xs bg-amber-50 text-amber-700 border-amber-200">{g}</Badge>)}</div>}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        {c.matchScore != null && <ScoreBadge score={c.matchScore} size="lg" />}
                        <div className="text-xs text-muted-foreground space-y-0.5 text-right">
                          {c.skillsMatch != null && <p>Skills: {c.skillsMatch}%</p>}
                          {c.experienceMatch != null && <p>Exp: {c.experienceMatch}%</p>}
                          {c.culturalFit != null && <p>Culture: {c.culturalFit}%</p>}
                        </div>
                      </div>
                    </div>
                  </GlassCard>
                ))}
              </div>
            )}
          </TabsContent>
          <TabsContent value="pipeline" className="mt-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {(['sourced', 'matched', 'screening', 'interview', 'evaluation', 'offer', 'hired'] as Stage[]).map(s => (
                <GlassCard key={s} className="p-4 text-center">
                  <Badge className={cn("mb-2", stageBg[s])}>{stageLabels[s]}</Badge>
                  <p className="text-2xl font-semibold">{rc.filter(c => c.stage === s).length}</p>
                </GlassCard>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    )
  }

  // ═══ KANBAN ═══
  const renderCandidates = () => {
    const kanban: Stage[] = ['sourced', 'matched', 'screening', 'interview', 'evaluation', 'offer', 'hired']
    const filt = search ? candidates.filter(c => c.name.toLowerCase().includes(search.toLowerCase()) || c.currentRole.toLowerCase().includes(search.toLowerCase())) : candidates
    return (
      <div className="space-y-6">
        <div><h1 className="text-2xl font-semibold tracking-[-0.01em]">Candidate Pipeline</h1><p className="text-sm text-muted-foreground mt-1">{candidates.filter(c => c.stage !== 'rejected').length} active candidates</p></div>
        <ScrollArea className="w-full">
          <div className="flex gap-4 pb-4 min-w-max">
            {kanban.map(stage => {
              const sc = filt.filter(c => c.stage === stage)
              return (
                <div key={stage} className="w-72 flex-shrink-0">
                  <div className="flex items-center justify-between mb-3 px-1">
                    <div className="flex items-center gap-2"><Badge className={stageBg[stage]}>{stageLabels[stage]}</Badge><span className="text-xs text-muted-foreground font-medium">{sc.length}</span></div>
                  </div>
                  <div className="space-y-2 min-h-[200px]">
                    {sc.map(c => (
                      <GlassCard key={c.id} className="p-3.5 hover:shadow-lg transition-all cursor-pointer" onClick={() => { setSelCandId(c.id); setCandDetail(true) }}>
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary">{c.name.split(' ').map(n => n[0]).join('')}</div>
                            <div><p className="text-sm font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{c.currentRole}</p></div>
                          </div>
                          {(c.matchScore || c.relevanceScore) ? <ScoreBadge score={c.matchScore || c.relevanceScore} size="sm" /> : null}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">{roles.find(r => r.id === c.roleId)?.title || ''}</p>
                        <p className="text-xs text-muted-foreground mt-1">{fmtDate(c.lastActivity)}</p>
                      </GlassCard>
                    ))}
                    {sc.length === 0 && <div className="flex items-center justify-center h-24 text-xs text-muted-foreground border-2 border-dashed border-border rounded-xl">No candidates</div>}
                  </div>
                </div>
              )
            })}
          </div>
        </ScrollArea>
      </div>
    )
  }

  // ═══ CANDIDATE DETAIL ═══
  const renderCandDetail = () => {
    if (!selCand) return null
    const role = roles.find(r => r.id === selCand.roleId)
    return (
      <Dialog open={candDetail} onOpenChange={setCandDetail}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-xl font-semibold text-primary">{selCand.name.split(' ').map(n => n[0]).join('')}</div>
              <div>
                <DialogTitle className="text-xl">{selCand.name}</DialogTitle>
                <DialogDescription>{selCand.currentRole} at {selCand.company}</DialogDescription>
                <div className="flex items-center gap-2 mt-2">
                  <Badge className={stageBg[selCand.stage]}>{stageLabels[selCand.stage]}</Badge>
                  {selCand.matchScore != null && <ScoreBadge score={selCand.matchScore} />}
                  {role && <Badge variant="outline">{role.title}</Badge>}
                </div>
              </div>
            </div>
          </DialogHeader>
          <div className="grid grid-cols-5 gap-6 mt-4">
            <div className="col-span-3 space-y-4">
              <GlassCard className="p-4">
                <h3 className="font-semibold text-sm mb-3">Profile</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><span className="text-muted-foreground">Email:</span> {selCand.email}</div>
                  <div><span className="text-muted-foreground">Location:</span> {selCand.location}</div>
                  <div><span className="text-muted-foreground">Experience:</span> {selCand.experienceYears}y</div>
                  <div><span className="text-muted-foreground">Last Active:</span> {fmtDate(selCand.lastActivity)}</div>
                </div>
                <div className="mt-3"><span className="text-sm text-muted-foreground">Skills:</span><div className="flex flex-wrap gap-1.5 mt-1">{safeArr(selCand.skills).map(s => <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>)}</div></div>
                {selCand.summary && <p className="text-sm text-muted-foreground mt-3">{selCand.summary}</p>}
              </GlassCard>
              {selCand.matchScore != null && (
                <GlassCard className="p-4">
                  <h3 className="font-semibold text-sm mb-3">Match Analysis</h3>
                  <div className="space-y-3">
                    {[['Skills', selCand.skillsMatch], ['Experience', selCand.experienceMatch], ['Culture', selCand.culturalFit]].map(([label, val]) => val != null && (
                      <div key={String(label)} className="flex items-center justify-between"><span className="text-sm">{String(label)}</span><div className="flex items-center gap-2 w-48"><Progress value={Number(val)} className="h-2" /><span className="text-sm font-medium w-10 text-right">{String(val)}%</span></div></div>
                    ))}
                  </div>
                  {selCand.reasoning && <p className="text-sm text-muted-foreground mt-3 italic">{selCand.reasoning}</p>}
                </GlassCard>
              )}
              {selCand.screeningResults && (
                <GlassCard className="p-4">
                  <h3 className="font-semibold text-sm mb-3">Screening Results</h3>
                  <div className="space-y-2">
                    {safeArr(selCand.screeningResults.questions).map((q: any, i: number) => (
                      <div key={i} className="p-3 bg-secondary/30 rounded-lg">
                        <div className="flex items-start gap-2">
                          <span className="text-xs font-medium text-primary bg-primary/10 rounded-full w-5 h-5 flex items-center justify-center flex-shrink-0">{q.id || i + 1}</span>
                          <div><p className="text-sm font-medium">{q.question}</p><div className="flex gap-2 mt-1"><Badge variant="secondary" className="text-xs">{q.category}</Badge><Badge variant="outline" className="text-xs">{q.difficulty}</Badge></div></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </GlassCard>
              )}
              {selCand.analysisReport && (
                <GlassCard className="p-4">
                  <h3 className="font-semibold text-sm mb-3">Interview Analysis</h3>
                  {selCand.analysisReport.competency_scores && (
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      {Object.entries(selCand.analysisReport.competency_scores).map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between p-2 bg-secondary/30 rounded-lg">
                          <span className="text-xs capitalize">{k.replace(/_/g, ' ')}</span>
                          <span className="text-sm font-semibold">{String(v)}/10</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-2"><span className="text-sm">Recommendation:</span><Badge className={selCand.analysisReport.recommendation?.includes('hire') ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}>{selCand.analysisReport.recommendation?.replace(/_/g, ' ')}</Badge></div>
                  {selCand.analysisReport.recommendation_reasoning && <p className="text-sm text-muted-foreground mt-2">{selCand.analysisReport.recommendation_reasoning}</p>}
                  {safeArr(selCand.analysisReport.key_strengths).length > 0 && <div className="mt-2"><span className="text-xs font-medium text-emerald-600">Strengths:</span><div className="flex flex-wrap gap-1.5 mt-1">{safeArr(selCand.analysisReport.key_strengths).map((s: string, i: number) => <Badge key={i} className="text-xs bg-emerald-50 text-emerald-700">{s}</Badge>)}</div></div>}
                  {safeArr(selCand.analysisReport.areas_of_concern).length > 0 && <div className="mt-2"><span className="text-xs font-medium text-amber-600">Concerns:</span><div className="flex flex-wrap gap-1.5 mt-1">{safeArr(selCand.analysisReport.areas_of_concern).map((s: string, i: number) => <Badge key={i} className="text-xs bg-amber-50 text-amber-700">{s}</Badge>)}</div></div>}
                  {safeArr(selCand.analysisReport.bias_flags).length > 0 && <div className="mt-2"><span className="text-xs font-medium text-red-600">Bias Flags:</span><div className="flex flex-wrap gap-1.5 mt-1">{safeArr(selCand.analysisReport.bias_flags).map((f: string, i: number) => <Badge key={i} className="text-xs bg-red-50 text-red-700">{f}</Badge>)}</div></div>}
                </GlassCard>
              )}
              {selCand.offerData && (
                <GlassCard className="p-4">
                  <h3 className="font-semibold text-sm mb-3">Compensation Offer</h3>
                  {selCand.offerData.recommended_offer && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 bg-secondary/30 rounded-lg"><p className="text-xs text-muted-foreground">Base Salary</p><p className="text-sm font-semibold">{selCand.offerData.recommended_offer.base_salary}</p></div>
                      <div className="p-3 bg-secondary/30 rounded-lg"><p className="text-xs text-muted-foreground">Signing Bonus</p><p className="text-sm font-semibold">{selCand.offerData.recommended_offer.signing_bonus}</p></div>
                      <div className="p-3 bg-secondary/30 rounded-lg"><p className="text-xs text-muted-foreground">Equity</p><p className="text-sm font-semibold">{selCand.offerData.recommended_offer.equity || 'N/A'}</p></div>
                      <div className="p-3 bg-primary/5 rounded-lg border border-primary/20"><p className="text-xs text-muted-foreground">Total Comp</p><p className="text-sm font-semibold text-primary">{selCand.offerData.recommended_offer.total_compensation}</p></div>
                    </div>
                  )}
                  {selCand.offerData.market_data && (
                    <div className="mt-3 text-xs text-muted-foreground">
                      <p className="font-medium mb-1">Market Data ({selCand.offerData.market_data.location})</p>
                      <div className="flex gap-3"><span>P25: {selCand.offerData.market_data.percentile_25}</span><span>P50: {selCand.offerData.market_data.percentile_50}</span><span>P75: {selCand.offerData.market_data.percentile_75}</span></div>
                    </div>
                  )}
                  {selCand.offerData.negotiation_strategy && (
                    <div className="mt-3"><p className="text-xs font-medium text-muted-foreground mb-1">Strategy</p><p className="text-sm text-muted-foreground">{selCand.offerData.negotiation_strategy.approach}</p>
                      {safeArr(selCand.offerData.negotiation_strategy.talking_points).length > 0 && <ul className="list-disc list-inside mt-1 text-sm text-muted-foreground space-y-0.5">{safeArr(selCand.offerData.negotiation_strategy.talking_points).slice(0, 3).map((tp: string, i: number) => <li key={i}>{tp}</li>)}</ul>}
                    </div>
                  )}
                </GlassCard>
              )}
            </div>
            <div className="col-span-2 space-y-3">
              <GlassCard className="p-4">
                <h3 className="font-semibold text-sm mb-3">Actions</h3>
                <div className="space-y-2">
                  <Button variant="outline" className="w-full justify-start gap-2 text-sm" onClick={() => { setScreenForm({ candidateName: selCand.name, roleTitle: role?.title || '', requirements: role?.requirements || '' }); setShowScreen(true) }}><FiClipboard className="w-4 h-4" />Send Screening</Button>
                  <Button variant="outline" className="w-full justify-start gap-2 text-sm" onClick={() => { setSchedForm({ candidateName: selCand.name, candidateEmail: selCand.email, interviewerEmail: '', dateRange: '', duration: '60 min' }); setShowSchedule(true) }}><HiOutlineCalendar className="w-4 h-4" />Schedule Interview</Button>
                  <Button variant="outline" className="w-full justify-start gap-2 text-sm" onClick={() => { setAnalysisForm({ candidateName: selCand.name, notes: selCand.interviewNotes || '' }); setShowAnalysis(true) }}><FiBarChart2 className="w-4 h-4" />Analyze Interview</Button>
                  <Button variant="outline" className="w-full justify-start gap-2 text-sm" onClick={() => { setOfferForm({ candidateName: selCand.name, roleTitle: role?.title || '', location: role?.location || '', budget: role?.salaryRange || '', expectations: '' }); setShowOffer(true) }}><HiOutlineCurrencyDollar className="w-4 h-4" />Prepare Offer</Button>
                  <Separator className="my-2" />
                  <Button variant="outline" className="w-full justify-start gap-2 text-sm" onClick={() => { setCommForm({ candidateName: selCand.name, candidateEmail: selCand.email, type: 'status_update', roleTitle: role?.title || '', notes: '' }); setShowComm(true) }}><FiSend className="w-4 h-4" />Send Update</Button>
                </div>
              </GlassCard>
              <GlassCard className="p-4">
                <h3 className="font-semibold text-sm mb-3">Timeline</h3>
                <div className="space-y-3">
                  {safeArr(selCand.communications).map((comm: any, i: number) => (
                    <div key={i} className="flex items-start gap-2 text-sm"><div className="w-2 h-2 rounded-full bg-primary mt-1.5 flex-shrink-0" /><div><p className="font-medium">{(comm.type || '').replace(/_/g, ' ')}</p><p className="text-xs text-muted-foreground">{fmtDate(comm.date)}</p></div></div>
                  ))}
                  <div className="flex items-start gap-2 text-sm"><div className="w-2 h-2 rounded-full bg-muted-foreground mt-1.5 flex-shrink-0" /><div><p className="font-medium">Entered pipeline</p><p className="text-xs text-muted-foreground">{fmtDate(selCand.lastActivity)}</p></div></div>
                </div>
              </GlassCard>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  // ═══ INTERVIEWS ═══
  const renderInterviews = () => {
    const scheduled = interviews.filter(i => i.status === 'scheduled')
    const completed = interviews.filter(i => i.status === 'completed')
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-semibold tracking-[-0.01em]">Interview Management</h1><p className="text-sm text-muted-foreground mt-1">{scheduled.length} scheduled, {completed.length} completed</p></div>
          <Button onClick={() => { setSchedForm({ candidateName: '', candidateEmail: '', interviewerEmail: '', dateRange: '', duration: '60 min' }); setShowSchedule(true) }} className="gap-2"><HiOutlinePlus className="w-4 h-4" />Schedule Interview</Button>
        </div>
        {status['scheduling'] && <StatusMsg type={status['scheduling']!.type} msg={status['scheduling']!.msg} />}
        {status['analysis'] && <StatusMsg type={status['analysis']!.type} msg={status['analysis']!.msg} />}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h2 className="text-lg font-semibold flex items-center gap-2"><HiOutlineCalendar className="w-5 h-5 text-primary" />Upcoming</h2>
            {scheduled.length === 0 ? <Empty icon={HiOutlineCalendar} title="No upcoming interviews" desc="Schedule interviews with candidates." /> :
              scheduled.map(i => (
                <GlassCard key={i.id} className="p-4 hover:shadow-lg transition-all">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-primary/10"><HiOutlineCalendar className="w-5 h-5 text-primary" /></div>
                      <div>
                        <p className="font-semibold">{i.candidateName}</p>
                        <p className="text-sm text-muted-foreground mt-0.5">{fmtDate(i.date)} at {i.time}</p>
                        <p className="text-sm text-muted-foreground">{i.duration} with {i.interviewer}</p>
                        {i.meetingLink && <a href={i.meetingLink} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1 mt-1"><HiOutlineExternalLink className="w-3 h-3" />Meeting Link</a>}
                      </div>
                    </div>
                    <Badge className="bg-blue-100 text-blue-700">Scheduled</Badge>
                  </div>
                </GlassCard>
              ))
            }
          </div>
          <div className="space-y-4">
            <h2 className="text-lg font-semibold flex items-center gap-2"><HiOutlineCheck className="w-5 h-5 text-emerald-600" />Completed</h2>
            {completed.length === 0 ? <Empty icon={HiOutlineCheck} title="No completed interviews" desc="Completed interviews appear here." /> :
              completed.map(i => (
                <GlassCard key={i.id} className="p-4 hover:shadow-lg transition-all">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-emerald-100"><HiOutlineCheck className="w-5 h-5 text-emerald-600" /></div>
                      <div>
                        <p className="font-semibold">{i.candidateName}</p>
                        <p className="text-sm text-muted-foreground mt-0.5">{fmtDate(i.date)} at {i.time}</p>
                        {i.analysis && <div className="mt-2 p-2 bg-secondary/30 rounded-lg"><p className="text-xs font-medium">Recommendation: <Badge className={i.analysis.recommendation?.includes('hire') ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}>{i.analysis.recommendation?.replace(/_/g, ' ')}</Badge></p></div>}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <Badge className="bg-emerald-100 text-emerald-700">Completed</Badge>
                      {!i.analysis && <Button size="sm" variant="outline" className="text-xs gap-1" onClick={() => { setAnalysisForm({ candidateName: i.candidateName, notes: i.notes || '' }); setShowAnalysis(true) }}><FiBarChart2 className="w-3 h-3" />Analyze</Button>}
                    </div>
                  </div>
                </GlassCard>
              ))
            }
          </div>
        </div>
      </div>
    )
  }

  // ═══ OFFERS ═══
  const renderOffers = () => {
    const oc = candidates.filter(c => c.stage === 'offer')
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-semibold tracking-[-0.01em]">Offers & Negotiation</h1><p className="text-sm text-muted-foreground mt-1">{oc.length} offers in progress</p></div>
          <Button onClick={() => { setOfferForm({ candidateName: '', roleTitle: '', location: '', budget: '', expectations: '' }); setShowOffer(true) }} className="gap-2"><HiOutlinePlus className="w-4 h-4" />Prepare Offer</Button>
        </div>
        {status['offer'] && <StatusMsg type={status['offer']!.type} msg={status['offer']!.msg} />}
        {oc.length === 0 ? <Empty icon={HiOutlineCurrencyDollar} title="No offers in progress" desc="Move candidates to the offer stage." /> : (
          <div className="space-y-4">
            {oc.map(c => {
              const role = roles.find(r => r.id === c.roleId)
              return (
                <GlassCard key={c.id} className="p-5 hover:shadow-lg transition-all">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">{c.name.split(' ').map(n => n[0]).join('')}</div>
                      <div>
                        <h3 className="font-semibold text-lg">{c.name}</h3>
                        <p className="text-sm text-muted-foreground">{role?.title || 'N/A'} - {c.location}</p>
                        {c.offerData?.recommended_offer && (
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
                            <div className="p-3 bg-secondary/30 rounded-lg"><p className="text-xs text-muted-foreground">Base</p><p className="text-sm font-semibold">{c.offerData.recommended_offer.base_salary}</p></div>
                            <div className="p-3 bg-secondary/30 rounded-lg"><p className="text-xs text-muted-foreground">Signing</p><p className="text-sm font-semibold">{c.offerData.recommended_offer.signing_bonus}</p></div>
                            <div className="p-3 bg-secondary/30 rounded-lg"><p className="text-xs text-muted-foreground">Equity</p><p className="text-sm font-semibold">{c.offerData.recommended_offer.equity || 'N/A'}</p></div>
                            <div className="p-3 bg-primary/5 rounded-lg border border-primary/20"><p className="text-xs text-muted-foreground">Total Comp</p><p className="text-sm font-semibold text-primary">{c.offerData.recommended_offer.total_compensation}</p></div>
                          </div>
                        )}
                        {c.offerData?.market_data && (
                          <div className="mt-3 text-xs text-muted-foreground"><p className="font-medium mb-1">Market ({c.offerData.market_data.location})</p><div className="flex gap-3"><span>P25: {c.offerData.market_data.percentile_25}</span><span>P50: {c.offerData.market_data.percentile_50}</span><span>P75: {c.offerData.market_data.percentile_75}</span></div></div>
                        )}
                        {c.offerData?.negotiation_strategy && (
                          <div className="mt-3"><p className="text-xs font-medium text-muted-foreground mb-1">Strategy</p><p className="text-sm text-muted-foreground">{c.offerData.negotiation_strategy.approach}</p></div>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">{c.matchScore != null && <ScoreBadge score={c.matchScore} size="lg" />}<Badge className="bg-amber-100 text-amber-700">Pending</Badge></div>
                  </div>
                </GlassCard>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // ═══ COMMUNICATIONS ═══
  const renderComms = () => {
    const all = candidates.flatMap(c => safeArr(c.communications).map(cm => ({ ...cm, candidateName: c.name, candidateEmail: c.email }))).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-semibold tracking-[-0.01em]">Communications</h1><p className="text-sm text-muted-foreground mt-1">{all.length} emails sent</p></div>
          <Button onClick={() => { setCommForm({ candidateName: '', candidateEmail: '', type: 'status_update', roleTitle: '', notes: '' }); setShowComm(true) }} className="gap-2"><FiSend className="w-4 h-4" />Send Update</Button>
        </div>
        {status['comm'] && <StatusMsg type={status['comm']!.type} msg={status['comm']!.msg} />}
        {all.length === 0 ? <Empty icon={HiOutlineMail} title="No communications sent" desc="Send status updates and more to candidates." action="Send Communication" onAction={() => { setCommForm({ candidateName: '', candidateEmail: '', type: 'status_update', roleTitle: '', notes: '' }); setShowComm(true) }} /> : (
          <div className="space-y-3">
            {all.map((cm, i) => (
              <GlassCard key={i} className="p-4 hover:shadow-lg transition-all">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-primary/10"><HiOutlineMail className="w-5 h-5 text-primary" /></div>
                  <div className="flex-1"><div className="flex items-center justify-between"><p className="font-medium">{cm.candidateName}</p><span className="text-xs text-muted-foreground">{fmtDate(cm.date)}</span></div><p className="text-sm text-muted-foreground mt-0.5">{cm.subject || (cm.type || '').replace(/_/g, ' ')}</p><Badge variant="secondary" className="text-xs mt-2">{(cm.type || '').replace(/_/g, ' ')}</Badge></div>
                </div>
              </GlassCard>
            ))}
          </div>
        )}
      </div>
    )
  }

  // ═══ SETTINGS ═══
  const renderSettings = () => (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-[-0.01em]">Settings</h1><p className="text-sm text-muted-foreground mt-1">Agent configuration</p></div>
      <GlassCard className="p-6 space-y-4">
        <h3 className="font-semibold">AI Agents</h3>
        <p className="text-sm text-muted-foreground">All 7 agents are active. OAuth is pre-configured -- no setup needed.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[{ n: 'Candidate Sourcing', m: 'Perplexity sonar-pro' }, { n: 'Candidate Matching', m: 'OpenAI gpt-4.1' }, { n: 'Candidate Evaluation', m: 'OpenAI gpt-4.1' }, { n: 'Interview Scheduler', m: 'OpenAI gpt-4.1 + Calendar + Gmail' }, { n: 'Interview Analysis', m: 'Anthropic Claude' }, { n: 'Compensation Negotiation', m: 'Perplexity sonar-pro' }, { n: 'Candidate Communication', m: 'OpenAI gpt-4.1 + Gmail' }].map(a => (
            <div key={a.n} className="flex items-center justify-between p-3 bg-secondary/30 rounded-xl">
              <div><p className="text-sm font-medium">{a.n}</p><p className="text-xs text-muted-foreground">{a.m}</p></div>
              <Badge className="bg-emerald-100 text-emerald-700">Active</Badge>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  )

  // ═══ DIALOGS ═══
  const renderDialogs = () => (
    <>
      <Dialog open={showCreateRole} onOpenChange={setShowCreateRole}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Create New Role</DialogTitle><DialogDescription>Define requirements and start sourcing.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><Label>Job Title</Label><Input value={newRole.title || ''} onChange={e => setNewRole(p => ({ ...p, title: e.target.value }))} placeholder="e.g., Senior Frontend Engineer" className="mt-1.5" /></div>
            <div><Label>Department</Label><Input value={newRole.department || ''} onChange={e => setNewRole(p => ({ ...p, department: e.target.value }))} placeholder="e.g., Engineering" className="mt-1.5" /></div>
            <div><Label>Description</Label><Textarea value={newRole.description || ''} onChange={e => setNewRole(p => ({ ...p, description: e.target.value }))} placeholder="Job description..." className="mt-1.5" rows={3} /></div>
            <div><Label>Requirements</Label><Textarea value={newRole.requirements || ''} onChange={e => setNewRole(p => ({ ...p, requirements: e.target.value }))} placeholder="Key requirements..." className="mt-1.5" rows={3} /></div>
            <div><Label>Skills (comma-separated)</Label><Input value={(newRole.skills || []).join(', ')} onChange={e => setNewRole(p => ({ ...p, skills: e.target.value.split(',').map(s => s.trim()).filter(Boolean) }))} placeholder="React, TypeScript" className="mt-1.5" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Experience</Label><Input value={newRole.experience || ''} onChange={e => setNewRole(p => ({ ...p, experience: e.target.value }))} placeholder="5+ years" className="mt-1.5" /></div>
              <div><Label>Location</Label><Input value={newRole.location || ''} onChange={e => setNewRole(p => ({ ...p, location: e.target.value }))} placeholder="Remote" className="mt-1.5" /></div>
            </div>
            <div><Label>Salary Range</Label><Input value={newRole.salaryRange || ''} onChange={e => setNewRole(p => ({ ...p, salaryRange: e.target.value }))} placeholder="$150,000 - $200,000" className="mt-1.5" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setShowCreateRole(false)}>Cancel</Button><Button onClick={createRole}>Create Role</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showSchedule} onOpenChange={setShowSchedule}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Schedule Interview</DialogTitle><DialogDescription>Automatically schedule via Google Calendar and send invites.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><Label>Candidate Name</Label><Input value={schedForm.candidateName} onChange={e => setSchedForm(p => ({ ...p, candidateName: e.target.value }))} className="mt-1.5" /></div>
            <div><Label>Candidate Email</Label><Input type="email" value={schedForm.candidateEmail} onChange={e => setSchedForm(p => ({ ...p, candidateEmail: e.target.value }))} className="mt-1.5" /></div>
            <div><Label>Interviewer Email(s)</Label><Input value={schedForm.interviewerEmail} onChange={e => setSchedForm(p => ({ ...p, interviewerEmail: e.target.value }))} placeholder="interviewer@company.com" className="mt-1.5" /></div>
            <div><Label>Preferred Dates</Label><Input value={schedForm.dateRange} onChange={e => setSchedForm(p => ({ ...p, dateRange: e.target.value }))} placeholder="March 1-5, 2026" className="mt-1.5" /></div>
            <div><Label>Duration</Label><Select value={schedForm.duration} onValueChange={v => setSchedForm(p => ({ ...p, duration: v }))}><SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="30 min">30 min</SelectItem><SelectItem value="45 min">45 min</SelectItem><SelectItem value="60 min">60 min</SelectItem><SelectItem value="90 min">90 min</SelectItem></SelectContent></Select></div>
          </div>
          {loading['scheduling'] && <Loader msg="Scheduling and sending invites..." />}
          <DialogFooter><Button variant="outline" onClick={() => setShowSchedule(false)}>Cancel</Button><Button onClick={handleSchedule} disabled={loading['scheduling']}>Schedule</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAnalysis} onOpenChange={setShowAnalysis}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Analyze Interview</DialogTitle><DialogDescription>AI-powered analysis with bias detection.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><Label>Candidate Name</Label><Input value={analysisForm.candidateName} onChange={e => setAnalysisForm(p => ({ ...p, candidateName: e.target.value }))} className="mt-1.5" /></div>
            <div><Label>Interview Notes / Transcript</Label><Textarea value={analysisForm.notes} onChange={e => setAnalysisForm(p => ({ ...p, notes: e.target.value }))} placeholder="Paste notes here..." className="mt-1.5" rows={8} /></div>
          </div>
          {loading['analysis'] && <Loader msg="Analyzing transcript..." />}
          <DialogFooter><Button variant="outline" onClick={() => setShowAnalysis(false)}>Cancel</Button><Button onClick={handleAnalysis} disabled={loading['analysis']}>Analyze</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showOffer} onOpenChange={setShowOffer}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Prepare Compensation Offer</DialogTitle><DialogDescription>AI researches market rates and recommends a package.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><Label>Candidate Name</Label><Input value={offerForm.candidateName} onChange={e => setOfferForm(p => ({ ...p, candidateName: e.target.value }))} className="mt-1.5" /></div>
            <div><Label>Role Title</Label><Input value={offerForm.roleTitle} onChange={e => setOfferForm(p => ({ ...p, roleTitle: e.target.value }))} className="mt-1.5" /></div>
            <div><Label>Location</Label><Input value={offerForm.location} onChange={e => setOfferForm(p => ({ ...p, location: e.target.value }))} className="mt-1.5" /></div>
            <div><Label>Budget Range</Label><Input value={offerForm.budget} onChange={e => setOfferForm(p => ({ ...p, budget: e.target.value }))} placeholder="$150,000 - $200,000" className="mt-1.5" /></div>
            <div><Label>Candidate Expectations (optional)</Label><Textarea value={offerForm.expectations} onChange={e => setOfferForm(p => ({ ...p, expectations: e.target.value }))} className="mt-1.5" rows={3} /></div>
          </div>
          {loading['offer'] && <Loader msg="Researching market data..." />}
          <DialogFooter><Button variant="outline" onClick={() => setShowOffer(false)}>Cancel</Button><Button onClick={handleOffer} disabled={loading['offer']}>Prepare Offer</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showComm} onOpenChange={setShowComm}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Send Communication</DialogTitle><DialogDescription>Draft and send professional emails.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><Label>Candidate Name</Label><Input value={commForm.candidateName} onChange={e => setCommForm(p => ({ ...p, candidateName: e.target.value }))} className="mt-1.5" /></div>
            <div><Label>Candidate Email</Label><Input type="email" value={commForm.candidateEmail} onChange={e => setCommForm(p => ({ ...p, candidateEmail: e.target.value }))} className="mt-1.5" /></div>
            <div><Label>Type</Label><Select value={commForm.type} onValueChange={v => setCommForm(p => ({ ...p, type: v }))}><SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="acknowledgment">Acknowledgment</SelectItem><SelectItem value="screening_invitation">Screening Invitation</SelectItem><SelectItem value="interview_confirmation">Interview Confirmation</SelectItem><SelectItem value="status_update">Status Update</SelectItem><SelectItem value="rejection">Rejection</SelectItem><SelectItem value="offer">Offer</SelectItem></SelectContent></Select></div>
            <div><Label>Role Title</Label><Input value={commForm.roleTitle} onChange={e => setCommForm(p => ({ ...p, roleTitle: e.target.value }))} className="mt-1.5" /></div>
            <div><Label>Custom Notes (optional)</Label><Textarea value={commForm.notes} onChange={e => setCommForm(p => ({ ...p, notes: e.target.value }))} className="mt-1.5" rows={3} /></div>
          </div>
          {loading['comm'] && <Loader msg="Sending email..." />}
          <DialogFooter><Button variant="outline" onClick={() => setShowComm(false)}>Cancel</Button><Button onClick={handleComm} disabled={loading['comm']} className="gap-2"><FiSend className="w-4 h-4" />Send</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showScreen} onOpenChange={setShowScreen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Generate Screening Assessment</DialogTitle><DialogDescription>AI generates tailored screening questions.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><Label>Candidate Name</Label><Input value={screenForm.candidateName} onChange={e => setScreenForm(p => ({ ...p, candidateName: e.target.value }))} className="mt-1.5" /></div>
            <div><Label>Role Title</Label><Input value={screenForm.roleTitle} onChange={e => setScreenForm(p => ({ ...p, roleTitle: e.target.value }))} className="mt-1.5" /></div>
            <div><Label>Requirements</Label><Textarea value={screenForm.requirements} onChange={e => setScreenForm(p => ({ ...p, requirements: e.target.value }))} className="mt-1.5" rows={4} /></div>
          </div>
          {loading['screening'] && <Loader msg="Generating assessment..." />}
          {status['screening'] && <StatusMsg type={status['screening']!.type} msg={status['screening']!.msg} />}
          <DialogFooter><Button variant="outline" onClick={() => setShowScreen(false)}>Cancel</Button><Button onClick={handleScreen} disabled={loading['screening']} className="gap-2"><FiClipboard className="w-4 h-4" />Generate</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )

  const renderContent = () => {
    switch (nav) {
      case 'dashboard': return renderDashboard()
      case 'roles': return renderRoles()
      case 'candidates': return renderCandidates()
      case 'interviews': return renderInterviews()
      case 'offers': return renderOffers()
      case 'communications': return renderComms()
      case 'settings': return renderSettings()
      default: return renderDashboard()
    }
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, hsl(160 40% 94%) 0%, hsl(180 35% 93%) 30%, hsl(160 35% 95%) 60%, hsl(140 40% 94%) 100%)' }}>
        {/* Sidebar */}
        <aside className={cn("fixed left-0 top-0 h-full z-30 flex flex-col border-r border-sidebar-border bg-sidebar transition-all duration-300", collapsed ? "w-16" : "w-60")}>
          <div className="flex items-center gap-2 px-4 h-16 border-b border-sidebar-border">
            {!collapsed && <div className="flex items-center gap-2"><div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center"><FiTarget className="w-4 h-4 text-white" /></div><span className="font-semibold text-base tracking-[-0.01em]">TalentCommand</span></div>}
            <button onClick={() => setCollapsed(!collapsed)} className="ml-auto p-1.5 rounded-lg hover:bg-sidebar-accent transition-colors">
              {collapsed ? <FiMenu className="w-4 h-4" /> : <FiChevronLeft className="w-4 h-4" />}
            </button>
          </div>
          <nav className="flex-1 py-3 px-2 space-y-1">
            {navItems.map(item => (
              <TooltipProvider key={item.key}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button onClick={() => { setNav(item.key); setSelRoleId(null); setSelCandId(null) }}
                      className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors",
                        nav === item.key ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent"
                      )}>
                      <item.icon className="w-5 h-5 flex-shrink-0" />
                      {!collapsed && <span>{item.label}</span>}
                    </button>
                  </TooltipTrigger>
                  {collapsed && <TooltipContent side="right">{item.label}</TooltipContent>}
                </Tooltip>
              </TooltipProvider>
            ))}
          </nav>
        </aside>

        {/* Header */}
        <header className={cn("fixed top-0 right-0 h-16 z-20 flex items-center justify-between px-6 border-b border-border bg-background/80 backdrop-blur-md transition-all duration-300", collapsed ? "left-16" : "left-60")}>
          <div className="relative">
            <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search roles, candidates..." className="pl-10 w-72 h-9 bg-secondary/50 border-0" />
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" className="relative"><FiMessageSquare className="w-4 h-4" /><span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-primary rounded-full" /></Button>
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-sm font-semibold text-primary">R</div>
          </div>
        </header>

        {/* Main */}
        <main className={cn("pt-20 pb-8 px-6 transition-all duration-300 min-h-screen", collapsed ? "ml-16" : "ml-60")}>
          {renderContent()}
        </main>

        {renderCandDetail()}
        {renderDialogs()}
      </div>
    </TooltipProvider>
  )
}
