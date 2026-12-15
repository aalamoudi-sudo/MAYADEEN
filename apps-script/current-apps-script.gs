/*
 * KAG Command Center - Google Sheets + Slack Bridge
 *
 * نشر آمن:
 * 1. افتح Google Sheet الخاص بالمشروع.
 * 2. Extensions > Apps Script.
 * 3. الصق هذا الملف في Code.gs.
 * 4. Project Settings > Script properties:
 *    - SLACK_WEBHOOK_URL = رابط Incoming Webhook الخاص بقناة المشروع
 *    - SLACK_CHANNEL_ID = C0BET2R762W
 *    - PMO_USER_ID = U0BE7LGEA7M
 *    - MUNTHER_USER_ID = U0BEBUAC3V5
 *    - BANDAR_USER_ID = U0BEWUMQSVA
 *    - ABDULAZIZ_USER_ID = U0BEPPZ88NR
 *    - PMO_EMAIL = بريد PMO للنسخة في تكليفات المهام
 *    - SESSION_SECRET = قيمة طويلة عشوائية لتوقيع جلسات الدخول
 * 5. شغل installKagTriggers مرة واحدة من Apps Script.
 */


const SPREADSHEET_ID = '1e6Yw758p5cJYTERQpfmNLtRX_7HupiRfIkvrvNHY4BE';
const PRIMARY_WBS_SHEET_NAME = 'WBS';

const WBS_FIELD_ALIASES = {
  taskId:['كود المهمة','معرف المهمة','code','WBS Code','Code','الكود','رمز WBS','task_id','id','رقم المهمة'],
  taskName:['اسم المهمة','name','Milestone / Task','Milestone/Task','Task','المهمة','العنوان'],
  mainPath:['المسار الرسمي','المسار الرئيسي','main_path','path','المسار'],
  phase:['المرحلة','مرحلة المشروع','المراحل','phase','project_phase','stage','PMBOK','مرحلة المهمة حسب PMBOK','مرحلة PMBOK'],
  owner:['الموظف المسؤول','اسم المسؤول','owner','Assigned To','AssignedTo','المسؤول','مسند إلى','responsible','المالك'],
  ownerEmail:['البريد الإلكتروني للمسؤول','owner_email','responsible_email','email','البريد الإلكتروني','بريد المسؤول'],
  plannedStart:['تاريخ البداية الأساسي','تاريخ البدء المخطط','planned_start','start_date','planned_start_date','baseline_start','baseline_start_date','start','Start Date','Planned Start Date','Baseline Start Date','تاريخ البدء','تاريخ البداية','تاريخ بدء المهمة','البداية'],
  plannedEnd:['تاريخ النهاية الأساسي','تاريخ النهاية المخطط','planned_end','planned_finish','end_date','planned_end_date','baseline_end','baseline_end_date','due_date','finish_date','deadline','end','End Date','Planned End Date','Baseline End Date','Due Date','Finish Date','Deadline','تاريخ النهاية','تاريخ الانتهاء','تاريخ الاستحقاق','تاريخ التسليم','النهاية'],
  actualStart:['تاريخ البداية الفعلي','تاريخ البدء الفعلي','actual_start_date','actual_start','started_at','Actual Start Date','Actual Start','بداية فعلية'],
  actualEnd:['تاريخ النهاية الفعلي','تاريخ الانتهاء الفعلي','actual_end_date','actual_finish_date','actual_end','actual_finish','completed_at','completion_date','Actual End Date','Actual Finish Date','تاريخ الإكمال','نهاية فعلية'],
  plannedDurationDays:['المدة بالأيام','مدة المهمة المخططة بالأيام','planned_duration_days','duration_days','duration','مدة المهمة','المدة المخططة'],
  predecessor:['المهمة السابقة','predecessor_task','predecessor','previous_task','dependency'],
  dependencyType:['نوع الاعتمادية','نوع الاعتماد','dependency_type','اعتمادية'],
  operationalDeliverable:['المخرج المطلوب','المخرج التشغيلي','operational_deliverable','deliverable','المخرج'],
  approvalEntity:['جهة الاعتماد','approval_entity','approver','approving_party','المعتمد'],
  progress:['نسبة الإنجاز','نسبة الانجاز','percent_complete','progress','completion_percent','actual_progress','Progress','% Complete','الإنجاز','الانجاز'],
  status:['الحالة','status','Status','progress_status','schedule_status'],
  delayDays:['عدد أيام التأخير','delay_days','delayed_days','days_late','أيام التأخير'],
  evidence:['رابط أو مرجع دليل الإنجاز','evidence_link','completion_evidence','evidence','proof_link','drive_link','deliverable_link','رابط دليل الإنجاز','رابط الإنجاز','مرجع الإنجاز','رابط الملف'],
  version:['رقم الإصدار','version','version_number','الإصدار'],
  notes:['الملاحظات','notes','ملاحظات / عدد المهام','Notes','ملاحظات'],
  lastUpdate:['last_update','updated','آخر تحديث','تاريخ التحديث'],
  priority:['priority','الأولوية'],
  risk:['risk','المخاطر','blocker','المعوقات'],
  executionOwner:['مسؤول المسار','path_owner','track_owner','workstream_owner','جهة التنفيذ أو المالك','جهة التنفيذ','execution_owner','implementing_party','owner_entity','المالك'],
  followUpOwner:['مسؤول المتابعة','follow_up_owner','متابعة بواسطة'],
  taskType:['نوع المهمة','task_type','نوع العمل'],
  originalStatus:['الحالة الأصلية','original_status','sheet_status'],
  computedStatus:['الحالة المحسوبة','computed_status'],
  lag:['Lag','lag','فترة التأخير','الفاصل'],
  dataSource:['مصدر البيانات','source','data_source','_source'],
  type:['type','Type','Row Type','نوع الصف','النوع','record_type','نوع السجل']
};

const EXECUTIVE_BOARD_ACCESS_DENIED = 'ليس لديك صلاحية للوصول إلى لوحة المدير العام';
const EXECUTIVE_BOARD_ALLOWED_USERNAMES = ['atheer', 'ahmad.amoudi', 'abdulaziz.obaid', 'abdullah.almarhoom', 'abdulrahman.ceo'];
// Immutable authenticated identities required to retain cross-path access.  The
// Matrix remains authoritative for account status and all feature flags; this
// allow-list only defines the cross-path boundary requested by governance.
const REQUIRED_FULL_ACCESS_USERNAMES = ['atheer', 'ahmad.amoudi', 'abdulaziz.obaid', 'abdullah.almarhoom'];
const SHARED_PROJECT_PAGE_IDS = ['overview', 'tasks', 'phases'];
const RECORD_PATH_FIELDS = ['path_scope', 'path', 'main_path', 'official_path', 'workstream', 'workstream_code', 'path_code', 'affected_paths', 'المسار الرسمي', 'المسار الرئيسي', 'المسار'];
const RECORD_REFERENCE_FIELDS = ['linked_wbs_code', 'wbs_code', 'task_id', 'linked_task', 'linked_task_id', 'affected_tasks', 'item_id', 'linked_id', 'record_reference', 'reference_id'];
const RECORD_ID_FIELDS = ['approval_id', 'decision_id', 'risk_id', 'escalation_id', 'assignment_id', 'meeting_id', 'commitment_id', 'file_id', 'urgent_task_id', 'task_id', 'wbs_code', 'code', 'id'];
const PATH_SCOPE_ALIASES = {
  hospitality: ['hospitality', 'الضيافة', 'ضيافة'], operations: ['operations', 'التشغيل', 'تشغيل'],
  guest_experience: ['guest_experience', 'guest experience', 'تجربة الضيوف'], content: ['content', 'المحتوى', 'محتوى'],
  transport_logistics: ['transport_logistics', 'transport logistics', 'النقل واللوجستيات', 'النقل والإمداد'],
  delivery: ['delivery', 'التنفيذ', 'تنفيذ'], protocol_crowd: ['protocol_crowd', 'protocol crowd', 'البروتوكول والحشود'],
  quality_risk: ['quality_risk', 'quality risk', 'الجودة والمخاطر'], field_event: ['field_event', 'field event', 'الحدث', 'التنفيذ الميداني'],
  coordination: ['coordination', 'التنسيق', 'تنسيق'], government: ['government', 'العلاقات الحكومية', 'حكومي']
};
// This allow-list is deliberately keyed by the immutable, authenticated username.
// Roles and display names must never imply access to completion evidence.
const TASK_EVIDENCE_ALLOWED_USERNAMES = ['ahmad.amoudi', 'atheer', 'abdulaziz.obaid', 'munther.alansari'];

const KAG_CONFIG = {
  timezone: 'Asia/Riyadh',
  sheetId: SPREADSHEET_ID,
  taskSheetName: PRIMARY_WBS_SHEET_NAME,
  approvalsSheetName: 'Approvals Register',
  approvalChainSheetName: 'Approval Chain Register',
  approvalHistorySheetName: 'Digital Approval History',
  escalationChainSheetName: 'Escalation Chain Register',
  escalationRegisterSheetNames: ['Escalations Log', 'Escalation Register', 'Escalations Register'],
  taskEscalationsSheetName: 'Task Escalations',
  riskGovernanceSheetName: 'Risk Governance Register',
  decisionLogSheetName: 'Decision Log',
  usersSheetName: 'User Access Matrix',
  assignmentsSheetName: 'PMO Task Distribution',
  meetingsSheetName: 'Meetings Register',
  commitmentsSheetName: 'Commitments Log',
  filesSheetName: 'File Control Register',
  urgentTasksSheetName: 'Urgent Task',
  auditSheetName: 'Audit Log',
  employeeMasterSheetName: 'Employee Master',
  baselineSheetName: 'Baseline Management',
  raciSheetName: 'RACI Matrix',
  workloadSheetName: 'Employee Workload',
  criticalPathSheetName: 'Critical Path Analysis',
  dataQualitySheetName: 'Data Quality Center',
  projectMasterSheetName: 'Project Master',
  projectSettingsSheetName: 'Project Settings',
  codeSequencesSheetName: 'Code Sequences',
  codeRegistrySheetName: 'Code Registry',
  codeMigrationReportSheetName: 'Code Migration Report',
  eventSitesSheetName: 'Event Sites',
  contentMatrixSheetName: 'Content Matrix',
  contentVersionsSheetName: 'Content Versions',
  assetsGiftsSheetName: 'Assets & Gifts',
  guestJourneySheetName: 'Guest Journey',
  inquiriesSheetName: 'Inquiries',
  inquiryRepliesSheetName: 'Inquiry Replies',
  inquiryEventsSheetName: 'Inquiry Events',
  inquiryReadsSheetName: 'Inquiry Reads',
  inquiryNotificationsSheetName: 'Inquiry Notifications',
  defaultProjectStatus: 'بانتظار اعتماد PMO',
  approvedPrefixStatus: 'معتمد',
  codeEntityTypes: ['path', 'task', 'deliverable', 'file', 'version', 'approval', 'decision', 'risk', 'assignment', 'escalation', 'meeting_minutes', 'change_order'],
  maxSlackItems: 8,
  sessionTtlSeconds: 6 * 60 * 60
};

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const session = requireSession_(params);
    requireExecutiveBoardRequestAccess_(session, params);
    return json_(buildDashboardData_(session));
  } catch (err) {
    return json_({ ok: false, success: false, message: publicError_(err), error: publicError_(err), data: null });
  }
}

function buildDashboardData_(session) {
  const syncStartedAt = new Date();
  const syncVersion = Utilities.getUuid();
  const profile = { spreadsheet_open_ms: 0, datasets: [] };
  const spreadsheetOpenStartedAt = new Date().getTime();
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  profile.spreadsheet_open_ms = new Date().getTime() - spreadsheetOpenStartedAt;
  const taskRead = timedDashboardOperation_(profile, 'wbs', function() { return readOfficialWbsTasks_(spreadsheet); });
  const allRows = taskRead.rows;
  const statusChanges = getWbsStatusChangesToday_(spreadsheet, allRows);
  const approvalsAll = timedDashboardOperation_(profile, 'approvals', function() { return getApprovalRows_(spreadsheet); });
  const approvalChainAll = timedDashboardOperation_(profile, 'approval_chain', function() { return getExistingRegisterRows_(spreadsheet, KAG_CONFIG.approvalChainSheetName); });
  const escalationChainAll = timedDashboardOperation_(profile, 'escalation_chain', function() { return getExistingRegisterRows_(spreadsheet, KAG_CONFIG.escalationChainSheetName); });
  const escalationsAll = timedDashboardOperation_(profile, 'escalations', function() { return deduplicateEscalationsById_(getExistingEscalationRows_(spreadsheet)); });
  const taskEscalationsAll = timedDashboardOperation_(profile, 'task_escalations', function() { return getTaskEscalationRows_(spreadsheet); });
  const riskGovernanceAll = timedDashboardOperation_(profile, 'risk_governance', function() { return getExistingRegisterRows_(spreadsheet, KAG_CONFIG.riskGovernanceSheetName); });
  const assignmentsAll = timedDashboardOperation_(profile, 'assignments', function() { return getAssignmentRows_(spreadsheet); });
  const meetingsAll = timedDashboardOperation_(profile, 'meetings', function() { return getExistingRegisterRows_(spreadsheet, KAG_CONFIG.meetingsSheetName); });
  const commitmentsAll = timedDashboardOperation_(profile, 'commitments', function() { return getExistingRegisterRows_(spreadsheet, KAG_CONFIG.commitmentsSheetName); });
  const filesAll = timedDashboardOperation_(profile, 'files', function() { return getExistingRegisterRows_(spreadsheet, KAG_CONFIG.filesSheetName); });
  const urgentTasksAll = timedDashboardOperation_(profile, 'urgent_tasks', function() { return getUrgentTaskRows_(spreadsheet); });
  const decisionsAll = timedDashboardOperation_(profile, 'decisions', function() { return getDecisionRows_(spreadsheet); });
  const employeeMasterAll = timedDashboardOperation_(profile, 'employee_master', function() { return getEmployeeMasterRows_(spreadsheet); });
  // Data visibility is project-wide for every authenticated project user. Keep
  // path_scope exclusively for write authorization below; it must never shape a
  // dashboard payload or any KPI derived from that payload.
  const rows = projectVisibleRows_(allRows);
  const approvals = projectVisibleRows_(approvalsAll);
  const approvalChain = projectVisibleRows_(approvalChainAll);
  const escalationChain = projectVisibleRows_(escalationChainAll);
  const escalations = projectVisibleRows_(escalationsAll);
  const taskEscalations = projectVisibleRows_(taskEscalationsAll);
  const riskGovernance = projectVisibleRows_(riskGovernanceAll);
  const assignments = projectVisibleRows_(assignmentsAll);
  const meetings = projectVisibleRows_(meetingsAll);
  const commitments = projectVisibleRows_(commitmentsAll);
  const files = projectVisibleRows_(filesAll);
  const urgentTasks = projectVisibleRows_(urgentTasksAll);
  const decisions = projectVisibleRows_(decisionsAll);
  const employeeMaster = projectVisibleRows_(employeeMasterAll);
  const clientRows = filterTaskEvidenceForSession_(rows, session);
  const taskHeaders = filterTaskEvidenceHeadersForSession_(taskRead.headers, session);
  const projectMaster = timedDashboardOperation_(profile, 'project_master', function() { return getProjectMasterRows_(spreadsheet); });
  const projectSettings = timedDashboardOperation_(profile, 'project_settings', function() { return getProjectSettingsRows_(spreadsheet); });
  const baselineManagement = timedDashboardOperation_(profile, 'baseline_management', function() { return buildBaselineManagement_(spreadsheet, rows); });
  const raci = timedDashboardOperation_(profile, 'raci_matrix', function() { return buildRaciMatrix_(spreadsheet, rows, employeeMaster); });
  const criticalPath = timedDashboardOperation_(profile, 'critical_path', function() { return buildCriticalPathAnalysis_(spreadsheet, rows); });
  const workload = timedDashboardOperation_(profile, 'employee_workload', function() { return buildEmployeeWorkload_(spreadsheet, rows, employeeMaster, criticalPath); });
  const dataQuality = timedDashboardOperation_(profile, 'data_quality', function() { return buildDataQualityCenter_(spreadsheet, rows, employeeMaster, criticalPath); });
  const response = {
    ok: true,
    generated_at: new Date().toISOString(),
    user: session ? safeUser_(session) : null,
    rows: clientRows,
    task_headers: taskHeaders,
    status_change_tracking_available: statusChanges.available,
    completed_status_changes_today: statusChanges.events,
    task_progress_contract: {
      field: 'progress',
      unit: 'percent',
      scale: 'percent_points',
      range: [0, 100],
      missing: null
    },
    approvals: approvals,
    approval_chain: approvalChain,
    escalation_chain: escalationChain,
    escalations: escalations.concat(taskEscalations),
    overdue_escalation_config: buildOverdueEscalationClientConfig_(session, spreadsheet),
    risk_governance: riskGovernance,
    assignments: assignments,
    meetings: meetings,
    commitments: commitments,
    files: files,
    urgent_tasks: urgentTasks,
    decision_log: decisions,
    project_master: projectMaster,
    project_settings: projectSettings,
    employee_master: employeeMaster,
    baseline_management: baselineManagement,
    raci_matrix: raci,
    employee_workload: workload,
    critical_path: criticalPath,
    data_quality: dataQuality,
    sync_meta: Object.assign({}, taskRead.diagnostics, {
      sync_version: syncVersion,
      sync_started_at: syncStartedAt.toISOString(),
      sync_finished_at: new Date().toISOString(),
      duration_ms: new Date().getTime() - syncStartedAt.getTime(),
      last_sync_at: Utilities.formatDate(new Date(), KAG_CONFIG.timezone, 'yyyy-MM-dd HH:mm:ss'),
      rows_read: rows.length,
      source_rows_read: allRows.length,
      valid_task_count: rows.length,
      payload_task_total: rows.length,
      home_task_total: rows.length,
      source_valid_task_count: taskRead.diagnostics.valid_task_count,
      visibility_scope: 'project',
      path_scope_applied: 'none',
      risk_rows_read: riskGovernance.length,
      connection_status: 'connected',
      performance: profile
    })
  };
  const serializationStartedAt = new Date().getTime();
  // Estimate the UTF-8 payload once. Previously this large response was serialized
  // twice for diagnostics and then a third time by json_(), delaying every sync.
  response.sync_meta.response_bytes = Utilities.newBlob(JSON.stringify(response)).getBytes().length;
  profile.serialization_ms = new Date().getTime() - serializationStartedAt;
  response.sync_meta.sync_finished_at = new Date().toISOString();
  response.sync_meta.duration_ms = new Date().getTime() - syncStartedAt.getTime();
  Logger.log('[data_sync_profile] ' + JSON.stringify(profile));
  Logger.log('[data_sync] version=' + syncVersion + ' sheet=' + taskRead.diagnostics.sheet_name +
    ' raw=' + taskRead.diagnostics.raw_row_count + ' filtered=' + taskRead.diagnostics.valid_task_count +
    ' sent=' + rows.length + ' duration_ms=' + response.sync_meta.duration_ms);
  return response;
}

// The landing page deliberately has its own read plan.  Keep this list aligned
// with renderOverview: WBS drives the headline KPIs, while the five registers
// below feed the existing urgent/action/risk cards.  Do not implement this by
// calling buildDashboardData_ and trimming its response; that would retain the
// Sheets latency this endpoint is intended to remove.
function readDashboardHomeBundle_(profile) {
  const openStartedAt = new Date().getTime();
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  profile.spreadsheet_open_ms = new Date().getTime() - openStartedAt;
  const taskRead = timedDashboardOperation_(profile, 'wbs', function() { return readOfficialWbsTasks_(spreadsheet); });
  return {
    task_rows: taskRead.rows,
    task_headers: taskRead.headers,
    diagnostics: taskRead.diagnostics,
    status_changes: getWbsStatusChangesToday_(spreadsheet, taskRead.rows),
    approvals: timedDashboardOperation_(profile, 'approvals', function() { return getApprovalRows_(spreadsheet); }),
    assignments: timedDashboardOperation_(profile, 'assignments', function() { return getAssignmentRows_(spreadsheet); }),
    urgent_tasks: timedDashboardOperation_(profile, 'urgent_tasks', function() { return getUrgentTaskRows_(spreadsheet); }),
    decision_log: timedDashboardOperation_(profile, 'decisions', function() { return getDecisionRows_(spreadsheet); }),
    risk_governance: timedDashboardOperation_(profile, 'risk_governance', function() { return getExistingRegisterRows_(spreadsheet, KAG_CONFIG.riskGovernanceSheetName); }),
    task_files: timedDashboardOperation_(profile, 'task_files', function() { return buildTaskFilesSummary_(spreadsheet); }),
    built_at: new Date().toISOString()
  };
}

// options.fresh: تجاوز الذاكرة المؤقتة وإعادة القراءة من الشيت.
// options.cacheOnly: لا تقرأ الشيت؛ أرجع null إذا لم تكن النسخة الجاهزة موجودة.
function buildDashboardHomeData_(session, options) {
  options = options || {};
  const startedAt = new Date();
  const profile = { spreadsheet_open_ms: 0, datasets: [], cache: 'miss' };
  let bundle = null;
  if (!options.fresh) {
    try { bundle = dashCacheGet_('home_bundle'); } catch (err) { Logger.log('[dash_cache] read failed: ' + err); }
  }
  if (bundle) {
    profile.cache = 'hit';
  } else {
    if (options.cacheOnly) return null;
    bundle = cachedDashboardRead_('home_bundle', true, function() { return readDashboardHomeBundle_(profile); });
  }
  const rows = projectVisibleRows_(bundle.task_rows);
  const response = {
    ok: true,
    api_version: '2026-09-lazy-dashboard-v1',
    generated_at: new Date().toISOString(),
    user: safeUser_(session),
    rows: filterTaskEvidenceForSession_(rows, session),
    task_headers: filterTaskEvidenceHeadersForSession_(bundle.task_headers, session),
    status_change_tracking_available: bundle.status_changes.available,
    completed_status_changes_today: bundle.status_changes.events,
    approvals: projectVisibleRows_(bundle.approvals),
    assignments: projectVisibleRows_(bundle.assignments),
    urgent_tasks: projectVisibleRows_(bundle.urgent_tasks),
    decision_log: projectVisibleRows_(bundle.decision_log),
    risk_governance: projectVisibleRows_(bundle.risk_governance),
    task_files: taskFilesSummaryForSession_(bundle.task_files || {}, session),
    // أكواد المهام التي يملك هذا المستخدم صلاحية رفع الملفات عليها ('*' = الكل).
    task_upload_codes: canViewTaskFiles_(session) ? taskUploadCodesForSession_(session, rows) : []
  };
  response.sync_meta = Object.assign({}, bundle.diagnostics, {
    sync_version: Utilities.getUuid(), sync_started_at: startedAt.toISOString(),
    sync_finished_at: new Date().toISOString(), duration_ms: new Date().getTime() - startedAt.getTime(),
    last_sync_at: Utilities.formatDate(new Date(bundle.built_at || startedAt), KAG_CONFIG.timezone, 'yyyy-MM-dd HH:mm:ss'),
    data_built_at: bundle.built_at || null, cache_status: profile.cache,
    rows_read: rows.length, source_rows_read: bundle.task_rows.length, valid_task_count: rows.length,
    payload_task_total: rows.length, home_task_total: rows.length, visibility_scope: 'project',
    path_scope_applied: 'none', connection_status: 'connected', performance: profile
  });
  return response;
}

function buildDashboardSectionData_(session, pageId, requestedDatasets, fresh) {
  const sectionStartedAt = new Date().getTime();
  const plans = {
    approvals: ['approvals', 'approval_chain'], decisions: ['decisions'], risksMgmt: ['risk_governance'],
    assignments: ['assignments'], meetingsHub: ['meetings'], commitmentsHub: ['commitments'], fileControl: ['files'],
    urgentTasksPage: ['urgent_tasks'], escalationHub: ['escalations', 'task_escalations', 'escalation_chain', 'approvals', 'assignments', 'decisions', 'risk_governance'],
    escalationsCenter: ['escalations', 'task_escalations', 'escalation_chain'],
    raciWorkload: ['raci_matrix', 'employee_workload'],
    criticalPath: ['critical_path'], dataQualityCenter: ['data_quality'], projectHealth: ['approvals', 'assignments'],
    executiveBoard: ['approvals', 'assignments', 'decisions', 'risk_governance'], reportsGenerator: ['approvals', 'assignments', 'decisions', 'risk_governance', 'baseline_management']
  };
  pageId = String(pageId || '').trim();
  requirePageAccess_(session, pageId);
  const allowed = plans[pageId];
  if (!allowed) return { ok: true, user: safeUser_(session), page_id: pageId, datasets: {}, generated_at: new Date().toISOString() };
  if (pageId === 'executiveBoard') requireExecutiveBoardAccess_(session);
  // The browser may omit datasets already returned by dashboard_home or another
  // section. Intersect with the server-owned plan so this optimization cannot
  // broaden page permissions or expose an undeclared register.
  const requested = Array.isArray(requestedDatasets)
    ? requestedDatasets.map(String).filter(function(name, index, values) { return allowed.indexOf(name) !== -1 && values.indexOf(name) === index; })
    : allowed;
  if (!requested.length) return { ok: true, user: safeUser_(session), page_id: pageId, datasets: {}, generated_at: new Date().toISOString() };
  const profile = { spreadsheet_open_ms: 0, datasets: [] };
  let openedSpreadsheet = null;
  // يُفتح الشيت فقط عند الحاجة؛ عند وجود النسخة الجاهزة لا نفتحه أصلاً.
  function ss_() { if (!openedSpreadsheet) { const openedAt = new Date().getTime(); openedSpreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID); profile.spreadsheet_open_ms = new Date().getTime() - openedAt; } return openedSpreadsheet; }
  let taskRead = null, employeeMaster = null, criticalPath = null;
  function tasks() { if (!taskRead) taskRead = timedDashboardOperation_(profile, 'wbs', function() { return cachedDashboardRead_('wbs_read', fresh, function() { return readOfficialWbsTasks_(ss_()); }); }); return projectVisibleRows_(taskRead.rows); }
  function employees() { if (!employeeMaster) employeeMaster = getEmployeeMasterRows_(ss_()); return employeeMaster; }
  function critical() { if (!criticalPath) criticalPath = buildCriticalPathAnalysis_(ss_(), tasks()); return criticalPath; }
  const readers = {
    approvals: function() { return getApprovalRows_(ss_()); }, approval_chain: function() { return getExistingRegisterRows_(ss_(), KAG_CONFIG.approvalChainSheetName); },
    escalation_chain: function() { return getExistingRegisterRows_(ss_(), KAG_CONFIG.escalationChainSheetName); }, escalations: function() { return deduplicateEscalationsById_(getExistingEscalationRows_(ss_())); },
    task_escalations: function() { return getTaskEscalationRows_(ss_()); }, risk_governance: function() { return getExistingRegisterRows_(ss_(), KAG_CONFIG.riskGovernanceSheetName); },
    assignments: function() { return getAssignmentRows_(ss_()); }, meetings: function() { return getExistingRegisterRows_(ss_(), KAG_CONFIG.meetingsSheetName); },
    commitments: function() { return getExistingRegisterRows_(ss_(), KAG_CONFIG.commitmentsSheetName); }, files: function() { return getExistingRegisterRows_(ss_(), KAG_CONFIG.filesSheetName); },
    urgent_tasks: function() { return getUrgentTaskRows_(ss_()); }, decisions: function() { return getDecisionRows_(ss_()); },
    baseline_management: function() { return buildBaselineManagement_(ss_(), tasks()); }, raci_matrix: function() { return buildRaciMatrix_(ss_(), tasks(), employees()); },
    critical_path: critical, employee_workload: function() { return buildEmployeeWorkload_(ss_(), tasks(), employees(), critical()); },
    data_quality: function() { return buildDataQualityCenter_(ss_(), tasks(), employees(), critical()); }
  };
  const datasets = {};
  requested.forEach(function(name) {
    const value = timedDashboardOperation_(profile, name, function() { return cachedDashboardRead_('section:' + name, fresh, readers[name]); });
    datasets[name] = Array.isArray(value) ? projectVisibleRows_(value) : value;
  });
  return { ok: true, api_version: '2026-09-lazy-dashboard-v1', user: safeUser_(session), page_id: pageId, datasets: datasets, generated_at: new Date().toISOString(), section_meta: { duration_ms: new Date().getTime() - sectionStartedAt, dataset_count: requested.length, performance: profile } };
}

function canViewTaskEvidence_(session) {
  const username = String((session && session.username) || '').trim().toLowerCase();
  return TASK_EVIDENCE_ALLOWED_USERNAMES.indexOf(username) !== -1 && parseBool_(session && session.can_view_completion_evidence);
}

function filterTaskEvidenceHeadersForSession_(headers, session) {
  if (canViewTaskEvidence_(session)) return (headers || []).slice();
  const evidenceKeys = WBS_FIELD_ALIASES.evidence.map(normalizeHeader_);
  return (headers || []).filter(function(header) { return evidenceKeys.indexOf(normalizeHeader_(header)) === -1; });
}

function isCompletedTaskForEvidence_(task) {
  const status = normalizeHeader_(getField_(task || {}, WBS_FIELD_ALIASES.status));
  return ['مكتملة', 'مكتمل', 'completed', 'done'].map(normalizeHeader_).indexOf(status) !== -1;
}

function filterTaskEvidenceForSession_(taskRows, session) {
  const allowed = canViewTaskEvidence_(session);
  const evidenceKeys = WBS_FIELD_ALIASES.evidence.map(normalizeHeader_);
  return (taskRows || []).map(function(task) {
    const filtered = Object.assign({}, task);
    if (!allowed || !isCompletedTaskForEvidence_(task)) {
      Object.keys(filtered).forEach(function(key) {
        if (evidenceKeys.indexOf(normalizeHeader_(key)) !== -1) delete filtered[key];
      });
    }
    return filtered;
  });
}

function normalizePathValue_(value) {
  return normalizeArabicText_(String(value === null || value === undefined ? '' : value))
    .replace(/[\/_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function authorizedPathValues_(session) {
  const scope = String((session && session.path_scope) || '').trim().toLowerCase();
  const configured = PATH_SCOPE_ALIASES[scope] || [scope];
  return configured.map(normalizePathValue_).filter(Boolean);
}

function directRecordPath_(record) {
  for (var index = 0; index < RECORD_PATH_FIELDS.length; index++) {
    const value = getField_(record || {}, [RECORD_PATH_FIELDS[index]]);
    if (String(value || '').trim()) return String(value).trim();
  }
  // WBS uses a wider, bilingual alias list than the generic registers.
  const wbsPath = getField_(record || {}, WBS_FIELD_ALIASES.mainPath);
  return String(wbsPath || '').trim();
}

function recordReferences_(record) {
  const references = [];
  RECORD_REFERENCE_FIELDS.forEach(function(field) {
    const raw = getField_(record || {}, [field]);
    String(raw || '').split(/[,،;]/).forEach(function(value) {
      value = String(value || '').trim();
      if (value && references.indexOf(value) === -1) references.push(value);
    });
  });
  return references;
}

function recordIds_(record) {
  const ids = [];
  RECORD_ID_FIELDS.concat(WBS_FIELD_ALIASES.taskId).forEach(function(field) {
    const value = getField_(record || {}, [field]);
    if (String(value || '').trim() && ids.indexOf(String(value).trim()) === -1) ids.push(String(value).trim());
  });
  return ids;
}

function buildPathAuthorizationContext_(taskRows, datasets) {
  const context = { reference_paths: {} };
  const all = (taskRows || []).slice();
  Object.keys(datasets || {}).forEach(function(key) { all.push.apply(all, datasets[key] || []); });
  // Resolve direct paths first, then linked records (decision -> approval -> WBS,
  // escalation -> task, and equivalent chains). Unresolved records stay hidden.
  for (var pass = 0; pass < 4; pass++) {
    all.forEach(function(record) {
      var path = directRecordPath_(record);
      if (!path) {
        recordReferences_(record).some(function(reference) {
          path = context.reference_paths[normalizeHeader_(reference)] || '';
          return !!path;
        });
      }
      if (!path) return;
      recordIds_(record).forEach(function(id) { context.reference_paths[normalizeHeader_(id)] = path; });
    });
  }
  return context;
}

function resolveRecordPath_(record, context) {
  const direct = directRecordPath_(record);
  if (direct) return direct;
  const paths = (context && context.reference_paths) || {};
  const references = recordReferences_(record);
  for (var index = 0; index < references.length; index++) {
    const resolved = paths[normalizeHeader_(references[index])];
    if (resolved) return resolved;
  }
  return '';
}

function sessionCanAccessRecord_(session, record, context) {
  if (hasFullAccess_(session)) return true;
  const allowedPaths = authorizedPathValues_(session);
  const recordPaths = String(resolveRecordPath_(record, context) || '').split(/[,،;]/).map(normalizePathValue_).filter(Boolean);
  if (!recordPaths.length) return false; // fail closed: no provable path, no disclosure
  return recordPaths.some(function(path) { return allowedPaths.indexOf(path) !== -1; });
}

function scopeRowsForSession_(rows, session, context) {
  if (hasFullAccess_(session)) return (rows || []).slice();
  return (rows || []).filter(function(record) { return sessionCanAccessRecord_(session, record, context); });
}

function projectVisibleRows_(rows) {
  return (rows || []).slice();
}

function scopeEmployeeRowsForSession_(employees, scopedTasks, session) {
  if (hasFullAccess_(session)) return (employees || []).slice();
  const allowed = {};
  (scopedTasks || []).forEach(function(task) {
    WBS_FIELD_ALIASES.owner.concat(WBS_FIELD_ALIASES.ownerEmail, WBS_FIELD_ALIASES.executionOwner).forEach(function(field) {
      const value = normalizeHeader_(getField_(task, [field]));
      if (value) allowed[value] = true;
    });
  });
  return (employees || []).filter(function(employee) {
    return ['employee', 'name', 'display_name', 'email', 'username', 'person', 'الموظف', 'الاسم'].some(function(field) {
      const value = normalizeHeader_(getField_(employee, [field]));
      return value && allowed[value];
    });
  });
}

function requireRecordPathAccess_(session, record, context) {
  if (hasFullAccess_(session)) return true;
  context = context || buildPathAuthorizationContext_(getTaskRows_(), {});
  if (!sessionCanAccessRecord_(session, record || {}, context)) {
    throw new Error('Forbidden: record is outside the authenticated path scope');
  }
  return true;
}

function requirePayloadPathAccess_(session, payload) {
  return requireRecordPathAccess_(session, payload || {}, buildPathAuthorizationContext_(getTaskRows_(), {}));
}

function scopeEndpointRows_(rows, session) {
  // Read endpoints follow the same global project visibility contract as
  // data_sync. Mutation branches still call requirePayloadPathAccess_.
  return projectVisibleRows_(rows);
}

// ===== ذاكرة مؤقتة للوحة (Dashboard cache) =====
// القراءة من Google Sheets هي أبطأ جزء. نحفظ نسخة مضغوطة من البيانات في
// CacheService لمدة قصيرة، وتُلغى فور أي تعديل (من اللوحة أو يدويًا في الشيت).
const DASH_CACHE_TTL_SECONDS = 600;
const DASH_CACHE_CHUNK_CHARS = 90000;
const DASH_CACHE_MAX_CHUNKS = 60;
const DASH_CACHE_VERSION_KEY = 'dash-cache-version';

function dashCache_() {
  try { return CacheService.getScriptCache(); } catch (err) { return null; }
}

function dashCacheVersion_(cache) {
  let version = cache.get(DASH_CACHE_VERSION_KEY);
  if (!version) {
    version = Utilities.getUuid().slice(0, 8);
    cache.put(DASH_CACHE_VERSION_KEY, version, 21600);
  }
  return version;
}

function invalidateDashboardCache_() {
  const cache = dashCache_();
  if (!cache) return;
  try { cache.put(DASH_CACHE_VERSION_KEY, Utilities.getUuid().slice(0, 8), 21600); } catch (err) {}
}

function dashCacheKey_(version, name) { return 'dash:' + version + ':' + name; }

function dashCacheGet_(name, version) {
  const cache = dashCache_();
  if (!cache) return null;
  version = version || dashCacheVersion_(cache);
  const base = dashCacheKey_(version, name);
  const count = Number(cache.get(base + ':n') || 0);
  if (!count) return null;
  const keys = [];
  for (let i = 0; i < count; i++) keys.push(base + ':' + i);
  const parts = cache.getAll(keys);
  let encoded = '';
  for (let i = 0; i < count; i++) {
    const part = parts[base + ':' + i];
    if (!part) return null;
    encoded += part;
  }
  const gz = Utilities.newBlob(Utilities.base64Decode(encoded), 'application/x-gzip');
  return JSON.parse(Utilities.ungzip(gz).getDataAsString('UTF-8'));
}

function dashCachePut_(name, value, version) {
  const cache = dashCache_();
  if (!cache) return false;
  version = version || dashCacheVersion_(cache);
  const gz = Utilities.gzip(Utilities.newBlob(JSON.stringify(value), 'application/json'));
  const encoded = Utilities.base64Encode(gz.getBytes());
  const count = Math.ceil(encoded.length / DASH_CACHE_CHUNK_CHARS);
  if (count > DASH_CACHE_MAX_CHUNKS) { Logger.log('[dash_cache] skipped ' + name + ': too large'); return false; }
  const base = dashCacheKey_(version, name);
  const map = {};
  for (let i = 0; i < count; i++) map[base + ':' + i] = encoded.slice(i * DASH_CACHE_CHUNK_CHARS, (i + 1) * DASH_CACHE_CHUNK_CHARS);
  cache.putAll(map, DASH_CACHE_TTL_SECONDS);
  cache.put(base + ':n', String(count), DASH_CACHE_TTL_SECONDS);
  return true;
}

// يقرأ من النسخة الجاهزة، وإلا يقرأ من الشيت ويحفظ النتيجة. الإصدار يُلتقط قبل
// القراءة، فلو حصل تعديل أثناءها لا تُحفظ نسخة قديمة تحت الإصدار الجديد.
function cachedDashboardRead_(name, fresh, reader) {
  const cache = dashCache_();
  const version = cache ? dashCacheVersion_(cache) : '';
  if (cache && !fresh) {
    try { const hit = dashCacheGet_(name, version); if (hit !== null) return hit; } catch (err) { Logger.log('[dash_cache] read ' + name + ': ' + err); }
  }
  const value = reader();
  if (cache) { try { dashCachePut_(name, value, version); } catch (err) { Logger.log('[dash_cache] write ' + name + ': ' + err); } }
  return value;
}

// يُشغَّل كل 5 دقائق ليبقى الكاش جاهزًا فلا ينتظر أي مستخدم قراءة الشيت.
function warmDashboardCache() {
  const profile = { spreadsheet_open_ms: 0, datasets: [] };
  cachedDashboardRead_('home_bundle', true, function() { return readDashboardHomeBundle_(profile); });
  Logger.log('[dash_cache] warmed ' + JSON.stringify(profile));
}

// شغّليها مرة واحدة يدويًا من محرر Apps Script لتفعيل التسخين التلقائي.
function installDashboardCacheWarmer() {
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (trigger.getHandlerFunction() === 'warmDashboardCache') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('warmDashboardCache').timeBased().everyMinutes(5).create();
  warmDashboardCache();
}

function timedDashboardOperation_(profile, name, operation) {
  const startedAt = new Date().getTime();
  const result = operation();
  const elapsed = new Date().getTime() - startedAt;
  const rows = Array.isArray(result) ? result.length : (result && Array.isArray(result.rows) ? result.rows.length : (result && Array.isArray(result.tasks) ? result.tasks.length : 0));
  profile.datasets.push({ name: name, duration_ms: elapsed, rows_returned: rows });
  return result;
}

function saveWeeklyPendingSnapshot_(payload) {
  const weekStart = String(payload.week_start || '').trim();
  const pendingCount = Number(payload.pending_count);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart) || !isFinite(pendingCount) || pendingCount < 0 || Math.floor(pendingCount) !== pendingCount) {
    throw new Error('Invalid weekly pending snapshot');
  }
  const weekDate = new Date(weekStart + 'T12:00:00Z');
  if (isNaN(weekDate.getTime()) || Utilities.formatDate(weekDate, 'UTC', 'yyyy-MM-dd') !== weekStart) {
    throw new Error('Invalid week start date');
  }
  const previousDate = new Date(weekDate.getTime() - 7 * 24 * 60 * 60 * 1000);
  const previousWeekStart = Utilities.formatDate(previousDate, 'UTC', 'yyyy-MM-dd');
  const prefix = 'PMO_PENDING_COUNT_WEEK_';
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const props = PropertiesService.getScriptProperties();
    const trackingStart = props.getProperty('PMO_PENDING_TRACKING_START');
    if (!trackingStart) props.setProperty('PMO_PENDING_TRACKING_START', weekStart);
    const previousRaw = props.getProperty(prefix + previousWeekStart);
    const previousCount = previousRaw === null ? null : Number(previousRaw);
    const canCompare = weekStart > String(trackingStart || weekStart) && Number.isFinite(previousCount);
    props.setProperty(prefix + weekStart, String(pendingCount));
    return {
      ok: true,
      week_start: weekStart,
      pending_count: pendingCount,
      previous_week_start: previousWeekStart,
      previous_count: canCompare ? previousCount : null,
      delta: canCompare ? pendingCount - previousCount : null
    };
  } finally {
    lock.releaseLock();
  }
}

// أي إجراء غير هذه القراءات قد يغيّر بيانات اللوحة، فيُلغى بعده الكاش.
const DASHBOARD_READ_ONLY_ACTIONS = ['auth_login', 'auth_session', 'data_sync', 'dashboard_home', 'dashboard_section',
  'get_event_sites', 'get_content_matrix', 'get_content_item_details', 'get_guest_journeys', 'get_guest_journey_details',
  'get_assets_gifts', 'get_asset_gift_details', 'supervisor_draft_preview', 'task_assignment_preview', 'code_migration_report',
  'weekly_pending_snapshot', 'slack_test', 'task_file_download', 'rp_bootstrap'];

function doPost(e) {
  const output = doPostRouter_(e);
  try {
    const action = String((parseBody_(e) || {}).action || '');
    if (action && DASHBOARD_READ_ONLY_ACTIONS.indexOf(action) === -1 && action.indexOf('inquiry_') !== 0) invalidateDashboardCache_();
  } catch (ignored) {}
  return output;
}

function doPostRouter_(e) {
  try {
    const payload = parseBody_(e);
    if (payload.action === 'auth_login') {
      const startedAt = new Date().getTime();
      const authSpreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
      const user = authenticateUser_(payload, authSpreadsheet);
      const authenticatedAt = new Date().getTime();
      const session = createSession_(user);
      const sessionAt = new Date().getTime();
      appendAuditLog_({ action: 'auth_login', status: 'success', updated_by: user.display_name || user.username }, authSpreadsheet);
      const finishedAt = new Date().getTime();
      const authProfile = {
        authenticate_ms: authenticatedAt - startedAt,
        session_ms: sessionAt - authenticatedAt,
        audit_ms: finishedAt - sessionAt,
        total_ms: finishedAt - startedAt
      };
      const loginBody = { ok: true, user: safeUser_(user), session_token: session.token, expires_at: session.expires_at, auth_meta: authProfile };
      // إذا كانت نسخة الرئيسية جاهزة، نرسلها مع الدخول فتظهر اللوحة دون طلب ثانٍ.
      if (payload.include_home === 'cached') {
        try { const home = buildDashboardHomeData_(safeUser_(user), { cacheOnly: true }); if (home) loginBody.home = home; } catch (err) { Logger.log('[dash_cache] login home skipped: ' + err); }
      }
      return json_(loginBody);
    }

    // Inquiry module owns its optimized session/profile context and still calls
    // the same authoritative requireSession_ implementation.
    if (String(payload.action || '').indexOf('inquiry_') === 0) {
      return json_(handleAuthenticatedInquiryAction_(payload));
    }

    const authStartedAt = new Date().getTime();
    const authProfile = { cache_hit: false };
    const session = requireSession_(payload, authProfile);
    authProfile.duration_ms = new Date().getTime() - authStartedAt;

    // Lightweight authoritative bootstrap: refreshes user roles from the access
    // matrix without loading dashboard data or exposing it before auth resolves.
    if (payload.action === 'auth_session') {
      const sessionBody = { ok: true, api_version: '2026-09-auth-session-v2', user: safeUser_(session), auth_meta: authProfile };
      if (payload.include_home === 'cached') {
        try { const home = buildDashboardHomeData_(session, { cacheOnly: true }); if (home) sessionBody.home = home; } catch (err) { Logger.log('[dash_cache] session home skipped: ' + err); }
      }
      return json_(sessionBody);
    }

    if (payload.action === 'weekly_pending_snapshot') {
      return json_(saveWeeklyPendingSnapshot_(payload));
    }

    if (payload.action === 'data_sync') {
      requireExecutiveBoardRequestAccess_(session, payload);
      return json_(buildDashboardData_(session));
    }

    if (payload.action === 'dashboard_home') {
      requireExecutiveBoardRequestAccess_(session, payload);
      return json_(buildDashboardHomeData_(session, { fresh: payload.fresh === true }));
    }

    if (payload.action === 'dashboard_section') {
      return json_(buildDashboardSectionData_(session, payload.page_id, payload.datasets, payload.fresh === true));
    }

    if (String(payload.page_id || payload.page || payload.target_page || '').trim() === 'executiveBoard') {
      requireExecutiveBoardAccess_(session);
    }

    if (payload.action === 'get_event_sites') {
      requireFieldExperiencePermission_(session, 'read');
      return json_({ ok: true, event_sites: scopeEndpointRows_(getEventSitesData_(), session), permissions: getFieldExperiencePermissions_(session) });
    }

    if (payload.action === 'get_content_matrix') {
      requireContentMatrixPermission_(session, 'read');
      return json_(contentMatrixResponse_('تم تحميل مصفوفة المحتوى', { items: scopeEndpointRows_(getContentMatrixData_(), session), event_sites: scopeEndpointRows_(getEventSiteLinkOptions_(), session), permissions: getContentMatrixPermissions_(session), review_statuses: getContentMatrixReviewStatuses_(), approval_statuses: getContentMatrixApprovalStatuses_() }));
    }

    if (payload.action === 'get_content_item_details') {
      requireContentMatrixPermission_(session, 'read');
      const contentDetails = getContentItemDetails_(payload);
      return json_(contentMatrixResponse_('تم تحميل تفاصيل المحتوى', contentDetails));
    }

    if (payload.action === 'create_content_item') {
      requireContentMatrixPermission_(session, 'create');
      requirePayloadPathAccess_(session, payload);
      const item = createContentItem_(withActor_(payload, session), session);
      return json_(contentMatrixResponse_('تم إنشاء مادة المحتوى', { item: item, items: scopeEndpointRows_(getContentMatrixData_(), session) }));
    }

    if (payload.action === 'update_content_item') {
      requireContentMatrixPermission_(session, 'update');
      const item = updateContentItem_(withActor_(payload, session), session);
      return json_(contentMatrixResponse_('تم تحديث مادة المحتوى', { item: item, items: scopeEndpointRows_(getContentMatrixData_(), session) }));
    }

    if (payload.action === 'delete_content_item') {
      requireContentMatrixPermission_(session, 'delete');
      const item = deleteContentItem_(withActor_(payload, session), session);
      return json_(contentMatrixResponse_('تم حذف مادة المحتوى حذفًا ناعمًا', { item: item, items: scopeEndpointRows_(getContentMatrixData_(), session) }));
    }

    if (payload.action === 'get_guest_journeys') {
      requireGuestJourneyPermission_(session, 'read');
      return json_(guestJourneyResponse_('تم تحميل رحلات الضيوف', { items: scopeEndpointRows_(getGuestJourneysData_(), session), event_sites: scopeEndpointRows_(getEventSiteLinkOptions_(), session), permissions: getGuestJourneyPermissions_(session), statuses: getGuestJourneyStatusLists_() }));
    }
    if (payload.action === 'get_guest_journey_details') {
      requireGuestJourneyPermission_(session, 'read');
      const journeyDetails = getGuestJourneyDetails_(payload);
      return json_(guestJourneyResponse_('تم تحميل تفاصيل رحلة الضيف', journeyDetails));
    }
    if (payload.action === 'create_guest_journey') {
      requireGuestJourneyPermission_(session, 'create');
      requirePayloadPathAccess_(session, payload);
      const journey = createGuestJourney_(withActor_(payload, session), session);
      return json_(guestJourneyResponse_('تم إنشاء رحلة الضيف', { item: journey, items: scopeEndpointRows_(getGuestJourneysData_(), session), event_sites: scopeEndpointRows_(getEventSiteLinkOptions_(), session) }));
    }
    if (payload.action === 'update_guest_journey') {
      requireGuestJourneyPermission_(session, 'update');
      const journey = updateGuestJourney_(withActor_(payload, session), session);
      return json_(guestJourneyResponse_('تم تحديث رحلة الضيف', { item: journey, items: scopeEndpointRows_(getGuestJourneysData_(), session), event_sites: scopeEndpointRows_(getEventSiteLinkOptions_(), session) }));
    }
    if (payload.action === 'delete_guest_journey') {
      requireGuestJourneyPermission_(session, 'delete');
      const journey = deleteGuestJourney_(withActor_(payload, session), session);
      return json_(guestJourneyResponse_('تم حذف رحلة الضيف حذفًا ناعمًا', { item: journey, items: scopeEndpointRows_(getGuestJourneysData_(), session), event_sites: scopeEndpointRows_(getEventSiteLinkOptions_(), session) }));
    }


    if (payload.action === 'get_assets_gifts') {
      requireAssetsGiftsPermission_(session, 'read');
      return json_(assetsGiftsResponse_('تم تحميل الأصول والهدايا', { items: scopeEndpointRows_(getAssetsGiftsData_(), session), event_sites: scopeEndpointRows_(getEventSiteLinkOptions_(), session), guest_journeys: scopeEndpointRows_(getGuestJourneyLinkOptions_(), session), permissions: getAssetsGiftsPermissions_(session), lists: getAssetsGiftsLists_() }));
    }
    if (payload.action === 'get_asset_gift_details') {
      requireAssetsGiftsPermission_(session, 'read');
      const assetDetails = getAssetGiftDetails_(payload);
      return json_(assetsGiftsResponse_('تم تحميل تفاصيل الأصل أو الهدية', assetDetails));
    }
    if (payload.action === 'create_asset_gift') {
      requireAssetsGiftsPermission_(session, 'create');
      requirePayloadPathAccess_(session, payload);
      const item = createAssetGift_(withActor_(payload, session), session);
      return json_(assetsGiftsResponse_('تم إنشاء عنصر الأصول والهدايا', { item: item, items: scopeEndpointRows_(getAssetsGiftsData_(), session) }));
    }
    if (payload.action === 'update_asset_gift') {
      requireAssetsGiftsPermission_(session, 'update');
      const item = updateAssetGift_(withActor_(payload, session), session);
      return json_(assetsGiftsResponse_('تم تحديث عنصر الأصول والهدايا', { item: item, items: scopeEndpointRows_(getAssetsGiftsData_(), session) }));
    }
    if (payload.action === 'delete_asset_gift') {
      requireAssetsGiftsPermission_(session, 'delete');
      const item = deleteAssetGift_(withActor_(payload, session), session);
      return json_(assetsGiftsResponse_('تم حذف عنصر الأصول والهدايا حذفًا ناعمًا', { item: item, items: scopeEndpointRows_(getAssetsGiftsData_(), session) }));
    }

    if (payload.action === 'create_event_site') {
      requireFieldExperiencePermission_(session, 'create');
      requirePayloadPathAccess_(session, payload);
      const site = createEventSite_(withActor_(payload, session), session);
      return json_({ ok: true, event_site: site, event_sites: scopeEndpointRows_(getEventSitesData_(), session) });
    }

    if (payload.action === 'update_event_site') {
      requireFieldExperiencePermission_(session, 'update');
      const site = updateEventSite_(withActor_(payload, session), session);
      return json_({ ok: true, event_site: site, event_sites: scopeEndpointRows_(getEventSitesData_(), session) });
    }

    if (payload.action === 'delete_event_site') {
      requireFieldExperiencePermission_(session, 'delete');
      const site = deleteEventSite_(withActor_(payload, session), session);
      return json_({ ok: true, event_site: site, event_sites: scopeEndpointRows_(getEventSitesData_(), session) });
    }

    if (payload.action === 'supervisor_draft_preview') {
      requireSupervisorDashboardAccess_(session);
      return json_(buildSupervisorDraftPreview_(session));
    }


    if (payload.action === 'project_master_ensure') {
      requireCanManageProjectConfig_(session);
      const result = ensureProjectGovernanceSheets_(withActor_(payload, session));
      return json_({ ok: true, message: 'Project governance sheets ensured', result: result, project_master: getProjectMasterRows_() });
    }

    if (payload.action === 'project_master_create') {
      requireCanManageProjectConfig_(session);
      const project = upsertProjectMaster_(withActor_(payload, session));
      return json_({ ok: true, message: 'Project Master saved; prefix remains pending until PMO approval', project: project });
    }

    if (payload.action === 'project_prefix_approve') {
      requireCanManageProjectConfig_(session);
      const project = approveProjectPrefix_(withActor_(payload, session));
      return json_({ ok: true, message: 'Project prefix approved; code generation enabled for this project only', project: project });
    }

    if (payload.action === 'generate_project_code') {
      requireCanManageProjectConfig_(session);
      const code = generateProjectCode_(withActor_(payload, session));
      return json_({ ok: true, message: 'Code generated from approved Project Master prefix', code: code });
    }

    if (payload.action === 'code_migration_report') {
      requireCanManageProjectConfig_(session);
      const report = buildCodeMigrationReport_(withActor_(payload, session));
      return json_({ ok: true, message: 'Code migration compatibility report created; no existing codes changed', report: report });
    }

    if (payload.action === 'slack_test') {
      requireCanManageUsers_(session);
      sendSlack_('اختبار ربط Slack مع لوحة KAG تم بنجاح.');
      appendAuditLog_({ action: 'slack_test', status: 'sent', updated_by: session.display_name || session.username });
      return json_({ ok: true, message: 'Slack test sent' });
    }

    if (payload.action === 'task_file_upload') {
      return json_({ ok: true, message: 'تم رفع الملف.', data: uploadTaskFile_(payload, session) });
    }
    if (payload.action === 'task_file_link_add') {
      return json_({ ok: true, message: 'تمت إضافة الرابط.', data: addTaskFileLink_(payload, session) });
    }
    if (payload.action === 'task_file_delete') {
      return json_({ ok: true, message: 'تم حذف الملف.', data: deleteTaskFile_(payload, session) });
    }
    if (payload.action === 'task_file_download') {
      return json_({ ok: true, data: downloadTaskFile_(payload, session) });
    }
    if (payload.action === 'rp_bootstrap') {
      return json_({ ok: true, data: rpBootstrap_(session) });
    }
    if (payload.action === 'task_file_pm_decision') {
      return json_({ ok: true, message: 'تم حفظ تعميد مدير المشروع.', data: decideTaskFilePm_(payload, session) });
    }
    if (payload.action === 'task_file_decision') {
      return json_({ ok: true, message: 'تم حفظ قرار الاعتماد.', data: decideTaskFiles_(payload, session) });
    }

    if (payload.action === 'update_amanah_follow_up_note') {
      const note = updateAmanahFollowUpNote_(payload, session);
      return json_({ ok: true, message: 'تم حفظ ملاحظة متابعة الأمانة.', data: note });
    }

    if (payload.action === 'escalate_overdue_task') {
      const item = escalateOverdueTask_(payload, session);
      return json_({ ok: true, message: 'تم تنفيذ التصعيد.', escalation: item });
    }

    if (payload.action === 'daily_update') {
      requireCanWriteEntity_(session, 'task');
      requirePayloadPathAccess_(session, payload);
      const actorPayload = withActor_(payload, session);
      appendAuditLog_(Object.assign({}, actorPayload, { operation: 'write', record: actorPayload.task || actorPayload.title || actorPayload.wbs_code || '', reference: actorPayload.reference || actorPayload.record_ref || actorPayload.evidence_link || '', result: 'success' }));
      notifyDailyUpdate_(actorPayload);
      return json_({ ok: true, message: 'Update logged and notification sent' });
    }

    if (payload.action === 'approval_request') {
      requireCanWriteEntity_(session, 'approval');
      requirePayloadPathAccess_(session, payload);
      const item = appendApproval_(withActor_(payload, session));
      return json_({ ok: true, message: 'Approval request logged', approval: item, approvals: scopeEndpointRows_(getApprovalRows_(), session) });
    }

    if (payload.action === 'approval_update') {
      requireCanApprove_(session);
      requireCanWriteEntity_(session, 'approval');
      const existingApproval = getApprovalRows_().find(function(item) { return String(item.approval_id || '') === String(payload.approval_id || payload.id || ''); });
      if (!existingApproval) throw new Error('Approval not found');
      requirePayloadPathAccess_(session, existingApproval);
      requirePayloadPathAccess_(session, Object.assign({}, existingApproval, payload));
      const item = updateApproval_(withActor_(payload, session));
      return json_({ ok: true, message: 'Approval updated', approval: item, approvals: scopeEndpointRows_(getApprovalRows_(), session) });
    }

    if (payload.action === 'task_assignment_preview') {
      requireCanManageUsers_(session);
      appendAuditLog_({ action: 'task_assignment_preview', operation: 'preview', status: 'success', result: 'preview_only_no_email', updated_by: session.display_name || session.username, record_ref: payload.wbs_code || payload.title || '' });
      return json_({ ok: true, message: 'Assignment preview only; no email sent' });
    }

    if (payload.action === 'task_assignment_confirm' || payload.action === 'task_assignment') {
      requireCanManageUsers_(session);
      requireCanWriteEntity_(session, 'assignment');
      requirePayloadPathAccess_(session, payload);
      if (payload.action === 'task_assignment') throw new Error('Preview and explicit confirmation required before sending assignment');
      const item = appendAssignment_(withActor_(payload, session));
      // Staging acceptance: no email or notification is sent from this action.
      return json_({ ok: true, message: 'Assignment logged; email not sent in staging', assignment: item });
    }

    if (payload.action === 'meeting_record') {
      requireCanEscalate_(session);
      requireCanWriteEntity_(session, 'escalation');
      requirePayloadPathAccess_(session, payload);
      const item = appendMeeting_(withActor_(payload, session));
      return json_({ ok: true, message: 'Meeting logged', meeting: item });
    }

    return json_({ ok: false, error: 'Unsupported action' });
  } catch (err) {
    return json_({ ok: false, success: false, message: publicError_(err), error: publicError_(err), data: null });
  }
}

function installKagTriggers() {
  removeKagTriggers_();
  ensureApprovalSheet_();
  ensureRegisterSheet_(KAG_CONFIG.approvalChainSheetName, getApprovalChainHeaders_());
  ensureRegisterSheet_(KAG_CONFIG.escalationChainSheetName, getEscalationChainHeaders_());
  ensureRegisterSheet_(KAG_CONFIG.riskGovernanceSheetName, getRiskGovernanceHeaders_());
  ensureUserAccessSheet_();
  ensureAssignmentSheet_();
  ensureRegisterSheet_(KAG_CONFIG.meetingsSheetName, getMeetingHeaders_());
  ensureRegisterSheet_(KAG_CONFIG.commitmentsSheetName, getCommitmentHeaders_());
  ensureRegisterSheet_(KAG_CONFIG.filesSheetName, getFileHeaders_());
  ensureP1Batch3Sheets_();

  ScriptApp.newTrigger('sendNoonUpdateRequest')
    .timeBased()
    .inTimezone(KAG_CONFIG.timezone)
    .everyDays(1)
    .atHour(12)
    .create();

  ScriptApp.newTrigger('sendEveningUpdateRequest')
    .timeBased()
    .inTimezone(KAG_CONFIG.timezone)
    .everyDays(1)
    .atHour(19)
    .create();

  ScriptApp.newTrigger('sendExecutiveEndOfDaySummary')
    .timeBased()
    .inTimezone(KAG_CONFIG.timezone)
    .everyDays(1)
    .atHour(19)
    .nearMinute(45)
    .create();

  ScriptApp.newTrigger('sendUrgentTaskNotifications')
    .timeBased()
    .inTimezone(KAG_CONFIG.timezone)
    .everyMinutes(5)
    .create();

  sendSlack_('تم تفعيل ربط لوحة KAG مع Slack وجدولة تذكيرات التحديث اليومية.');
}

function removeKagTriggers_() {
  const names = [
    'sendNoonUpdateRequest',
    'sendEveningUpdateRequest',
    'sendExecutiveEndOfDaySummary',
    'sendUrgentTaskNotifications'
  ];
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (names.indexOf(trigger.getHandlerFunction()) !== -1) {
      ScriptApp.deleteTrigger(trigger);
    }
  });
}

function sendNoonUpdateRequest() {
  if (!isWorkday_()) return;

  const mentions = getMentions_();
  const stale = getStaleTasks_();
  const text = [
    `تحديث منتصف اليوم مطلوب من ${mentions.munther} إلى ${mentions.bandar}`,
    `نسخة: ${mentions.pmo}`,
    '',
    'يرجى إرسال تحديث مختصر في هذه القناة على الصيغة التالية:',
    '- المسار / الملف:',
    '- تم إنجازه حتى الآن:',
    '- قيد التنفيذ:',
    '- المعوقات:',
    '- المطلوب دعمه أو اعتماده:',
    '- رابط الملف في الشيت أو Google Drive:',
    '',
    formatTaskList_('أبرز العناصر التي تحتاج متابعة اليوم', stale)
  ].join('\n');

  sendSlack_(text);
}

function sendEveningUpdateRequest() {
  if (!isWorkday_()) return;

  const mentions = getMentions_();
  const critical = getCriticalTasks_();
  const text = [
    `تحديث نهاية اليوم مطلوب من ${mentions.munther} إلى ${mentions.bandar}`,
    `نسخة: ${mentions.pmo}`,
    '',
    'يرجى إرسال ملخص نهاية اليوم:',
    '- المسار / الملف:',
    '- ما تم إنجازه اليوم:',
    '- ما لم يكتمل:',
    '- المعوقات المفتوحة:',
    '- المطلوب غدًا:',
    '- رابط آخر نسخة:',
    '',
    formatTaskList_('أبرز العناصر الحرجة في لوحة المتابعة', critical)
  ].join('\n');

  sendSlack_(text);
}

function sendExecutiveEndOfDaySummary() {
  if (!isWorkday_()) return;

  const mentions = getMentions_();
  const rows = getTaskRows_();
  const summary = buildExecutiveSummary_(rows);
  const text = [
    `ملخص نهاية اليوم للمدير العام للمشروع ${mentions.abdulaziz}`,
    `نسخة: ${mentions.pmo}`,
    '',
    summary,
    '',
    `رابط الشيت: https://docs.google.com/spreadsheets/d/${KAG_CONFIG.sheetId}/edit`
  ].join('\n');

  sendSlack_(text);
}

function notifyDailyUpdate_(payload) {
  const mentions = getMentions_();
  const text = [
    `تم تسجيل تحديث جديد في لوحة KAG`,
    `المهمة: ${payload.task || payload.title || '-'}`,
    `الحالة: ${payload.status || '-'}`,
    `نسبة الإنجاز: ${payload.percent_complete || payload.progress || '-'}`,
    `المعوقات: ${payload.blocker || payload.risk || '-'}`,
    `المحدث: ${payload.updated_by || '-'}`,
    `نسخة: ${mentions.pmo}`
  ].join('\n');

  sendSlack_(text);
}

function notifyApprovalRequest_(approval) {
  const mentions = getMentions_();
  const text = [
    `طلب اعتماد جديد في مركز الاعتمادات`,
    `رقم الاعتماد: ${approval.approval_id}`,
    `العنوان: ${approval.title || '-'}`,
    `النوع: ${approval.type || '-'}`,
    `الطالب: ${approval.requester || '-'}`,
    `المعتمد: ${approval.approver || '-'}`,
    `الاستحقاق: ${approval.due_date || '-'}`,
    `الحالة: ${approval.status || '-'}`,
    `نسخة: ${mentions.pmo}`
  ].join('\n');

  sendSlack_(text);
}

function notifyApprovalUpdate_(approval) {
  const mentions = getMentions_();
  const text = [
    `تم تحديث اعتماد في مركز الاعتمادات`,
    `رقم الاعتماد: ${approval.approval_id || '-'}`,
    `العنوان: ${approval.title || '-'}`,
    `الحالة الحالية: ${approval.status || '-'}`,
    `المعتمد: ${approval.approver || '-'}`,
    `نسخة: ${mentions.pmo}`
  ].join('\n');

  sendSlack_(text);
}

function notifyAssignment_(assignment) {
  const mentions = getMentions_();
  const text = [
    `تكليف جديد من PMO`,
    `رقم التكليف: ${assignment.assignment_id}`,
    `المهمة: ${assignment.title || '-'}`,
    `المسؤول: ${assignment.owner || '-'}`,
    `البريد: ${assignment.email || '-'}`,
    `الأولوية: ${assignment.priority || '-'}`,
    `الاستحقاق: ${assignment.due_date || '-'}`,
    `نسخة: ${mentions.pmo}`
  ].join('\n');

  sendSlack_(text);
}

function isTestOrSyntheticRecord_(row) {
  const source = String(row.source || '').trim().toLowerCase();
  const recordType = String(row.record_type || '').trim().toLowerCase();
  const isTestFlag = String(row.is_test || '').trim().toUpperCase();
  if (isTestFlag === 'TRUE') return true;
  if (['mock', 'sample', 'demo', 'fallback'].indexOf(source) !== -1) return true;
  if (recordType === 'test') return true;
  if (row._source && row._source !== 'google_sheets') return true;
  const title = String(row.title || row.name || row.task || row.approval_title || row.meeting_title || row.commitment || '').toLowerCase();
  const exact = title.indexOf('test atheer') !== -1 || title.indexOf('تيست اخسر') !== -1;
  const testToken = /(^|[^a-z0-9])test([^a-z0-9]|$)/i.test(title);
  return exact || testToken;
}

function getTaskHeaders_(ss) {
  return readOfficialWbsTasks_(ss || SpreadsheetApp.openById(SPREADSHEET_ID)).headers;
}

function getTaskRows_(ss) {
  return readOfficialWbsTasks_(ss || SpreadsheetApp.openById(SPREADSHEET_ID)).rows;
}

function readOfficialWbsTasks_(ss) {
  ss = ss || SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = findTaskSheet_(ss);
  const dataRange = sheet.getDataRange();
  const values = dataRange.getValues();
  const headers = values.length ? values[0].map(function(h) { return normalizeHeader_(h); }) : [];
  const progressColumn = headers.findIndex(function(header) {
    return WBS_FIELD_ALIASES.progress.map(normalizeHeader_).indexOf(header) !== -1;
  });
  // Formatting is relevant only to progress. Reading it for the full WBS tripled
  // transferred cells and delayed every data_sync response.
  const progressRange = progressColumn !== -1 && values.length ? sheet.getRange(1, progressColumn + 1, values.length, 1) : null;
  const progressDisplayValues = progressRange ? progressRange.getDisplayValues() : [];
  const progressNumberFormats = progressRange ? progressRange.getNumberFormats() : [];
  const diagnostics = {
    spreadsheet_id: SPREADSHEET_ID,
    sheet_name: sheet.getName(),
    raw_row_count: Math.max(values.length - 1, 0),
    non_empty_row_count: 0,
    valid_task_count: 0,
    excluded_row_count: 0,
    exclusion_reasons: {},
    first_10_task_codes: [],
    last_10_task_codes: [],
    payload_task_total: 0,
    home_task_total: 0,
    sheet_read_calls: progressRange ? 3 : 1,
    cells_read: values.length * Math.max(headers.length, 1) + (progressRange ? values.length * 2 : 0),
    cells_read_before_optimization: values.length * Math.max(headers.length, 1) * 3
  };
  if (values.length < 2) {
    logDataSyncDiagnostics_(diagnostics);
    return { rows: [], headers: headers, diagnostics: diagnostics };
  }
  const rows = [];
  values.slice(1).forEach(function(row, index) {
    const rowNumber = index + 2;
    const nonEmpty = row.some(function(cell) { return String(cell || '').trim() !== ''; });
    if (!nonEmpty) return;
    diagnostics.non_empty_row_count++;
    const item = {};
    headers.forEach(function(header, col) {
      item[header || ('col_' + (col + 1))] = normalizeCell_(row[col]);
    });
    if (progressColumn !== -1) {
      const progressHeader = headers[progressColumn] || ('col_' + (progressColumn + 1));
      const progress = normalizeTaskProgress_(row[progressColumn], progressDisplayValues[index + 1][0], progressNumberFormats[index + 1][0]);
      // API contract: task progress is nullable percentage points (0..100), never a 0..1 fraction.
      item[progressHeader] = progress.value;
      item.progress_display = progress.display;
      item._progress = progress;
    }
    item.row_number = rowNumber;
    item._source = 'google_sheets';
    item._sheet_name = sheet.getName();
    const type = normalizeTaskType_(getField_(item, WBS_FIELD_ALIASES.type));
    const code = String(getField_(item, WBS_FIELD_ALIASES.taskId) || '').trim();
    const name = String(getField_(item, WBS_FIELD_ALIASES.taskName) || '').trim();
    let reason = '';
    if (!name && !code) reason = 'missing_task_code_and_name';
    else if (type === 'Milestone') reason = 'milestone_not_task';
    if (reason) {
      diagnostics.excluded_row_count++;
      diagnostics.exclusion_reasons[reason] = (diagnostics.exclusion_reasons[reason] || 0) + 1;
      return;
    }
    rows.push(item);
  });
  diagnostics.valid_task_count = rows.length;
  diagnostics.payload_task_total = rows.length;
  diagnostics.home_task_total = rows.length;
  const codes = rows.map(function(item) { return String(getField_(item, WBS_FIELD_ALIASES.taskId) || item.row_number || '').trim(); });
  diagnostics.first_10_task_codes = codes.slice(0, 10);
  diagnostics.last_10_task_codes = codes.slice(Math.max(codes.length - 10, 0));
  const duplicateCodes = {};
  codes.filter(Boolean).forEach(function(code) { duplicateCodes[code] = (duplicateCodes[code] || 0) + 1; });
  const duplicateCodeCount = Object.keys(duplicateCodes).filter(function(code) { return duplicateCodes[code] > 1; }).length;
  if (duplicateCodeCount) Logger.log('[data_quality] duplicate task codes detected: ' + duplicateCodeCount + ' (details available in Data Quality Center)');
  validateUnifiedPipeline_(diagnostics, rows.length);
  logDataSyncDiagnostics_(diagnostics);
  return { rows: rows, headers: headers, diagnostics: diagnostics };
}

function normalizeArabicDigits_(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/[٠-٩]/g, function(d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
    .replace(/[۰-۹]/g, function(d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); });
}

function parseProgressNumber_(value) {
  const text = normalizeArabicDigits_(value).replace(/[٪%]/g, '').replace(/\s+/g, '').replace(/٫/g, '.').replace(/,/g, '.');
  if (!text) return null;
  const number = Number(text);
  return isFinite(number) ? number : null;
}

function isPercentageNumberFormat_(numberFormat) {
  const format = String(numberFormat || '');
  let quoted = false;
  for (let index = 0; index < format.length; index++) {
    const character = format.charAt(index);
    if (character === '"') quoted = !quoted;
    if (character === '\\') { index++; continue; }
    if (!quoted && character === '%') return true;
  }
  return false;
}

function normalizeProgressDisplay_(displayValue, value) {
  if (value === null) return '—';
  let display = normalizeArabicDigits_(displayValue)
    .replace(/٫/g, '.')
    .replace(/,/g, '.')
    .replace(/\s+/g, '')
    .replace(/٪/g, '%');
  const displayedNumber = parseProgressNumber_(display);
  // Use Sheets' displayed precision only when it still represents the normalized value.
  if (displayedNumber !== null && Math.abs(displayedNumber - value) < 1e-9) {
    display = display.replace(/[%]+$/g, '') + '%';
    return display;
  }
  return String(Math.round(value * 10000000000) / 10000000000) + '%';
}

function normalizeTaskProgress_(rawValue, displayValue, numberFormat) {
  const rawNumber = typeof rawValue === 'number' ? rawValue : parseProgressNumber_(rawValue);
  const format = String(numberFormat || '');
  const displayed = String(displayValue === null || displayValue === undefined ? '' : displayValue).trim();
  const isPercentFormatted = isPercentageNumberFormat_(format);
  const isPercentText = /[٪%]/.test(normalizeArabicDigits_(rawValue));
  let value = null;
  let scale = 'percent_points';
  if (rawNumber !== null) {
    if (isPercentFormatted && typeof rawValue === 'number') {
      value = rawNumber * 100;
      scale = 'fraction';
    } else {
      value = rawNumber;
      scale = isPercentText ? 'percent_text' : 'percent_points';
    }
  }
  if (value !== null && (value < 0 || value > 100)) value = null;
  return {
    value: value,
    display: normalizeProgressDisplay_(displayed, value),
    unit: 'percent',
    scale: 'percent_points',
    source_scale: scale,
    raw_value: normalizeCell_(rawValue),
    display_value: displayed,
    number_format: format,
    valid: value !== null
  };
}

function normalizeTaskType_(value) {
  const raw = normalizeHeader_(value);
  if (!raw) return 'Task';
  if (['milestone', 'معلم', 'معلم_رئيسي'].indexOf(raw) !== -1) return 'Milestone';
  return 'Task';
}

function logDataSyncDiagnostics_(diagnostics) {
  Logger.log('[data_sync] Sheet: ' + diagnostics.sheet_name);
  Logger.log('[data_sync] Raw rows: ' + diagnostics.raw_row_count);
  Logger.log('[data_sync] Non-empty rows: ' + diagnostics.non_empty_row_count);
  Logger.log('[data_sync] Valid tasks: ' + diagnostics.valid_task_count);
  Logger.log('[data_sync] Excluded rows: ' + diagnostics.excluded_row_count);
  Logger.log('[data_sync] Sent rows: ' + diagnostics.payload_task_total);
}

function validateUnifiedPipeline_(diagnostics, payloadCount) {
  if (diagnostics.valid_task_count !== payloadCount || diagnostics.payload_task_total !== diagnostics.home_task_total) {
    throw new Error('Unified data pipeline mismatch: ' + JSON.stringify(diagnostics));
  }
}

function findTaskSheet_(ss) {
  const sheet = ss.getSheetByName(KAG_CONFIG.taskSheetName);
  if (!sheet) throw new Error('Required WBS sheet not found in Spreadsheet ID ' + SPREADSHEET_ID + ': ' + KAG_CONFIG.taskSheetName);
  return sheet;
}

function ensureApprovalSheet_() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = spreadsheet.getSheetByName(KAG_CONFIG.approvalsSheetName) || spreadsheet.insertSheet(KAG_CONFIG.approvalsSheetName);
  const headers = [
    'approval_id',
    'linked_wbs_code',
    'type',
    'title',
    'requester',
    'approver',
    'due_date',
    'status',
    'current_stage',
    'sla_hours',
    'escalation_level',
    'notes',
    'created_at',
    'updated_at',
    'reference_number',
    'owner',
    'follow_up_owner',
    'version',
    'comments_log',
    'sent_at',
    'resubmitted_at',
    'response_sla_hours',
    'response_due_at',
    'governance_stage',
    'client_final_approver',
    'evidence_link',
    'official_reference',
    'closed_at',
    'is_suggestion'
  ];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  } else {
    ensureSheetColumns_(sheet, headers);
  }
  return sheet;
}

function ensureAssignmentSheet_() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = spreadsheet.getSheetByName(KAG_CONFIG.assignmentsSheetName) || spreadsheet.insertSheet(KAG_CONFIG.assignmentsSheetName);
  const headers = [
    'assignment_id','wbs_code','title','path','owner','email','deliverable','priority','due_date','drive_link','email_body','status','details','assigned_by','email_sent_at','created_at','updated_at'
  ];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  } else {
    ensureSheetColumns_(sheet, headers);
  }
  return sheet;
}


function ensureP1Batch3Sheets_() {
  ensureRegisterSheet_(KAG_CONFIG.baselineSheetName, getBaselineHeaders_());
  ensureRegisterSheet_(KAG_CONFIG.raciSheetName, getRaciHeaders_());
  ensureRegisterSheet_(KAG_CONFIG.workloadSheetName, getWorkloadHeaders_());
  ensureRegisterSheet_(KAG_CONFIG.criticalPathSheetName, getCriticalPathHeaders_());
  ensureRegisterSheet_(KAG_CONFIG.dataQualitySheetName, getDataQualityHeaders_());
  appendAuditLog_({ action: 'p1_batch3_sheets_ensure', operation: 'verify', status: 'success', result: 'baseline_raci_workload_critical_path_data_quality_ready', updated_by: 'System' });
}

function getBaselineHeaders_() { return ['task_code','task_name','original_baseline_start','original_baseline_end','current_plan_start','current_plan_end','start_variance_days','end_variance_days','revision_number','modified_at','revision_reason','modified_by','approved_by','audit_status']; }
function getRaciHeaders_() { return ['task_code','task_name','responsible','accountable','consulted','informed','source','data_status']; }
function getWorkloadHeaders_() { return ['employee','email','task_count','overdue_task_count','critical_task_count','total_duration_days','workload_limit_days','alert','source']; }
function getCriticalPathHeaders_() { return ['task_code','task_name','duration_days','early_start','early_finish','late_start','late_finish','total_float','free_float','is_critical','predecessors','data_status']; }
function getDataQualityHeaders_() { return ['issue_key','issue_type','data_source','sheet_name','field_name','record_reference','row_number','description','severity','status','current_value','expected_rule','suggested_resolution','first_detected_at','last_seen_at','last_updated_at','occurrence_count','original_record_url']; }

function getEmployeeMasterRows_(ss) { return getExistingRegisterRows_(ss || SpreadsheetApp.openById(SPREADSHEET_ID), KAG_CONFIG.employeeMasterSheetName); }
function normKey_(value) { return String(value || '').trim().toLowerCase(); }

const WBS_STATUS_CHANGE_LOG_SHEET = 'WBS Status Change Log';

function isCompletedStatusValue_(value) {
  const text = String(value || '').trim();
  return /مكتمل|(^|[^a-z])(completed|complete|done)([^a-z]|$)/i.test(text);
}

// Simple onEdit trigger: records every single-cell status transition in WBS.
function onEdit(e) {
  // أي تعديل يدوي في الشيت يلغي النسخة الجاهزة للوحة.
  try { invalidateDashboardCache_(); } catch (ignored) {}
  if (!e || !e.range) return;
  const range = e.range;
  const sheet = range.getSheet();
  if (range.getNumRows() !== 1 || range.getNumColumns() !== 1 || range.getRow() < 2) return;
  const spreadsheet = e.source || sheet.getParent();
  const officialSheet = findTaskSheet_(spreadsheet);
  if (sheet.getSheetId() !== officialSheet.getSheetId()) return;

  const lastColumn = sheet.getLastColumn();
  if (!lastColumn) return;
  const headers = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0].map(normalizeHeader_);
  const statusAliases = WBS_FIELD_ALIASES.status.map(normalizeHeader_);
  const statusColumn = headers.findIndex(function(header) { return statusAliases.indexOf(header) !== -1; }) + 1;
  if (!statusColumn || range.getColumn() !== statusColumn) return;

  const oldStatus = String(e.oldValue || '').trim();
  const newStatus = String(range.getDisplayValue() || '').trim();
  if (normalizeHeader_(oldStatus) === normalizeHeader_(newStatus)) return;

  const rowValues = sheet.getRange(range.getRow(), 1, 1, lastColumn).getValues()[0];
  const rowObject = {};
  headers.forEach(function(header, index) {
    if (header) rowObject[header] = normalizeCell_(rowValues[index]);
  });
  const code = taskCode_(rowObject);
  if (!code) return;

  const logSheet = spreadsheet.getSheetByName(WBS_STATUS_CHANGE_LOG_SHEET) ||
    spreadsheet.insertSheet(WBS_STATUS_CHANGE_LOG_SHEET);
  const logHeaders = ['changed_at', 'date', 'task_code', 'task_name', 'previous_status', 'new_status', 'editor', 'wbs_row'];
  if (logSheet.getLastRow() === 0) {
    logSheet.appendRow(logHeaders);
    logSheet.setFrozenRows(1);
  }
  const now = new Date();
  let editor = '';
  try { editor = Session.getActiveUser().getEmail() || ''; } catch (err) {}
  logSheet.appendRow([
    now,
    Utilities.formatDate(now, KAG_CONFIG.timezone, 'yyyy-MM-dd'),
    code,
    taskName_(rowObject),
    oldStatus,
    newStatus,
    editor,
    range.getRow()
  ]);
}

function getWbsStatusChangesToday_(spreadsheet, taskRows) {
  const logSheet = spreadsheet.getSheetByName(WBS_STATUS_CHANGE_LOG_SHEET);
  if (!logSheet) return { available: false, events: [] };
  const values = logSheet.getDataRange().getValues();
  if (values.length < 2) return { available: true, events: [] };

  const today = Utilities.formatDate(new Date(), KAG_CONFIG.timezone, 'yyyy-MM-dd');
  const latestTodayByCode = {};
  values.slice(1).forEach(function(row) {
    const changedAt = row[0];
    const dateValue = row[1] instanceof Date
      ? Utilities.formatDate(row[1], KAG_CONFIG.timezone, 'yyyy-MM-dd')
      : String(row[1] || '').trim();
    const code = String(row[2] || '').trim();
    if (!code || dateValue !== today) return;
    const changedAtValue = changedAt instanceof Date ? changedAt.getTime() : new Date(changedAt).getTime();
    const previous = latestTodayByCode[code];
    if (!previous || changedAtValue >= previous._timestamp) {
      latestTodayByCode[code] = {
        task_code: code,
        task_name: String(row[3] || ''),
        previous_status: String(row[4] || ''),
        new_status: String(row[5] || ''),
        changed_at: changedAt instanceof Date
          ? Utilities.formatDate(changedAt, KAG_CONFIG.timezone, 'HH:mm')
          : String(changedAt || ''),
        _timestamp: isNaN(changedAtValue) ? 0 : changedAtValue
      };
    }
  });

  const currentStatusByCode = {};
  (taskRows || []).forEach(function(task) {
    const code = taskCode_(task);
    if (code) currentStatusByCode[code] = isCompletedStatusValue_(taskField_(task, 'status'));
  });

  const events = Object.keys(latestTodayByCode)
    .map(function(code) { return latestTodayByCode[code]; })
    .filter(function(event) {
      return isCompletedStatusValue_(event.new_status) && currentStatusByCode[event.task_code] === true;
    })
    .sort(function(a, b) { return b._timestamp - a._timestamp; })
    .map(function(event) {
      return {
        task_code: event.task_code,
        task_name: event.task_name,
        changed_at: event.changed_at,
        previous_status: event.previous_status,
        new_status: event.new_status
      };
    });
  return { available: true, events: events };
}

function taskField_(row, field) { return getField_(row, WBS_FIELD_ALIASES[field] || []); }
function taskCode_(row) { return String(taskField_(row, 'taskId') || '').trim(); }
function taskName_(row) { return String(taskField_(row, 'taskName') || '').trim(); }
function taskOwner_(row) { return String(taskField_(row, 'owner') || '').trim(); }
function taskEnd_(row) { return parseDateKey_(taskField_(row, 'plannedEnd')); }
function taskStart_(row) { return parseDateKey_(taskField_(row, 'plannedStart')); }
function taskProgress_(row) { const n = Number(String(taskField_(row, 'progress') || '0').replace('%','')); return isNaN(n) ? 0 : n; }
function isCompleteTask_(row) { return taskProgress_(row) >= 100 || /مكتمل|completed|done/i.test(String(taskField_(row, 'status') || '')); }
function parseDateKey_(value) { if (!value) return ''; const d = new Date(value); if (isNaN(d.getTime())) return ''; return Utilities.formatDate(d, KAG_CONFIG.timezone, 'yyyy-MM-dd'); }
function dayNumber_(key) { return key ? Math.floor(new Date(key + 'T00:00:00Z').getTime() / 86400000) : null; }
function durationDays_(row) { const explicit = Number(taskField_(row, 'plannedDurationDays')); if (!isNaN(explicit) && explicit > 0) return explicit; const s = dayNumber_(taskStart_(row)), e = dayNumber_(taskEnd_(row)); return s !== null && e !== null ? Math.max(1, e - s + 1) : 0; }
function employeeByNameOrEmail_(employees) { const m = {}; employees.forEach(function(e) { ['name','employee_name','display_name','الاسم','اسم الموظف'].forEach(function(k){ if(e[k]) m[normKey_(e[k])] = e; }); ['email','البريد الإلكتروني','employee_email'].forEach(function(k){ if(e[k]) m[normKey_(e[k])] = e; }); }); return m; }
function employeeField_(e, names) { return getField_(e || {}, names); }
function findEmployee_(index, name, email) { return index[normKey_(email)] || index[normKey_(name)] || null; }

function buildBaselineManagement_(ss, rows) {
  const existing = getExistingRegisterRows_(ss, KAG_CONFIG.baselineSheetName);
  const byCode = {}; existing.forEach(function(r){ if(r.task_code) byCode[normKey_(r.task_code)] = r; });
  return rows.map(function(r){ const code=taskCode_(r), prev=byCode[normKey_(code)]||{}; const cs=taskStart_(r), ce=taskEnd_(r); const bs=prev.original_baseline_start || cs, be=prev.original_baseline_end || ce; const sv=(dayNumber_(cs)!==null&&dayNumber_(bs)!==null)?dayNumber_(cs)-dayNumber_(bs):''; const ev=(dayNumber_(ce)!==null&&dayNumber_(be)!==null)?dayNumber_(ce)-dayNumber_(be):''; return { task_code:code, task_name:taskName_(r), original_baseline_start:bs, original_baseline_end:be, current_plan_start:cs, current_plan_end:ce, start_variance_days:sv, end_variance_days:ev, revision_number:prev.revision_number||'0', modified_at:prev.modified_at||'', revision_reason:prev.revision_reason||'', modified_by:prev.modified_by||'', approved_by:prev.approved_by||'', audit_status:'original_baseline_locked' }; });
}

function buildRaciMatrix_(ss, rows, employees) {
  const idx=employeeByNameOrEmail_(employees); return rows.map(function(r){ const emp=findEmployee_(idx, taskOwner_(r), taskField_(r,'ownerEmail')); if(!emp) return {task_code:taskCode_(r),task_name:taskName_(r),responsible:'لا توجد بيانات كافية',accountable:'لا توجد بيانات كافية',consulted:'لا توجد بيانات كافية',informed:'لا توجد بيانات كافية',source:'Employee Master',data_status:'لا توجد بيانات كافية'}; return {task_code:taskCode_(r),task_name:taskName_(r),responsible:employeeField_(emp,['responsible','Responsible','R','name','employee_name','اسم الموظف'])||'لا توجد بيانات كافية',accountable:employeeField_(emp,['accountable','Accountable','A','manager','line_manager','المدير المباشر'])||'لا توجد بيانات كافية',consulted:employeeField_(emp,['consulted','Consulted','C','consulted_group','استشاري'])||'لا توجد بيانات كافية',informed:employeeField_(emp,['informed','Informed','I','informed_group','للعلم'])||'لا توجد بيانات كافية',source:'Employee Master',data_status:'ok'}; });
}

function buildEmployeeWorkload_(ss, rows, employees, criticalPath) {
  const idx=employeeByNameOrEmail_(employees), today=dayNumber_(Utilities.formatDate(new Date(), KAG_CONFIG.timezone, 'yyyy-MM-dd')), critical=criticalPath || buildCriticalPathAnalysis_(ss, rows); const crit={}; (critical.tasks||[]).forEach(function(t){ if(t.is_critical) crit[normKey_(t.task_code)]=true; }); const agg={}; rows.forEach(function(r){ const emp=findEmployee_(idx, taskOwner_(r), taskField_(r,'ownerEmail')); if(!emp) return; const key=employeeField_(emp,['email','البريد الإلكتروني','employee_email'])||employeeField_(emp,['name','employee_name','اسم الموظف']); if(!agg[key]) agg[key]={employee:employeeField_(emp,['name','employee_name','اسم الموظف'])||taskOwner_(r),email:employeeField_(emp,['email','البريد الإلكتروني','employee_email'])||'',task_count:0,overdue_task_count:0,critical_task_count:0,total_duration_days:0,workload_limit_days:Number(employeeField_(emp,['workload_limit_days','capacity_days','حد العبء'])||0)}; agg[key].task_count++; agg[key].total_duration_days+=durationDays_(r); if(!isCompleteTask_(r)&&dayNumber_(taskEnd_(r))!==null&&dayNumber_(taskEnd_(r))<today) agg[key].overdue_task_count++; if(crit[normKey_(taskCode_(r))]) agg[key].critical_task_count++; }); return Object.keys(agg).map(function(k){ const a=agg[k]; a.alert=a.workload_limit_days&&a.total_duration_days>a.workload_limit_days?'تجاوز الحد':'ضمن الحد'; a.source='Employee Master + WBS'; return a; });
}

function splitCriticalPathField_(value) {
  return String(value === null || value === undefined ? '' : value).split(/[,;،]/).map(function(v){ return v.trim(); }).filter(Boolean);
}

/*
 * CPM uses elapsed calendar-day offsets from project start (start = 0).  The
 * source sheet has no working-calendar definition, so this function must not
 * claim to calculate working days.  WBS order is deliberately never used.
 */
function buildCriticalPathAnalysis_(ss, rows) {
  const nodes={}, errors=[], warnings=[], duplicateCodes=[];
  (rows || []).forEach(function(row, index) {
    const code=taskCode_(row), name=taskName_(row), duration=durationDays_(row), rawDuration=taskField_(row,'plannedDurationDays');
    const startDay=dayNumber_(taskStart_(row)), endDay=dayNumber_(taskEnd_(row));
    if (!code) { errors.push({type:'missing_code',row:index+2,message:'صف بلا كود مهمة'}); return; }
    if (nodes[code]) { duplicateCodes.push(code); errors.push({type:'duplicate_code',task_code:code,message:'كود مكرر: '+code}); return; }
    if (rawDuration !== '' && rawDuration !== null && rawDuration !== undefined && (!Number.isFinite(Number(rawDuration)) || Number(rawDuration) <= 0)) { errors.push({type:'invalid_duration',task_code:code,message:'مدة مسجلة غير صالحة للمهمة '+code}); return; }
    if ((rawDuration === '' || rawDuration === null || rawDuration === undefined) && startDay !== null && endDay !== null && endDay < startDay) { errors.push({type:'invalid_duration',task_code:code,message:'تاريخ نهاية يسبق البداية للمهمة '+code}); return; }
    if (!Number.isFinite(duration) || duration <= 0) { errors.push({type:'invalid_duration',task_code:code,message:'مدة غير صالحة للمهمة '+code}); return; }
    nodes[code]={row:row,code:code,name:name||code,dur:duration,preds:[],succs:[],es:0};
  });

  Object.keys(nodes).forEach(function(code) {
    const node=nodes[code], predecessorCodes=splitCriticalPathField_(taskField_(node.row,'predecessor'));
    const types=splitCriticalPathField_(taskField_(node.row,'dependencyType')).map(function(v){return v.toUpperCase();});
    const lags=splitCriticalPathField_(taskField_(node.row,'lag'));
    if (!predecessorCodes.length) { node.data_status='independent'; return; }
    if (!types.length) { errors.push({type:'missing_relationship_type',task_code:code,message:'نوع العلاقة مفقود للمهمة '+code}); return; }
    if (types.length !== 1 && types.length !== predecessorCodes.length) { errors.push({type:'relationship_count_mismatch',task_code:code,message:'عدد أنواع العلاقات لا يطابق عدد السوابق: '+code}); return; }
    if (lags.length > 1 && lags.length !== predecessorCodes.length) { errors.push({type:'lag_count_mismatch',task_code:code,message:'عدد قيم Lag لا يطابق عدد السوابق: '+code}); return; }
    predecessorCodes.forEach(function(predecessorCode, i) {
      const predecessor=nodes[predecessorCode], type=types.length===1?types[0]:types[i];
      const rawLag=lags.length?(lags.length===1?lags[0]:lags[i]):'0', lag=Number(String(rawLag).replace(',','.'));
      if (!predecessor) { errors.push({type:'missing_reference',task_code:code,predecessor:predecessorCode,message:'مرجع غير موجود: '+predecessorCode+' → '+code}); return; }
      if (['FS','SS','FF','SF'].indexOf(type) === -1) { errors.push({type:'unsupported_relationship',task_code:code,message:'نوع علاقة غير مدعوم '+type+' للمهمة '+code}); return; }
      if (!Number.isFinite(lag)) { errors.push({type:'invalid_lag',task_code:code,message:'Lag غير صالح للمهمة '+code}); return; }
      /* Convert every relation to ES(successor) >= ES(predecessor) + weight. */
      const weight=type==='FS'?predecessor.dur+lag:type==='SS'?lag:type==='FF'?predecessor.dur+lag-node.dur:lag-node.dur;
      const edge={from:predecessorCode,to:code,type:type,lag:lag,weight:weight};
      node.preds.push(edge); predecessor.succs.push(edge);
    });
    node.data_status='linked';
  });

  const order=[], state={}, cycle=[];
  function visit(code, trail) {
    if (state[code]===1) { cycle.push(trail.concat([code]).join(' → ')); return; }
    if (state[code]===2) return;
    state[code]=1;
    nodes[code].preds.forEach(function(edge){ visit(edge.from,trail.concat([code])); });
    state[code]=2; order.push(code);
  }
  Object.keys(nodes).forEach(function(code){ visit(code,[]); });
  if (cycle.length) errors.push({type:'circular_dependency',message:'علاقة دائرية: '+cycle[0]});

  const baseResult={ok:false,reliable:false,message:'تعذر الحساب الموثوق',calendar_type:'calendar_days',offset_basis:'project_start_day_zero',calculation_scope:'full_unfiltered_network',errors:errors,warnings:warnings,missing_dependencies:errors.filter(function(e){return e.type==='missing_reference';}),circular_dependencies:cycle.length>0,duplicate_codes:duplicateCodes,tasks:[]};
  if (!Object.keys(nodes).length) { baseResult.message='لا توجد مهام ذات مدد صالحة'; return baseResult; }
  if (errors.length) return baseResult;

  order.forEach(function(code) {
    const node=nodes[code]; node.es=0;
    node.preds.forEach(function(edge){ node.es=Math.max(node.es,nodes[edge.from].es+edge.weight); });
    node.ef=node.es+node.dur;
  });
  const projectFinish=Math.max.apply(null,order.map(function(code){return nodes[code].ef;}));
  order.slice().reverse().forEach(function(code) {
    const node=nodes[code]; node.ls=projectFinish-node.dur;
    node.succs.forEach(function(edge){ node.ls=Math.min(node.ls,nodes[edge.to].ls-edge.weight); });
    node.lf=node.ls+node.dur;
    node.totalFloat=node.ls-node.es;
    node.freeFloat=node.succs.length?Math.min.apply(null,node.succs.map(function(edge){return nodes[edge.to].es-node.es-edge.weight;})):projectFinish-node.ef;
  });
  const criticalEdges=[];
  Object.keys(nodes).forEach(function(code){ nodes[code].succs.forEach(function(edge){if(nodes[edge.from].totalFloat===0&&nodes[edge.to].totalFloat===0&&nodes[edge.to].es===nodes[edge.from].es+edge.weight)criticalEdges.push(edge);}); });
  const criticalPaths=[];
  function walkCritical(code,path) {
    const next=criticalEdges.filter(function(edge){return edge.from===code;});
    if (!next.length) { if(nodes[code].ef===projectFinish) criticalPaths.push(path.concat([code])); return; }
    next.forEach(function(edge){walkCritical(edge.to,path.concat([code]));});
  }
  order.filter(function(code){return nodes[code].totalFloat===0&&!criticalEdges.some(function(edge){return edge.to===code;});}).forEach(function(code){walkCritical(code,[]);});
  const tasks=order.map(function(code){const n=nodes[code];return {task_code:code,task_name:n.name,duration_days:n.dur,early_start:n.es,early_finish:n.ef,late_start:n.ls,late_finish:n.lf,total_float:n.totalFloat,free_float:n.freeFloat,is_critical:n.totalFloat===0,predecessors:n.preds.map(function(e){return {task_code:e.from,type:e.type,lag:e.lag};}),data_status:n.data_status};});
  return {ok:true,reliable:true,message:'الحساب مكتمل',project_duration_days:projectFinish,critical_task_count:tasks.filter(function(t){return t.is_critical;}).length,critical_paths:criticalPaths,calendar_type:'calendar_days',offset_basis:'project_start_day_zero',calculation_scope:'full_unfiltered_network',errors:[],warnings:warnings,tasks:tasks};
}

function buildDataQualityCenter_(ss, rows, employees, criticalPath) {
  const detectedAt=new Date().toISOString(), sourceSheet=KAG_CONFIG.taskSheetName;
  const candidates=[], codes={}, names={}, taskCodes={}, employeeIndex=employeeByNameOrEmail_(employees);
  const severityLabels={critical:'حرج',high:'مرتفع',medium:'متوسط',low:'منخفض'};
  function add(type,row,field,description,severity,currentValue,rule,suggestion){
    const reference=row?(taskCode_(row)||('صف '+String(row.row_number||''))):'المصدر';
    candidates.push({issue_type:type,data_source:'Google Sheets',sheet_name:row&&row._sheet_name||sourceSheet,field_name:field||'',record_reference:reference,row_number:row&&row.row_number||'',description:description,severity:severityLabels[severity]||severityLabels.medium,status:'مفتوحة',current_value:String(currentValue===undefined?'':currentValue),expected_rule:rule||'',suggested_resolution:suggestion||'',first_detected_at:detectedAt,last_seen_at:detectedAt,detected_at:detectedAt,last_updated_at:detectedAt,occurrence_count:1,original_record_url:row&&row.row_number?'https://docs.google.com/spreadsheets/d/'+KAG_CONFIG.sheetId+'/edit#range=A'+row.row_number:''});
  }
  rows.forEach(function(r){ const code=taskCode_(r), name=taskName_(r); if(code){(codes[normKey_(code)]=codes[normKey_(code)]||[]).push(r);taskCodes[normKey_(code)]=true;} if(name)(names[normKey_(name)]=names[normKey_(name)]||[]).push(r); });
  Object.keys(codes).forEach(function(key){const group=codes[key];if(group.length>1)add('كود مكرر',group[0],'كود المهمة','الكود مستخدم في '+group.length+' صفوف.','critical',taskCode_(group[0]),'يجب أن يكون الكود فريدًا داخل الشيت.','مراجعة الصفوف المتكررة والإبقاء على مرجع واحد صحيح.');});
  Object.keys(names).forEach(function(key){const group=names[key];if(group.length>1)add('اسم مهمة مكرر',group[0],'اسم المهمة','الاسم مستخدم في '+group.length+' صفوف.','medium',taskName_(group[0]),'يجب ألا يتكرر اسم المهمة للسجل نفسه دون تمييز.','مراجعة الأسماء المتطابقة وتأكيد ما إذا كانت سجلات مستقلة.');});
  rows.forEach(function(r){
    const rawStart=taskField_(r,'plannedStart'), rawEnd=taskField_(r,'plannedEnd'), progressRaw=taskField_(r,'progress'), progress=Number(String(progressRaw).replace('%',''));
    if(!taskCode_(r)) add('حقل إلزامي مفقود',r,'كود المهمة','لا يوجد كود مرجعي للسجل.','critical','', 'كود المهمة حقل إلزامي وفريد.','إضافة كود رسمي فريد.');
    if(!taskName_(r)) add('حقل إلزامي مفقود',r,'اسم المهمة','اسم السجل مفقود.','high','', 'اسم المهمة حقل إلزامي.','إضافة الاسم من المصدر الرسمي.');
    if(!taskOwner_(r)) add('مسؤول غير محدد',r,'المسؤول','لم يُحدد مسؤول للسجل.','high','', 'كل سجل تشغيلي يجب أن يرتبط بمسؤول.','تحديد المسؤول المعتمد في WBS.');
    if(rawStart&&!parseDateKey_(rawStart)) add('تاريخ بداية غير صالح',r,'تاريخ البداية المخطط','تعذر تفسير تاريخ البداية.','high',rawStart,'تاريخ صالح وفق تنسيق الشيت.','تصحيح قيمة التاريخ في المصدر.');
    if(rawEnd&&!parseDateKey_(rawEnd)) add('تاريخ نهاية غير صالح',r,'تاريخ النهاية المخطط','تعذر تفسير تاريخ النهاية.','high',rawEnd,'تاريخ صالح وفق تنسيق الشيت.','تصحيح قيمة التاريخ في المصدر.');
    if(taskStart_(r)&&taskEnd_(r)&&dayNumber_(taskStart_(r))>dayNumber_(taskEnd_(r))) add('تاريخ نهاية أقدم من تاريخ البداية',r,'تاريخ النهاية المخطط','النهاية تسبق البداية.','critical',taskEnd_(r),'تاريخ النهاية يساوي أو يلي تاريخ البداية.','مراجعة تاريخي البداية والنهاية.');
    if(progressRaw!==''&&progressRaw!==null&&progressRaw!==undefined&&(isNaN(progress)||progress<0||progress>100)) add('نسبة إنجاز خارج النطاق',r,'نسبة الإنجاز','النسبة ليست بين 0 و100.','high',progressRaw,'نسبة الإنجاز رقم من 0 إلى 100.','تصحيح النسبة في المصدر.');
    if(isCompleteTask_(r)&&!taskField_(r,'actualEnd')) add('مهمة مكتملة دون تاريخ إغلاق',r,'تاريخ النهاية الفعلي','السجل مكتمل دون تاريخ نهاية فعلي.','high','', 'السجل المكتمل يتطلب تاريخ إغلاق فعلي.','إضافة تاريخ الإغلاق المعتمد.');
    String(taskField_(r,'predecessor')||'').split(/[,;،]/).map(function(x){return x.trim();}).filter(Boolean).forEach(function(p){if(!taskCodes[normKey_(p)])add('مرجع مفقود أو علاقة غير صالحة',r,'المهمة السابقة','المرجع '+p+' غير موجود.','critical',p,'كل اعتماد يجب أن يشير إلى كود موجود.','تصحيح المرجع أو إضافة السجل المرجعي.');});
    const email=taskField_(r,'ownerEmail'); if(email&&!findEmployee_(employeeIndex,taskOwner_(r),email)) add('مرجع مسؤول غير صالح',r,'البريد الإلكتروني للمسؤول','المسؤول غير مطابق لـ Employee Master.','critical',email,'المسؤول يجب أن يطابق سجل الموظفين الرسمي.','مراجعة البريد أو سجل الموظف.');
  });
  if(criticalPath&&criticalPath.circular_dependencies)add('مرجع مفقود أو علاقة غير صالحة',null,'المهمة السابقة','توجد حلقة دائرية في الاعتماديات.','critical','اعتمادية دائرية','شبكة الاعتماديات يجب أن تكون بلا حلقات.','تصحيح تسلسل الاعتماديات.');
  const issues=deduplicateDataQualityIssues_(candidates,getExistingRegisterRows_(ss,KAG_CONFIG.dataQualitySheetName));
  const openIssues=issues.filter(function(i){return i.status!=='تم الحل'&&i.status!=='مستبعدة بعد المراجعة';});
  return {issues:issues,summary:{issue_count:openIssues.length,critical_count:openIssues.filter(function(i){return i.severity==='حرج';}).length,warning_count:openIssues.filter(function(i){return i.severity!=='حرج';}).length,checked_record_count:rows.length,last_scan_at:detectedAt}};
}

function dataQualityIssueKey_(issue){return [issue.issue_type,issue.sheet_name||issue.data_source,issue.field_name,issue.record_reference].map(normKey_).join('|');}
function deduplicateDataQualityIssues_(candidates,stored){
  const existing={}; (stored||[]).forEach(function(r){const key=String(r.issue_key||dataQualityIssueKey_(r));if(key)existing[key]=r;});
  const unique={}; (candidates||[]).forEach(function(issue){const key=dataQualityIssueKey_(issue),prev=unique[key],history=existing[key]||{};if(prev){prev.occurrence_count++;prev.last_seen_at=issue.last_seen_at;return;} issue.issue_key=key;issue.first_detected_at=history.first_detected_at||history.detected_at||issue.first_detected_at;issue.status=history.status||issue.status;issue.last_updated_at=history.last_updated_at||history.updated_at||issue.last_updated_at;issue.occurrence_count=Number(history.occurrence_count||0)+1;unique[key]=issue;});
  Object.keys(existing).forEach(function(key){const old=existing[key];if(!unique[key]&&old.status&&old.status!=='تم الحل'&&old.status!=='مستبعدة بعد المراجعة')unique[key]=Object.assign({},old,{issue_key:key,occurrence_count:Number(old.occurrence_count||1)});});
  return Object.keys(unique).map(function(key){return unique[key];});
}

function getMeetingHeaders_() {
  return ['meeting_id', 'title', 'date', 'attendees', 'decisions', 'actions', 'path', 'linked_wbs_code', 'created_at', 'updated_at'];
}

function getApprovalChainHeaders_() {
  return ['step', 'stage', 'owner', 'role', 'sla', 'handoff_to', 'evidence_required'];
}

function getEscalationChainHeaders_() {
  return ['level', 'title', 'owner', 'trigger', 'sla', 'next_level', 'notification_channel'];
}


function getRiskGovernanceHeaders_() {
  return ['risk_id', 'title', 'category', 'probability', 'impact', 'severity', 'owner', 'treatment_plan', 'escalation_level', 'status', 'due_date', 'path', 'linked_wbs_code', 'updated_at'];
}

function getUserAccessHeaders_() {
  return [
    'username',
    'temporary_password',
    'password_hash',
    'salt',
    'display_name',
    'email',
    'role',
    'access_level',
    'path_scope',
    'allowed_pages',
    'can_approve',
    'can_escalate',
    'can_manage_users',
    'can_view_completion_evidence',
    'status',
    'must_change_password',
    'created_at',
    'updated_at',
    'can_edit_amanah_note',
    'can_approve_task_files',
    'hide_task_files',
    'is_client',
    'can_approve_internal_files',
    'notify_amanah_approvals',
    'title'
  ];
}

function ensureUserAccessSheet_(readContext, spreadsheet) {
  const sheet = ensureRegisterSheet_(KAG_CONFIG.usersSheetName, getUserAccessHeaders_(), spreadsheet);
  if (sheet.getLastRow() > 1) {
    const values = syncTaskEvidencePermissions_(sheet);
    if (readContext) readContext.values = values;
    return sheet;
  }
  const now = new Date();
  getDefaultUsers_().forEach(function(user) {
    sheet.appendRow([
      user.username,
      '',
      '',
      '',
      user.display_name,
      user.email || '',
      user.role,
      user.access_level,
      user.path_scope || '',
      user.allowed_pages,
      user.can_approve,
      user.can_escalate,
      user.can_manage_users,
      user.can_view_completion_evidence,
      'active',
      'TRUE',
      now,
      now,
      'FALSE',
      'FALSE',
      'FALSE',
      'FALSE',
      'FALSE',
      'FALSE',
      ''
    ]);
  });
  return sheet;
}

function syncTaskEvidencePermissions_(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return values;
  const headers = values[0].map(normalizeHeader_);
  const usernameColumn = headers.indexOf(normalizeHeader_('username'));
  const permissionColumn = headers.indexOf(normalizeHeader_('can_view_completion_evidence'));
  if (usernameColumn < 0 || permissionColumn < 0) throw new Error('User access matrix is missing evidence permission columns');
  const permissions = values.slice(1).map(function(row) {
    const username = String(row[usernameColumn] || '').trim().toLowerCase();
    return [TASK_EVIDENCE_ALLOWED_USERNAMES.indexOf(username) !== -1 ? 'TRUE' : 'FALSE'];
  });
  const changed = permissions.some(function(permission, index) {
    return String(values[index + 1][permissionColumn]).trim().toUpperCase() !== permission[0];
  });
  // Keep the permission policy authoritative, without rewriting unchanged cells on every login.
  if (changed) sheet.getRange(2, permissionColumn + 1, permissions.length, 1).setValues(permissions);
  permissions.forEach(function(permission, index) { values[index + 1][permissionColumn] = permission[0]; });
  return values;
}

function getDefaultUsers_() {
  const all = '*';
  const execPages = 'overview,executiveBoard,projectHealth,escalationHub,risksMgmt,approvals,decisions,analytics,fileControl';
  const pmPages = 'overview,tasks,phases,timeline,risksMgmt,decisions,approvals,assignments,actions,escalationHub,meetingsHub,pmoAssistant,projectHealth,commitmentsHub,smartReminders,fileControl,analytics';
  const eventPages = 'overview,tasks,phases,timeline,assignments,actions,escalationHub,meetingsHub,projectHealth,commitmentsHub,fileControl';
  const coordinatorPages = 'overview,tasks,phases,timeline,decisions,approvals,assignments,actions,escalationHub,meetingsHub,pmoAssistant,commitmentsHub,smartReminders,fileControl';
  const workstreamPages = 'overview,tasks,phases,timeline,approvals,assignments,meetingsHub,commitmentsHub,fileControl,actions';
  return [
    { username: 'abdulrahman.ceo', display_name: 'عبدالرحمن جار الله', email: '', role: 'الرئيس التنفيذي', access_level: 'executive', path_scope: 'all', allowed_pages: all, can_approve: 'TRUE', can_escalate: 'TRUE', can_manage_users: 'TRUE', can_view_completion_evidence: 'FALSE' },
    { username: 'atheer', display_name: 'أثير الثبيتي', email: '', role: 'admin', access_level: 'full', path_scope: 'all', allowed_pages: all, can_approve: 'TRUE', can_escalate: 'TRUE', can_manage_users: 'TRUE', can_view_completion_evidence: 'TRUE' },
    { username: 'ahmad.amoudi', display_name: 'أحمد العامودي', email: 'a.alamoudi@mayadeen.sa', role: 'PMO', access_level: 'full', path_scope: 'all', allowed_pages: all, can_approve: 'TRUE', can_escalate: 'TRUE', can_manage_users: 'TRUE', can_view_completion_evidence: 'TRUE' },
    { username: 'abdulaziz.obaid', display_name: 'عبدالعزيز العبيد', email: 'A.alobed@mayadeen.sa', role: 'مشرف عام داخلي', access_level: 'executive', path_scope: 'executive', allowed_pages: execPages, can_approve: 'TRUE', can_escalate: 'TRUE', can_manage_users: 'FALSE', can_view_completion_evidence: 'TRUE' },
    { username: 'abdullah.almarhoom', display_name: 'عبدالله المرحوم', email: '', role: 'مدير المشروع', access_level: 'manager', path_scope: 'all_delivery', allowed_pages: pmPages, can_approve: 'TRUE', can_escalate: 'TRUE', can_manage_users: 'FALSE' },
    { username: 'shahad.abdullah', display_name: 'شهد الخزيم', email: '', role: 'مدير الجودة والمخاطر', access_level: 'control', path_scope: 'quality_risk', allowed_pages: 'overview,risksMgmt,approvals,actions,escalationHub,projectHealth,analytics,fileControl,smartReminders', can_approve: 'TRUE', can_escalate: 'TRUE', can_manage_users: 'FALSE' },
    { username: 'mohammed.shalabi', display_name: 'محمد شلبي', email: '', role: 'مدير الحدث', access_level: 'event_manager', path_scope: 'field_event', allowed_pages: eventPages, can_approve: 'TRUE', can_escalate: 'TRUE', can_manage_users: 'FALSE' },
    { username: 'munther.alansari', display_name: 'منذر الأنصاري', email: 'm.alansari@mayadeen.sa', role: 'منسق المشروع', access_level: 'coordinator', path_scope: 'coordination', allowed_pages: coordinatorPages, can_approve: 'FALSE', can_escalate: 'TRUE', can_manage_users: 'FALSE', can_view_completion_evidence: 'TRUE' },
    { username: 'sara.alshahri', display_name: 'سارة الشهري', email: '', role: 'مدير الحساب والعلاقات الحكومية', access_level: 'government_account', path_scope: 'government', allowed_pages: 'overview,tasks,approvals,escalationHub,meetingsHub,commitmentsHub,fileControl,smartReminders', can_approve: 'FALSE', can_escalate: 'TRUE', can_manage_users: 'FALSE' },
    { username: 'nora.afif', display_name: 'نورة العفيف', email: '', role: 'مسار الضيافة', access_level: 'workstream', path_scope: 'hospitality', allowed_pages: workstreamPages, can_approve: 'FALSE', can_escalate: 'FALSE', can_manage_users: 'FALSE' },
    { username: 'majed.qasim', display_name: 'ماجد قاسم', email: '', role: 'مسار التشغيل', access_level: 'workstream', path_scope: 'operations', allowed_pages: workstreamPages, can_approve: 'FALSE', can_escalate: 'FALSE', can_manage_users: 'FALSE' },
    { username: 'najla.qadi', display_name: 'نجلاء القاضي', email: '', role: 'مسار تجربة الضيوف', access_level: 'workstream', path_scope: 'guest_experience', allowed_pages: workstreamPages, can_approve: 'FALSE', can_escalate: 'FALSE', can_manage_users: 'FALSE' },
    { username: 'ibrahim.almaghrabi', display_name: 'إبراهيم المغربي', email: '', role: 'مسار المحتوى', access_level: 'workstream', path_scope: 'content', allowed_pages: workstreamPages, can_approve: 'FALSE', can_escalate: 'FALSE', can_manage_users: 'FALSE' },
    { username: 'mohammed.imad', display_name: 'محمد عماد', email: '', role: 'مسار النقل واللوجستيات', access_level: 'workstream', path_scope: 'transport_logistics', allowed_pages: workstreamPages, can_approve: 'FALSE', can_escalate: 'FALSE', can_manage_users: 'FALSE' },
    { username: 'joseph.haddad', display_name: 'جوزيف حداد', email: '', role: 'مسار التنفيذ', access_level: 'workstream', path_scope: 'delivery', allowed_pages: workstreamPages, can_approve: 'FALSE', can_escalate: 'FALSE', can_manage_users: 'FALSE' },
    { username: 'abdullah.almarhoon', display_name: 'عبدالله المرحون', email: '', role: 'مسار البروتوكول والحشود', access_level: 'workstream', path_scope: 'protocol_crowd', allowed_pages: workstreamPages, can_approve: 'FALSE', can_escalate: 'FALSE', can_manage_users: 'FALSE' }
  ];
}

function authenticateUser_(payload, spreadsheet) {
  const username = String(payload.username || '').trim().toLowerCase();
  const password = String(payload.password || '');
  if (!username || !password) throw new Error('Missing credentials');
  const readContext = {};
  const sheet = ensureUserAccessSheet_(readContext, spreadsheet);
  const users = readRegisterRowsFromSheet_(sheet, KAG_CONFIG.usersSheetName, readContext.values);
  // Fresh request-local rows only; password validation never uses the user cache.
  const user = findActiveUser_(username, true, null, users);
  if (!user) throw new Error('Invalid credentials');
  const hash = String(user.password_hash || '');
  const salt = String(user.salt || '');
  const temporary = String(user.temporary_password || '');
  const ok = hash ? hashPassword_(password, salt) === hash : temporary && temporary === password;
  if (!ok) throw new Error('Invalid credentials');
  return safeUser_(user);
}

function findActiveUser_(username, bypassCache, profile, freshUsers) {
  const wanted = String(username || '').trim().toLowerCase();
  if (!wanted) return null;
  const cache = CacheService.getScriptCache();
  const cacheKey = 'active-user-v2:' + wanted;
  if (!bypassCache) {
    try {
      const cached = cache.get(cacheKey);
      if (cached) {
        const user = JSON.parse(cached);
        if (profile) profile.cache_hit = true;
        return user;
      }
    } catch (ignored) {
      // Cache is an optimization only. Authorization always falls back to Sheets.
      try { cache.remove(cacheKey); } catch (removeIgnored) {}
    }
  }
  const users = freshUsers || getRegisterRows_(KAG_CONFIG.usersSheetName, getUserAccessHeaders_());
  const user = users.find(function(item) {
    return String(item.username || '').trim().toLowerCase() === wanted && String(item.status || 'active').toLowerCase() === 'active';
  }) || null;
  // Cache is deliberately short-lived and scoped to the immutable username.
  // Sheets remains authoritative; login bypasses this cache and refreshes it.
  if (user) { try { cache.put(cacheKey, JSON.stringify(safeUser_(user)), 30); } catch (ignored) {} }
  if (profile) profile.cache_hit = false;
  return user;
}

function safeUser_(user) {
  return {
    username: user.username,
    display_name: user.display_name,
    email: user.email,
    role: user.role,
    access_level: user.access_level,
    path_scope: user.path_scope,
    allowed_pages: String(user.allowed_pages || '').split(',').map(function(x) { return x.trim(); }).filter(Boolean),
    can_approve: parseBool_(user.can_approve),
    can_escalate: parseBool_(user.can_escalate),
    can_manage_users: parseBool_(user.can_manage_users),
    can_view_completion_evidence: parseBool_(user.can_view_completion_evidence),
    can_edit_amanah_note: parseBool_(user.can_edit_amanah_note),
    can_approve_task_files: parseBool_(user.can_approve_task_files),
    hide_task_files: parseBool_(user.hide_task_files),
    is_client: parseBool_(user.is_client),
    can_approve_internal_files: parseBool_(user.can_approve_internal_files),
    must_change_password: parseBool_(user.must_change_password)
  };
}

function createSession_(user) {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const expiresAt = nowSeconds + KAG_CONFIG.sessionTtlSeconds;
  const payload = {
    sub: String(user.username || '').trim().toLowerCase(),
    iat: nowSeconds,
    exp: expiresAt,
    nonce: Utilities.getUuid()
  };
  const encodedPayload = base64EncodeJson_(payload);
  return {
    token: encodedPayload + '.' + signSession_(encodedPayload),
    expires_at: new Date(expiresAt * 1000).toISOString()
  };
}

function requireSession_(payload, profile) {
  const token = String(payload.session_token || payload.token || payload.auth_token || '').trim();
  if (!token) throw new Error('Unauthorized');
  const parts = token.split('.');
  if (parts.length !== 2) throw new Error('Unauthorized');
  if (signSession_(parts[0]) !== parts[1]) throw new Error('Unauthorized');
  const session = base64DecodeJson_(parts[0]);
  if (!session.sub || !session.exp || Number(session.exp) < Math.floor(Date.now() / 1000)) throw new Error('Session expired');
  const user = findActiveUser_(session.sub, false, profile);
  if (!user) throw new Error('Unauthorized');
  return safeUser_(user);
}

function requireCanApprove_(session) {
  if (hasFullAccess_(session) || session.can_approve) return;
  throw new Error('Forbidden: approval permission required');
}

function normalizeAllowedPages_(session) {
  const raw = Array.isArray(session.allowed_pages) ? session.allowed_pages.join(',') : String(session.allowed_pages || '');
  return raw.split(/[,،]/).map(function(page) { return String(page || '').trim(); }).filter(Boolean);
}

function requirePageAccess_(session, pageId) {
  if (pageId === 'executiveBoard') {
    requireExecutiveBoardAccess_(session);
    return;
  }
  // These are project-wide views. Page access remains an authorization concern;
  // authenticated users receive the same project dataset from data_sync.
  if (SHARED_PROJECT_PAGE_IDS.indexOf(pageId) !== -1) return;
  const pages = normalizeAllowedPages_(session);
  if (hasFullAccess_(session) || pages.indexOf('*') !== -1 || pages.indexOf(pageId) !== -1) return;
  throw new Error('Forbidden: page permission required for ' + pageId);
}

function isExecutiveBoardAllowedUser_(session) {
  const username = String((session && session.username) || '').trim().toLowerCase();
  return EXECUTIVE_BOARD_ALLOWED_USERNAMES.indexOf(username) !== -1;
}

function requireExecutiveBoardAccess_(session) {
  if (isExecutiveBoardAllowedUser_(session)) return;
  throw new Error(EXECUTIVE_BOARD_ACCESS_DENIED);
}

function requireExecutiveBoardRequestAccess_(session, payload) {
  const requestedPage = String((payload && (payload.page_id || payload.page || payload.target_page)) || '').trim();
  const requestedAction = String((payload && (payload.executive_action || payload.executiveBoardAction)) || '').trim();
  if (requestedPage === 'executiveBoard' || requestedAction) requireExecutiveBoardAccess_(session);
}

function requireCanWriteEntity_(session, entity) {
  const entityPages = {
    task: ['tasks', 'actions'],
    decision: ['decisions'],
    approval: ['approvals'],
    risk: ['risksMgmt'],
    escalation: ['escalationHub', 'escalationsCenter'],
    evidence: ['evidenceCenter', 'fileControl'],
    report: ['reportsGenerator', 'analytics', 'executiveBoard'],
    backup: ['importExportCenter'],
    assignment: ['assignments', 'tasks'],
    meeting: ['meetingsHub']
  };
  if (hasFullAccess_(session)) return;
  const pages = normalizeAllowedPages_(session);
  const allowed = entityPages[entity] || [];
  if (allowed.some(function(page) { return pages.indexOf(page) !== -1; })) return;
  if ((entity === 'approval' || entity === 'decision') && session.can_approve) return;
  if ((entity === 'risk' || entity === 'escalation') && session.can_escalate) return;
  throw new Error('Forbidden: write permission required for ' + entity);
}

function requireCanEscalate_(session) {
  if (hasFullAccess_(session) || session.can_escalate) return;
  throw new Error('Forbidden: escalation permission required');
}

function requireCanManageUsers_(session) {
  if (hasFullAccess_(session) || session.can_manage_users) return;
  throw new Error('Forbidden: PMO permission required');
}

function hasFullAccess_(session) {
  const username = String((session && session.username) || '').trim().toLowerCase();
  return REQUIRED_FULL_ACCESS_USERNAMES.indexOf(username) !== -1 || String((session && session.access_level) || '').toLowerCase() === 'full';
}

function withActor_(payload, session) {
  const actor = session.display_name || session.username || 'Authenticated User';
  const next = Object.assign({}, payload);
  next.updated_by = actor;
  next.actor_username = session.username || '';
  next.username = session.username || '';
  next.email = session.email || '';
  next.display_name = session.display_name || '';
  if (!next.requester) next.requester = actor;
  if (!next.assigned_by) next.assigned_by = actor;
  if (!next.attendees && payload.action === 'meeting_record') next.attendees = actor;
  delete next.session_token;
  delete next.token;
  delete next.auth_token;
  return next;
}

function base64EncodeJson_(value) {
  const bytes = Utilities.newBlob(JSON.stringify(value), 'application/json').getBytes();
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/g, '');
}

function base64DecodeJson_(value) {
  var padded = String(value || '');
  while (padded.length % 4) padded += '=';
  const bytes = Utilities.base64DecodeWebSafe(padded);
  return JSON.parse(Utilities.newBlob(bytes).getDataAsString('UTF-8'));
}

function signSession_(encodedPayload) {
  const bytes = Utilities.computeHmacSha256Signature(encodedPayload, getSessionSecret_(), Utilities.Charset.UTF_8);
  return bytesToHex_(bytes);
}

function getSessionSecret_() {
  const props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('SESSION_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + ':' + Utilities.getUuid() + ':' + Utilities.getUuid();
    props.setProperty('SESSION_SECRET', secret);
  }
  return secret;
}

function bytesToHex_(bytes) {
  return bytes.map(function(b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function publicError_(err) {
  const message = String((err && err.message) || err || 'Request failed');
  if (message.match(/Invalid credentials/i)) return 'Invalid credentials';
  if (message.match(/Unauthorized|Session expired|Forbidden/i)) return message;
  return message;
}

function hashPassword_(password, salt) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '::' + password, Utilities.Charset.UTF_8);
  return bytes.map(function(b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function parseBool_(value) {
  return String(value || '').toLowerCase() === 'true' || String(value || '') === '1' || String(value || '').toLowerCase() === 'yes';
}

function getUrgentTaskSheet_(ss) {
  ss = ss || SpreadsheetApp.openById(SPREADSHEET_ID);
  return ss.getSheetByName(KAG_CONFIG.urgentTasksSheetName);
}

function getUrgentTaskRows_(ss) {
  const sheet = getUrgentTaskSheet_(ss);
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(function(h) { return normalizeHeader_(h); });
  return values.slice(1).filter(function(row) {
    return row.some(function(cell) { return String(cell || '').trim() !== ''; });
  }).map(function(row, index) {
    const item = {};
    headers.forEach(function(header, col) {
      item[header || ('col_' + (col + 1))] = normalizeCell_(row[col]);
    });
    item.row_number = index + 2;
    return item;
  });
}

function sendUrgentTaskNotifications() {
  const sheet = getUrgentTaskSheet_();
  if (!sheet) return;
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return;
  const headers = values[0].map(function(h) { return normalizeHeader_(h); });
  const notifyCol = headers.indexOf(normalizeHeader_('إرسال الإشعار'));
  const emailCol = headers.indexOf(normalizeHeader_('البريد الإلكتروني'));
  if (notifyCol === -1 || emailCol === -1) return;

  requireSupportSender_();

  for (var r = 1; r < values.length; r++) {
    const notifyValue = String(values[r][notifyCol] || '').trim();
    if (notifyValue !== 'نعم') continue;
    const task = urgentTaskFromRow_(headers, values[r], r + 1);
    if (!task.email) continue;
    sendUrgentTaskEmail_(task);
    sheet.getRange(r + 1, notifyCol + 1).setValue('تم الإرسال');
  }
}

function urgentTaskFromRow_(headers, row, rowNumber) {
  const item = { row_number: rowNumber };
  headers.forEach(function(header, col) {
    item[header || ('col_' + (col + 1))] = normalizeCell_(row[col]);
  });
  return {
    id: item.id || '',
    task: item[normalizeHeader_('المهمة')] || '',
    description: item[normalizeHeader_('الوصف')] || '',
    owner: item[normalizeHeader_('المسؤول')] || '',
    email: item[normalizeHeader_('البريد الإلكتروني')] || '',
    assigned_date: item[normalizeHeader_('تاريخ الإسناد')] || '',
    due_date: item[normalizeHeader_('تاريخ الاستحقاق')] || '',
    status: item[normalizeHeader_('الحالة')] || '',
    notify: item[normalizeHeader_('إرسال الإشعار')] || ''
  };
}

function sendUrgentTaskEmail_(task) {
  const body = buildUrgentTaskEmailBody_(task);

  GmailApp.sendEmail(task.email, 'تم إسناد مهمة مستعجلة', body, {
    from: 'support.services@mayadeen.sa'
  });
}

// المصدر المشترك للنص الثابت المعتمد في إشعارات المهام. لا يغير بريد المهام المستعجلة.
function buildUrgentTaskEmailBody_(task) {
  return [
    'السلام عليكم،',
    '',
    'تم إسناد مهمة مستعجلة، يرجى الاطلاع على التفاصيل التالية واتخاذ اللازم:',
    '',
    `اسم المهمة: ${task.task || '-'}`,
    `الوصف: ${task.description || '-'}`,
    `المسؤول: ${task.owner || '-'}`,
    `تاريخ الإسناد: ${task.assigned_date || '-'}`,
    `تاريخ الاستحقاق: ${task.due_date || '-'}`,
    '',
    'مع التحية،',
    'فريق الدعم والخدمات'
  ].join('\n');
}

function requireSupportSender_() {
  const required = 'support.services@mayadeen.sa';
  const effective = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  const aliases = GmailApp.getAliases().map(function(alias) { return String(alias || '').toLowerCase(); });
  if (effective === required || aliases.indexOf(required) !== -1) return;
  throw new Error('Urgent Task email sender must be support.services@mayadeen.sa or an approved Google Workspace alias.');
}


function getDecisionLogHeaders_() {
  return ['decision_id', 'title', 'description', 'decision_owner', 'decision_date', 'status', 'affected_tasks', 'affected_paths', 'official_reference', 'execution_date', 'follow_up_owner', 'created_at', 'updated_at'];
}

function getDecisionRows_(ss) {
  if (ss) return getExistingRegisterRows_(ss, KAG_CONFIG.decisionLogSheetName);
  return getRegisterRows_(KAG_CONFIG.decisionLogSheetName, getDecisionLogHeaders_());
}

function getCommitmentHeaders_() {
  return ['commitment_id', 'owner', 'commitment', 'due_date', 'status', 'source', 'path', 'linked_wbs_code', 'created_at', 'updated_at'];
}

function getFileHeaders_() {
  return ['file_id', 'name', 'owner', 'version', 'link', 'approval_status', 'path', 'linked_wbs_code', 'updated_at', 'notes'];
}


function getFieldExperienceSheetDefinitions_() {
  return [
    { key: 'event_sites', sheetName: KAG_CONFIG.eventSitesSheetName, headers: ['site_id','site_code','garden_name','zone_number','site_name','activation_name','track_id','latitude','longitude','exact_location','area_sqm','capacity','site_image_file_id','layout_file_id','model_3d_file_id','activation_content_summary','installation_method','dismantling_method','electricity_requirement','electrical_load','internet_requirement','lighting_requirement','guest_route','entry_points','exit_points','nearest_emergency_exit','site_owner','vendor_ref','bad_weather_alternative_plan','site_approval_status','content_approval_status','operational_status','criticality','created_at','created_by','updated_at','updated_by','audit_ref'] },
    { key: 'content_matrix', sheetName: KAG_CONFIG.contentMatrixSheetName, headers: getContentMatrixHeaders_() },
    { key: 'content_versions', sheetName: KAG_CONFIG.contentVersionsSheetName, headers: ['version_id','content_id','version_number','scenario_type','content_type','duration','writing_owner','design_owner','execution_owner','review_status','approval_status','usage_rights','content_source','final_presentation_file_id','operation_manual_file_id','change_summary','submitted_at','reviewed_at','approved_at','approved_by','created_at','created_by','updated_at','updated_by'] },
    { key: 'guest_journey', sheetName: KAG_CONFIG.guestJourneySheetName, headers: getGuestJourneyHeaders_() }
  ];
}

// Manual one-time setup only: run ensureFieldExperienceSheets_ from Apps Script editor when onboarding the Field Experience Center sheets. Do not call from doGet, doPost, or data_sync.
function ensureFieldExperienceSheets_() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  getFieldExperienceSheetDefinitions_().forEach(function(def) {
    var created = false;
    var sheet = spreadsheet.getSheetByName(def.sheetName);
    if (!sheet) {
      sheet = spreadsheet.insertSheet(def.sheetName);
      created = true;
      sheet.getRange(1, 1, 1, def.headers.length).setValues([def.headers]);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, def.headers.length).setFontWeight('bold');
      if (!sheet.getFilter()) sheet.getRange(1, 1, 1, def.headers.length).createFilter();
      def.headers.forEach(function(header, index) {
        if (['created_at','updated_at','submitted_at','reviewed_at','approved_at'].indexOf(header) !== -1) {
          sheet.getRange(2, index + 1, Math.max(1, sheet.getMaxRows() - 1), 1).setNumberFormat('yyyy-mm-dd hh:mm');
        }
      });
    } else {
      addMissingFieldExperienceHeaders_(sheet, def.headers);
    }
    Logger.log((created ? 'Created' : 'Verified') + ' field experience sheet: ' + def.sheetName);
  });
}

function addMissingFieldExperienceHeaders_(sheet, requiredHeaders) {
  const lastColumn = Math.max(1, sheet.getLastColumn());
  const existingRaw = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  const existing = existingRaw.map(function(h) { return String(h || '').trim(); });
  requiredHeaders.forEach(function(header) {
    if (existing.indexOf(header) === -1) {
      sheet.getRange(1, sheet.getLastColumn() + 1).setValue(header);
      existing.push(header);
    }
  });
}

function getEventSitesRows_(ss, warnings) { return readFieldExperienceRows_(ss, KAG_CONFIG.eventSitesSheetName, getFieldExperienceSheetDefinitions_()[0].headers, warnings); }
function getContentMatrixRows_(ss, warnings) { return readFieldExperienceRows_(ss, KAG_CONFIG.contentMatrixSheetName, getFieldExperienceSheetDefinitions_()[1].headers, warnings); }
function getContentVersionsRows_(ss, warnings) { return readFieldExperienceRows_(ss, KAG_CONFIG.contentVersionsSheetName, getFieldExperienceSheetDefinitions_()[2].headers, warnings); }
function getGuestJourneyRows_(ss, warnings) { return readFieldExperienceRows_(ss, KAG_CONFIG.guestJourneySheetName, getFieldExperienceSheetDefinitions_()[3].headers, warnings); }

function buildFieldExperienceData_(ss) {
  const warnings = [];
  return {
    event_sites: getEventSitesRows_(ss, warnings),
    content_matrix: getContentMatrixRows_(ss, warnings),
    content_versions: getContentVersionsRows_(ss, warnings),
    guest_journey: getGuestJourneyRows_(ss, warnings),
    warnings: warnings
  };
}

function readFieldExperienceRows_(ss, sheetName, expectedHeaders, warnings) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) { warnings.push(sheetName + ' sheet is missing.'); return []; }
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const seen = {};
  const headers = values[0].map(function(h, col) {
    const header = String(h || '').trim();
    if (header && seen[header]) { warnings.push(sheetName + ' has duplicate header: ' + header); return ''; }
    if (header) seen[header] = true;
    return header;
  });
  expectedHeaders.forEach(function(header) { if (headers.indexOf(header) === -1) warnings.push(sheetName + ' missing header: ' + header); });
  return values.slice(1).filter(function(row) {
    return row.some(function(cell) { return String(cell || '').trim() !== ''; });
  }).map(function(row, index) {
    const item = {};
    headers.forEach(function(header, col) { if (header) item[header] = normalizeCell_(row[col]); });
    item.row_number = index + 2;
    item._source = 'google_sheets';
    item._sheet_name = sheetName;
    return item;
  });
}




function getGuestJourneyHeaders_() { return ['journey_id','guest_category','journey_title','linked_site_id','linked_site_name','invitation_status','invitation_reference','confirmation_status','confirmation_date','arrival_point','arrival_time','parking_area','transportation_plan','reception_point','reception_owner','movement_route','seating_area','hospitality_plan','entitled_gift','handover_ceremony','departure_point','departure_time','primary_owner','backup_owner','privacy_requirements','protocol_requirements','accessibility_requirements','security_requirements','contingency_plan','journey_status','approval_status','reference_file','evidence_link','notes','created_by','created_at','updated_by','updated_at','is_deleted']; }
function getGuestJourneyWritableFields_() { return getGuestJourneyHeaders_().filter(function(h){ return ['journey_id','created_by','created_at','updated_by','updated_at','is_deleted'].indexOf(h) === -1; }); }
function getGuestCategoryOptions_() { return ['أمير الرياض','كبار الشخصيات','VIP','الإعلام','الضيوف','الموردون','فرق التشغيل']; }
function getGuestInvitationStatuses_() { return ['لم تُرسل','أُرسلت','بحاجة متابعة','ملغاة']; }
function getGuestConfirmationStatuses_() { return ['غير مؤكد','مؤكد','اعتذر','بانتظار الرد']; }
function getGuestJourneyStatuses_() { return ['مسودة','قيد الإعداد','قيد التنسيق','جاهزة للتنفيذ','نُفذت','مغلقة','متعثرة']; }
function getGuestApprovalStatuses_() { return ['غير مرفوعة','بانتظار الاعتماد','معتمدة','مرفوضة','تحتاج تعديل']; }
function getGuestJourneyStatusLists_() { return { guest_categories:getGuestCategoryOptions_().concat(['أخرى']), invitation_statuses:getGuestInvitationStatuses_(), confirmation_statuses:getGuestConfirmationStatuses_(), journey_statuses:getGuestJourneyStatuses_(), approval_statuses:getGuestApprovalStatuses_() }; }
function guestJourneyResponse_(message, data) { return { ok:true, success:true, message:message||'', data:data||null }; }
function getGuestJourneyPermissions_(session) { return { read:canGuestJourney_(session,'read'), create:canGuestJourney_(session,'create'), update:canGuestJourney_(session,'update'), delete:canGuestJourney_(session,'delete') }; }
function canGuestJourney_(session, op) { if (hasFullAccess_(session)) return true; const pages=normalizeAllowedPages_(session); if(op==='read') return pages.indexOf('fieldExperienceCenter')!==-1 || pages.indexOf('*')!==-1; return pages.indexOf('guest_journey_'+op)!==-1 || pages.indexOf('*')!==-1; }
function requireGuestJourneyPermission_(session, op) { if(!canGuestJourney_(session,op)) throw new Error('Forbidden: guest journey '+op+' permission required'); }
function ensureGuestJourneySheet_() { const ss=SpreadsheetApp.openById(SPREADSHEET_ID); let sheet=ss.getSheetByName(KAG_CONFIG.guestJourneySheetName); if(!sheet){ sheet=ss.insertSheet(KAG_CONFIG.guestJourneySheetName); sheet.getRange(1,1,1,getGuestJourneyHeaders_().length).setValues([getGuestJourneyHeaders_()]); sheet.setFrozenRows(1); sheet.getRange(1,1,1,getGuestJourneyHeaders_().length).setFontWeight('bold'); } else { addMissingFieldExperienceHeaders_(sheet,getGuestJourneyHeaders_()); } return sheet; }
function guestJourneyHeaderMap_(sheet) { const headers=sheet.getRange(1,1,1,Math.max(1,sheet.getLastColumn())).getValues()[0].map(function(h){return String(h||'').trim();}); const map={}; headers.forEach(function(h,i){if(h) map[h]=i+1;}); return {headers:headers,map:map}; }
function guestJourneyRowsWithHeaders_(sheet,hi) { const lastRow=sheet.getLastRow(); if(lastRow<2) return []; return sheet.getRange(2,1,lastRow-1,hi.headers.length).getValues().map(function(row,i){ const item={rowNumber:i+2}; hi.headers.forEach(function(h,c){ if(h) item[h]=normalizeCell_(row[c]); }); return item; }); }
function getGuestJourneysData_() { const sheet=ensureGuestJourneySheet_(); const hi=guestJourneyHeaderMap_(sheet); return guestJourneyRowsWithHeaders_(sheet,hi).filter(function(r){ return !parseBool_(r.is_deleted)&&Object.keys(r).some(function(k){return k==='rowNumber'?false:String(r[k]||'').trim()!=='';}); }); }
function getGuestJourneyDetails_(payload) { const id=String(payload.journey_id||'').trim(); if(!id) throw new Error('Missing journey_id'); const rec=getGuestJourneysData_().find(function(r){return String(r.journey_id||'')===id;}); if(!rec) throw new Error('Guest journey not found'); return rec; }
function sanitizeGuestJourneyText_(v) { return String(v===undefined||v===null?'':v).replace(/<[^>]*>|javascript:|script/gi,'').replace(/[\r\n\t]+/g,' ').replace(/\s+/g,' ').trim(); }
function validateGuestJourneyUrl_(v,field) { const s=String(v||'').trim(); if(!s) return; if(!/^https?:\/\/[^\s<>'"]+$/i.test(s)) throw new Error('Invalid URL for '+field); }
function validateGuestJourneyDate_(v,field) { const s=String(v||'').trim(); if(!s) return; if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('Invalid date for '+field); }
function validateGuestJourneyTime_(v,field) { const s=String(v||'').trim(); if(!s) return; if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) throw new Error('Invalid time for '+field); }
function cleanGuestJourneyPayload_(payload) { const out={}; getGuestJourneyWritableFields_().forEach(function(f){ out[f]=sanitizeGuestJourneyText_(payload[f]); }); if(String(payload.journey_id||'').trim()&&String(payload.action||'')==='create_guest_journey') throw new Error('journey_id is generated automatically'); ['guest_category','journey_title','arrival_point','primary_owner','contingency_plan','journey_status','approval_status'].forEach(function(f){ if(!out[f]) throw new Error('Missing required field: '+f); }); if(out.guest_category==='أخرى') throw new Error('يجب تحديد فئة الضيف عند اختيار أخرى'); validateEnum_(out.invitation_status||'لم تُرسل',getGuestInvitationStatuses_(),'invitation_status'); validateEnum_(out.confirmation_status||'غير مؤكد',getGuestConfirmationStatuses_(),'confirmation_status'); validateEnum_(out.journey_status,getGuestJourneyStatuses_(),'journey_status'); validateEnum_(out.approval_status,getGuestApprovalStatuses_(),'approval_status'); out.invitation_status=out.invitation_status||'لم تُرسل'; out.confirmation_status=out.confirmation_status||'غير مؤكد'; validateGuestJourneyDate_(out.confirmation_date,'confirmation_date'); validateGuestJourneyTime_(out.arrival_time,'arrival_time'); validateGuestJourneyTime_(out.departure_time,'departure_time'); ['invitation_reference','reference_file','evidence_link'].forEach(function(f){validateGuestJourneyUrl_(out[f],f);}); if(out.linked_site_id){ const site=getEventSiteLinkOptions_().find(function(s){return String(s.linked_site_id)===String(out.linked_site_id);}); if(site) out.linked_site_name=site.linked_site_name; else out.linked_site_name=out.linked_site_name||''; } else { out.linked_site_id=''; out.linked_site_name=''; } return out; }
function guestJourneyDuplicateKey_(r) { return [String(r.guest_category||'').toLowerCase(),String(r.journey_title||'').toLowerCase(),String(r.linked_site_id||'NO_SITE').toLowerCase()].join('|'); }
function findDuplicateGuestJourney_(rows,data,excludeId) { const key=guestJourneyDuplicateKey_(data); return rows.some(function(r){ return guestJourneyDuplicateKey_(r)===key && String(r.journey_id||'')!==String(excludeId||'') && !parseBool_(r.is_deleted); }); }
function createGuestJourney_(payload,session) { const lock=LockService.getScriptLock(); lock.waitLock(20000); try{ const sheet=ensureGuestJourneySheet_(); const hi=guestJourneyHeaderMap_(sheet); const data=cleanGuestJourneyPayload_(payload); const rows=guestJourneyRowsWithHeaders_(sheet,hi); if(findDuplicateGuestJourney_(rows,data,'')) throw new Error('توجد رحلة ضيف مطابقة لنفس الفئة والعنوان والموقع'); const now=new Date(); const id='GJ-'+Utilities.getUuid(); const actor=session.display_name||session.username; const rec=Object.assign({},data,{journey_id:id,created_by:actor,created_at:now,updated_by:actor,updated_at:now,is_deleted:false}); sheet.appendRow(hi.headers.map(function(h){return rec[h]!==undefined?rec[h]:'';})); appendGuestJourneyAudit_('CREATE_GUEST_JOURNEY',session,id,{},rec); return rec; } finally{ lock.releaseLock(); } }
function updateGuestJourney_(payload,session) { const lock=LockService.getScriptLock(); lock.waitLock(20000); try{ const id=String(payload.journey_id||'').trim(); if(!id) throw new Error('Missing journey_id'); const sheet=ensureGuestJourneySheet_(); const hi=guestJourneyHeaderMap_(sheet); const rows=guestJourneyRowsWithHeaders_(sheet,hi); const current=rows.find(function(r){return String(r.journey_id||'')===id&&!parseBool_(r.is_deleted);}); if(!current) throw new Error('Guest journey not found'); requirePayloadPathAccess_(session,current); requirePayloadPathAccess_(session,Object.assign({},current,payload)); const data=cleanGuestJourneyPayload_(payload); if(findDuplicateGuestJourney_(rows,data,id)) throw new Error('توجد رحلة ضيف مطابقة لنفس الفئة والعنوان والموقع'); const oldValues={}; const newValues={}; getGuestJourneyWritableFields_().forEach(function(f){ if(!hi.map[f]) return; oldValues[f]=current[f]||''; newValues[f]=data[f]; sheet.getRange(current.rowNumber,hi.map[f]).setValue(data[f]); }); const now=new Date(); if(hi.map.updated_at) sheet.getRange(current.rowNumber,hi.map.updated_at).setValue(now); if(hi.map.updated_by) sheet.getRange(current.rowNumber,hi.map.updated_by).setValue(session.display_name||session.username); const rec=Object.assign({},current,newValues,{updated_at:now,updated_by:session.display_name||session.username}); appendGuestJourneyAudit_('UPDATE_GUEST_JOURNEY',session,id,oldValues,newValues); return rec; } finally{ lock.releaseLock(); } }
function deleteGuestJourney_(payload,session) { const lock=LockService.getScriptLock(); lock.waitLock(20000); try{ const id=String(payload.journey_id||'').trim(); if(!id) throw new Error('Missing journey_id'); const sheet=ensureGuestJourneySheet_(); const hi=guestJourneyHeaderMap_(sheet); const rows=guestJourneyRowsWithHeaders_(sheet,hi); const current=rows.find(function(r){return String(r.journey_id||'')===id&&!parseBool_(r.is_deleted);}); if(!current) throw new Error('Guest journey not found'); requirePayloadPathAccess_(session,current); requirePayloadPathAccess_(session,Object.assign({},current,payload)); const now=new Date(); if(hi.map.is_deleted) sheet.getRange(current.rowNumber,hi.map.is_deleted).setValue(true); if(hi.map.updated_at) sheet.getRange(current.rowNumber,hi.map.updated_at).setValue(now); if(hi.map.updated_by) sheet.getRange(current.rowNumber,hi.map.updated_by).setValue(session.display_name||session.username); const next={is_deleted:true,updated_at:now,updated_by:session.display_name||session.username}; appendGuestJourneyAudit_('DELETE_GUEST_JOURNEY',session,id,current,next); return Object.assign({},current,next); } finally{ lock.releaseLock(); } }
function appendGuestJourneyAudit_(action,session,journeyId,oldValues,newValues) { appendAuditLog_({ user:session.username, updated_by:session.display_name||session.username, action:action, operation:action, record:journeyId, entity_type:'Guest Journey', entity_id:journeyId, timestamp:new Date(), previous_value:JSON.stringify(oldValues||{}), new_value:JSON.stringify(newValues||{}), result:'success', reference:'Guest Journey' }); }

function getContentMatrixHeaders_() {
  return ['content_id','content_name','content_type','linked_site_id','linked_site_name','main_scenario','alternative_scenario_1','alternative_scenario_2','national_identity','mapping_3d','introductory_video','mayor_speech','screens_content','scripts_text','voice_over','music','translation','language','material_duration','writing_owner','design_owner','execution_owner','version_number','review_status','approval_status','usage_rights','content_source','final_presentation_file','operation_guide','notes','created_by','created_at','updated_by','updated_at','is_deleted'];
}
function getContentMatrixWritableFields_() { return getContentMatrixHeaders_().filter(function(h){ return ['content_id','created_by','created_at','updated_by','updated_at','is_deleted'].indexOf(h) === -1; }); }
function getContentMatrixReviewStatuses_() { return ['لم تبدأ','قيد الإعداد','قيد المراجعة','يحتاج تعديل','مكتمل']; }
function getContentMatrixApprovalStatuses_() { return ['غير مرفوع','بانتظار الاعتماد','معتمد','مرفوض']; }
function contentMatrixResponse_(message, data) { return { ok: true, success: true, message: message || '', data: data || null }; }
function getContentMatrixPermissions_(session) { return { read: canContentMatrix_(session,'read'), create: canContentMatrix_(session,'create'), update: canContentMatrix_(session,'update'), delete: canContentMatrix_(session,'delete') }; }
function canContentMatrix_(session, op) {
  if (hasFullAccess_(session)) return true;
  const pages = normalizeAllowedPages_(session);
  if (op === 'read') return pages.indexOf('fieldExperienceCenter') !== -1 || pages.indexOf('*') !== -1;
  return pages.indexOf('field_experience_content_' + op) !== -1 || pages.indexOf('*') !== -1 || canFieldExperience_(session, op);
}
function requireContentMatrixPermission_(session, op) { if (!canContentMatrix_(session, op)) throw new Error('Forbidden: content matrix ' + op + ' permission required'); }
function ensureContentMatrixSheet_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(KAG_CONFIG.contentMatrixSheetName);
  if (!sheet) { sheet = ss.insertSheet(KAG_CONFIG.contentMatrixSheetName); sheet.getRange(1, 1, 1, getContentMatrixHeaders_().length).setValues([getContentMatrixHeaders_()]); sheet.setFrozenRows(1); sheet.getRange(1,1,1,getContentMatrixHeaders_().length).setFontWeight('bold'); }
  else addMissingFieldExperienceHeaders_(sheet, getContentMatrixHeaders_());
  return sheet;
}
function contentMatrixHeaderMap_(sheet) { const headers = sheet.getRange(1,1,1,Math.max(1,sheet.getLastColumn())).getValues()[0].map(function(h){return String(h||'').trim();}); const map={}; headers.forEach(function(h,i){if(h) map[h]=i+1;}); return {headers:headers,map:map}; }
function contentMatrixRowsWithHeaders_(sheet, hi) { const lastRow=sheet.getLastRow(); if(lastRow<2) return []; return sheet.getRange(2,1,lastRow-1,hi.headers.length).getValues().map(function(row,i){ const item={rowNumber:i+2}; hi.headers.forEach(function(h,c){ if(h) item[h]=normalizeCell_(row[c]); }); return item; }); }
function getContentMatrixData_() { const sheet=ensureContentMatrixSheet_(); const hi=contentMatrixHeaderMap_(sheet); return contentMatrixRowsWithHeaders_(sheet,hi).filter(function(r){return !parseBool_(r.is_deleted)&&Object.keys(r).some(function(k){return k==='rowNumber'?false:String(r[k]||'').trim()!=='';});}); }
function getContentItemDetails_(payload) { const id=String(payload.content_id||'').trim(); if(!id) throw new Error('Missing content_id'); const rec=getContentMatrixData_().find(function(r){return String(r.content_id||'')===id;}); if(!rec) throw new Error('Content item not found'); return rec; }
function sanitizeContentText_(v) { return String(v===undefined||v===null?'':v).replace(/<[^>]*>|javascript:|script/gi,'').replace(/\s+/g,' ').trim(); }
function validateContentUrl_(v, field) { const s=String(v||'').trim(); if(!s) return; if(!/^https?:\/\/[^\s<>'"]+$/i.test(s)) throw new Error('Invalid URL for '+field); }
function cleanContentPayload_(payload) { const out={}; getContentMatrixWritableFields_().forEach(function(f){ out[f]=sanitizeContentText_(payload[f]); }); ['content_name','content_type','main_scenario','version_number','review_status','approval_status'].forEach(function(f){ if(!out[f]) throw new Error('Missing required field: '+f); }); validateEnum_(out.review_status, getContentMatrixReviewStatuses_(), 'review_status'); validateEnum_(out.approval_status, getContentMatrixApprovalStatuses_(), 'approval_status'); ['introductory_video','mapping_3d','final_presentation_file','operation_guide','content_source'].forEach(function(f){ validateContentUrl_(out[f], f); }); const siteId=out.linked_site_id; if(siteId){ const site=getEventSiteLinkOptions_().find(function(s){return String(s.linked_site_id)===String(siteId);}); if(site) out.linked_site_name=site.linked_site_name; } else { out.linked_site_name=''; } return out; }
function findDuplicateContentItem_(rows, name, version, excludeId) { const n=String(name||'').toLowerCase(); const v=String(version||'').toLowerCase(); return rows.some(function(r){ return String(r.content_name||'').toLowerCase()===n && String(r.version_number||'').toLowerCase()===v && String(r.content_id||'')!==String(excludeId||'') && !parseBool_(r.is_deleted); }); }
function createContentItem_(payload, session) { const lock=LockService.getScriptLock(); lock.waitLock(20000); try{ const sheet=ensureContentMatrixSheet_(); const hi=contentMatrixHeaderMap_(sheet); const data=cleanContentPayload_(payload); const rows=contentMatrixRowsWithHeaders_(sheet,hi); if(findDuplicateContentItem_(rows,data.content_name,data.version_number,'')) throw new Error('يوجد محتوى بنفس الاسم ورقم الإصدار'); const now=new Date(); const id='CONTENT-'+Utilities.getUuid(); const actor=session.display_name||session.username; const rec=Object.assign({},data,{content_id:id,created_by:actor,created_at:now,updated_by:actor,updated_at:now,is_deleted:false}); sheet.appendRow(hi.headers.map(function(h){return rec[h]!==undefined?rec[h]:'';})); appendContentMatrixAudit_('CREATE_CONTENT_ITEM',session,id,{},rec); return rec; } finally{ lock.releaseLock(); } }
function updateContentItem_(payload, session) { const lock=LockService.getScriptLock(); lock.waitLock(20000); try{ const id=String(payload.content_id||'').trim(); if(!id) throw new Error('Missing content_id'); const sheet=ensureContentMatrixSheet_(); const hi=contentMatrixHeaderMap_(sheet); const rows=contentMatrixRowsWithHeaders_(sheet,hi); const current=rows.find(function(r){return String(r.content_id||'')===id&&!parseBool_(r.is_deleted);}); if(!current) throw new Error('Content item not found'); requirePayloadPathAccess_(session,current); requirePayloadPathAccess_(session,Object.assign({},current,payload)); const data=cleanContentPayload_(payload); if(findDuplicateContentItem_(rows,data.content_name,data.version_number,id)) throw new Error('يوجد محتوى بنفس الاسم ورقم الإصدار'); const oldValues={}; getContentMatrixWritableFields_().forEach(function(f){ if(!hi.map[f]) return; oldValues[f]=current[f]||''; sheet.getRange(current.rowNumber,hi.map[f]).setValue(data[f]); }); const now=new Date(); if(hi.map.updated_at) sheet.getRange(current.rowNumber,hi.map.updated_at).setValue(now); if(hi.map.updated_by) sheet.getRange(current.rowNumber,hi.map.updated_by).setValue(session.display_name||session.username); const rec=Object.assign({},current,data,{updated_at:now,updated_by:session.display_name||session.username}); appendContentMatrixAudit_('UPDATE_CONTENT_ITEM',session,id,oldValues,data); return rec; } finally{ lock.releaseLock(); } }
function deleteContentItem_(payload, session) { const lock=LockService.getScriptLock(); lock.waitLock(20000); try{ const id=String(payload.content_id||'').trim(); if(!id) throw new Error('Missing content_id'); const sheet=ensureContentMatrixSheet_(); const hi=contentMatrixHeaderMap_(sheet); const rows=contentMatrixRowsWithHeaders_(sheet,hi); const current=rows.find(function(r){return String(r.content_id||'')===id&&!parseBool_(r.is_deleted);}); if(!current) throw new Error('Content item not found'); requirePayloadPathAccess_(session,current); requirePayloadPathAccess_(session,Object.assign({},current,payload)); const now=new Date(); if(hi.map.is_deleted) sheet.getRange(current.rowNumber,hi.map.is_deleted).setValue(true); if(hi.map.updated_at) sheet.getRange(current.rowNumber,hi.map.updated_at).setValue(now); if(hi.map.updated_by) sheet.getRange(current.rowNumber,hi.map.updated_by).setValue(session.display_name||session.username); const next={is_deleted:true,updated_at:now,updated_by:session.display_name||session.username}; appendContentMatrixAudit_('DELETE_CONTENT_ITEM',session,id,current,next); return Object.assign({},current,next); } finally{ lock.releaseLock(); } }
function getEventSiteLinkOptions_() { return getEventSitesData_().map(function(s){ return { linked_site_id: s.site_id || '', linked_site_name: s.site_name || s.activation_name || s.site_code || '' }; }).filter(function(s){return s.linked_site_id;}); }
function appendContentMatrixAudit_(action, session, contentId, oldValues, newValues) { appendAuditLog_({ user: session.username, updated_by: session.display_name||session.username, action: action, operation: action, record: contentId, entity_type: 'Content Matrix', entity_id: contentId, timestamp: new Date(), previous_value: JSON.stringify(oldValues||{}), new_value: JSON.stringify(newValues||{}), result: 'success', reference: 'Content Matrix' }); }


function getAssetsGiftsHeaders_() { return ['asset_id','asset_type','category','item_name','item_description','sku_or_reference','serial_number','quantity_planned','quantity_received','quantity_prepared','quantity_distributed','quantity_remaining','unit','beneficiary_category','linked_site_id','linked_site_name','linked_journey_id','linked_journey_title','supplier_name','purchase_order_reference','delivery_status','receiving_status','preparation_status','distribution_status','custody_owner','custody_reference','storage_location','storage_condition','distribution_plan','expected_delivery_date','actual_receiving_date','preparation_date','distribution_date','recipient_name','recipient_category','handover_method','handover_evidence','return_required','expected_return_date','actual_return_date','condition_before','condition_after','loss_or_damage_status','loss_or_damage_details','final_status','approval_status','reference_file','evidence_link','notes','created_by','created_at','updated_by','updated_at','is_deleted']; }
function getAssetsGiftsWritableFields_() { return getAssetsGiftsHeaders_().filter(function(h){ return ['asset_id','quantity_remaining','created_by','created_at','updated_by','updated_at','is_deleted'].indexOf(h)===-1; }); }
function getAssetsGiftsLists_(){ return { asset_types:['أصل تشغيلي','هدية'], categories:{'أصل تشغيلي':['أجهزة ومعدات','أثاث وتجهيزات','شاشات وتقنيات عرض','أدوات تشغيل','أجهزة اتصال','تجهيزات استقبال','مواد قابلة للإرجاع','أخرى'], 'هدية':['هدايا كبار الشخصيات','هدايا الضيوف','هدايا الإعلام','هدايا البروتوكول','هدايا تذكارية','مواد توزيع','أخرى']}, beneficiary_categories:['أمير الرياض','كبار الشخصيات','VIP','الإعلام','الضيوف','الموردون','فرق التشغيل','الموظفون','الزوار','غير محدد','أخرى'], delivery_statuses:['غير مطلوب','لم يبدأ','قيد التوريد','متأخر','تم التوريد جزئيًا','تم التوريد بالكامل','ملغى'], receiving_statuses:['غير مستلم','مستلم جزئيًا','مستلم بالكامل','مرفوض','تحت الفحص','غير مطلوب'], preparation_statuses:['لم يبدأ','قيد التجهيز','جاهز','متعثر','غير مطلوب'], distribution_statuses:['لم يبدأ','قيد التوزيع','موزع جزئيًا','موزع بالكامل','متوقف','غير مطلوب'], final_statuses:['مسودة','قيد الإعداد','قيد التوريد','قيد التجهيز','جاهز للتوزيع','قيد الاستخدام','موزع','مسترد','مغلق','متعثر','مفقود','تالف','ملغى'], approval_statuses:['غير مرفوع','بانتظار الاعتماد','معتمد','مرفوض','يحتاج تعديل'], loss_or_damage_statuses:['سليم','مفقود','تالف جزئيًا','تالف بالكامل','تحت الفحص','غير منطبق']}; }
function assetsGiftsResponse_(message,data){ return { ok:true, success:true, message:message||'', data:data||null }; }
function getAssetsGiftsPermissions_(session){ return { read:canAssetsGifts_(session,'read'), create:canAssetsGifts_(session,'create'), update:canAssetsGifts_(session,'update'), delete:canAssetsGifts_(session,'delete') }; }
function canAssetsGifts_(session,op){ if(hasFullAccess_(session)) return true; const pages=normalizeAllowedPages_(session); if(op==='read') return pages.indexOf('fieldExperienceCenter')!==-1 || pages.indexOf('*')!==-1; return pages.indexOf('assets_gifts_'+op)!==-1 || pages.indexOf('*')!==-1; }
function requireAssetsGiftsPermission_(session,op){ if(!canAssetsGifts_(session,op)) throw new Error('Forbidden: assets gifts '+op+' permission required'); }
function ensureAssetsGiftsSheet_(){ const ss=SpreadsheetApp.openById(SPREADSHEET_ID); let sheet=ss.getSheetByName(KAG_CONFIG.assetsGiftsSheetName); const headers=getAssetsGiftsHeaders_(); if(!sheet){ sheet=ss.insertSheet(KAG_CONFIG.assetsGiftsSheetName); sheet.getRange(1,1,1,headers.length).setValues([headers]); sheet.setFrozenRows(1); sheet.getRange(1,1,1,headers.length).setFontWeight('bold'); } else { addMissingFieldExperienceHeaders_(sheet,headers); } return sheet; }
function assetsGiftsHeaderMap_(sheet){ const headers=sheet.getRange(1,1,1,Math.max(1,sheet.getLastColumn())).getValues()[0].map(function(h){return String(h||'').trim();}); const map={}; headers.forEach(function(h,i){if(h) map[h]=i+1;}); return {headers:headers,map:map}; }
function assetsGiftsRowsWithHeaders_(sheet,hi){ const lastRow=sheet.getLastRow(); if(lastRow<2) return []; return sheet.getRange(2,1,lastRow-1,hi.headers.length).getValues().map(function(row,i){ const item={rowNumber:i+2}; hi.headers.forEach(function(h,c){ if(h) item[h]=normalizeCell_(row[c]); }); item.quantity_remaining=computeAssetsGiftsRemaining_(item.quantity_received,item.quantity_distributed); return item; }); }
function getAssetsGiftsData_(){ const sheet=ensureAssetsGiftsSheet_(); const hi=assetsGiftsHeaderMap_(sheet); return assetsGiftsRowsWithHeaders_(sheet,hi).filter(function(r){ return !parseBool_(r.is_deleted)&&Object.keys(r).some(function(k){return k==='rowNumber'?false:String(r[k]||'').trim()!=='';}); }); }
function getAssetGiftDetails_(payload){ const id=String(payload.asset_id||'').trim(); if(!id) throw new Error('Missing asset_id'); const rec=getAssetsGiftsData_().find(function(r){return String(r.asset_id||'')===id;}); if(!rec) throw new Error('Asset or gift not found'); return rec; }
function sanitizeAssetsGiftsText_(v){ return String(v===undefined||v===null?'':v).replace(/<[^>]*>|javascript:|data:|script/gi,'').replace(/[\r\n\t]+/g,' ').replace(/\s+/g,' ').trim(); }
function validateAssetsGiftsUrl_(v,field){ const s=String(v||'').trim(); if(!s) return; if(!/^https:\/\/[^\s<>'"]+$/i.test(s)) throw new Error('رابط غير صالح في '+field); }
function validateAssetsGiftsDate_(v,field){ const s=String(v||'').trim(); if(!s) return; if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('تاريخ غير صالح في '+field); }
function assetsGiftsNumber_(v,field,requiredPositive){ const s=String(v===undefined||v===null?'':v).trim(); if(!s) return 0; if(!/^(?:\d+|\d+\.\d+)$/.test(s)) throw new Error('يجب أن تكون '+field+' رقمًا غير سالب'); const n=Number(s); if(!isFinite(n)||isNaN(n)||n<0) throw new Error('يجب أن تكون '+field+' رقمًا غير سالب'); if(requiredPositive&&n<=0) throw new Error('quantity_planned يجب أن تكون أكبر من صفر'); return n; }
function computeAssetsGiftsRemaining_(received,distributed){ return Math.max(0, assetsGiftsNumber_(received,'quantity_received',false)-assetsGiftsNumber_(distributed,'quantity_distributed',false)); }
function cleanAssetGiftPayload_(payload){ if(String(payload.asset_id||'').trim()&&String(payload.action||'')==='create_asset_gift') throw new Error('asset_id يتم توليده تلقائيًا'); const out={}; getAssetsGiftsWritableFields_().forEach(function(f){ out[f]=sanitizeAssetsGiftsText_(payload[f]); }); const lists=getAssetsGiftsLists_(); ['asset_type','category','item_name','quantity_planned','unit','custody_owner','storage_location','delivery_status','receiving_status','preparation_status','distribution_status','final_status','approval_status'].forEach(function(f){ if(!out[f]) throw new Error('الحقل إلزامي: '+f); }); validateEnum_(out.asset_type,lists.asset_types,'asset_type'); if(out.category==='أخرى') throw new Error('يجب إدخال وصف التصنيف عند اختيار أخرى'); if(out.beneficiary_category==='أخرى') throw new Error('يجب إدخال وصف الفئة المستفيدة عند اختيار أخرى'); validateEnum_(out.delivery_status,lists.delivery_statuses,'delivery_status'); validateEnum_(out.receiving_status,lists.receiving_statuses,'receiving_status'); validateEnum_(out.preparation_status,lists.preparation_statuses,'preparation_status'); validateEnum_(out.distribution_status,lists.distribution_statuses,'distribution_status'); validateEnum_(out.final_status,lists.final_statuses,'final_status'); validateEnum_(out.approval_status,lists.approval_statuses,'approval_status'); if(out.loss_or_damage_status) validateEnum_(out.loss_or_damage_status,lists.loss_or_damage_statuses,'loss_or_damage_status'); out.quantity_planned=assetsGiftsNumber_(out.quantity_planned,'quantity_planned',true); out.quantity_received=assetsGiftsNumber_(out.quantity_received,'quantity_received',false); out.quantity_prepared=assetsGiftsNumber_(out.quantity_prepared,'quantity_prepared',false); out.quantity_distributed=assetsGiftsNumber_(out.quantity_distributed,'quantity_distributed',false); if(out.quantity_prepared>out.quantity_received) throw new Error('لا يمكن أن تتجاوز الكمية المجهزة الكمية المستلمة'); if(out.quantity_distributed>out.quantity_received) throw new Error('لا يمكن أن تتجاوز الكمية الموزعة الكمية المستلمة'); out.quantity_remaining=computeAssetsGiftsRemaining_(out.quantity_received,out.quantity_distributed); out.return_required=parseBool_(payload.return_required); ['purchase_order_reference','custody_reference','handover_evidence','reference_file','evidence_link'].forEach(function(f){ validateAssetsGiftsUrl_(out[f],f); }); ['expected_delivery_date','actual_receiving_date','preparation_date','distribution_date','expected_return_date','actual_return_date'].forEach(function(f){ validateAssetsGiftsDate_(out[f],f); }); if(out.linked_site_id){ const site=getEventSiteLinkOptions_().find(function(s){return String(s.linked_site_id)===String(out.linked_site_id);}); if(site) out.linked_site_name=site.linked_site_name; } else { out.linked_site_id=''; out.linked_site_name=''; } if(out.linked_journey_id){ const journey=getGuestJourneyLinkOptions_().find(function(j){return String(j.linked_journey_id)===String(out.linked_journey_id);}); if(journey) out.linked_journey_title=journey.linked_journey_title; } else { out.linked_journey_id=''; out.linked_journey_title=''; } return out; }
function assetGiftDuplicateKey_(r){ return [String(r.asset_type||'').toLowerCase(),String(r.item_name||'').toLowerCase(),String(r.sku_or_reference||'NO_REFERENCE').toLowerCase(),String(r.linked_site_id||'NO_SITE').toLowerCase()].join('|'); }
function findDuplicateAssetGift_(rows,data,excludeId){ const key=assetGiftDuplicateKey_(data); return rows.some(function(r){ return assetGiftDuplicateKey_(r)===key && String(r.asset_id||'')!==String(excludeId||'') && !parseBool_(r.is_deleted); }); }
function findDuplicateAssetSerial_(rows,serial,excludeId){ const s=String(serial||'').trim().toLowerCase(); if(!s) return false; return rows.some(function(r){ return String(r.serial_number||'').trim().toLowerCase()===s && String(r.asset_id||'')!==String(excludeId||'') && !parseBool_(r.is_deleted); }); }
function createAssetGift_(payload,session){ const lock=LockService.getScriptLock(); lock.waitLock(20000); try{ const sheet=ensureAssetsGiftsSheet_(); const hi=assetsGiftsHeaderMap_(sheet); const data=cleanAssetGiftPayload_(payload); const rows=assetsGiftsRowsWithHeaders_(sheet,hi); if(findDuplicateAssetGift_(rows,data,'')) throw new Error('يوجد عنصر مكرر بنفس النوع والاسم والمرجع والموقع'); if(findDuplicateAssetSerial_(rows,data.serial_number,'')) throw new Error('الرقم التسلسلي مستخدم في سجل آخر'); const now=new Date(); const id='AG-'+Utilities.getUuid(); const actor=session.display_name||session.username; const rec=Object.assign({},data,{asset_id:id,created_by:actor,created_at:now,updated_by:actor,updated_at:now,is_deleted:false}); sheet.appendRow(hi.headers.map(function(h){return rec[h]!==undefined?rec[h]:'';})); appendAssetsGiftsAudit_('CREATE_ASSET_GIFT',session,id,{},rec); return rec; } finally{ lock.releaseLock(); } }
function updateAssetGift_(payload,session){ const lock=LockService.getScriptLock(); lock.waitLock(20000); try{ const id=String(payload.asset_id||'').trim(); if(!id) throw new Error('Missing asset_id'); const sheet=ensureAssetsGiftsSheet_(); const hi=assetsGiftsHeaderMap_(sheet); const rows=assetsGiftsRowsWithHeaders_(sheet,hi); const current=rows.find(function(r){return String(r.asset_id||'')===id&&!parseBool_(r.is_deleted);}); if(!current) throw new Error('Asset or gift not found'); requirePayloadPathAccess_(session,current); requirePayloadPathAccess_(session,Object.assign({},current,payload)); const data=cleanAssetGiftPayload_(payload); if(findDuplicateAssetGift_(rows,data,id)) throw new Error('يوجد عنصر مكرر بنفس النوع والاسم والمرجع والموقع'); if(findDuplicateAssetSerial_(rows,data.serial_number,id)) throw new Error('الرقم التسلسلي مستخدم في سجل آخر'); const oldValues={}; getAssetsGiftsWritableFields_().concat(['quantity_remaining']).forEach(function(f){ if(!hi.map[f]) return; oldValues[f]=current[f]||''; sheet.getRange(current.rowNumber,hi.map[f]).setValue(data[f]); }); const now=new Date(); if(hi.map.updated_at) sheet.getRange(current.rowNumber,hi.map.updated_at).setValue(now); if(hi.map.updated_by) sheet.getRange(current.rowNumber,hi.map.updated_by).setValue(session.display_name||session.username); const rec=Object.assign({},current,data,{updated_at:now,updated_by:session.display_name||session.username}); appendAssetsGiftsAudit_('UPDATE_ASSET_GIFT',session,id,oldValues,data); return rec; } finally{ lock.releaseLock(); } }
function deleteAssetGift_(payload,session){ const lock=LockService.getScriptLock(); lock.waitLock(20000); try{ const id=String(payload.asset_id||'').trim(); if(!id) throw new Error('Missing asset_id'); const sheet=ensureAssetsGiftsSheet_(); const hi=assetsGiftsHeaderMap_(sheet); const rows=assetsGiftsRowsWithHeaders_(sheet,hi); const current=rows.find(function(r){return String(r.asset_id||'')===id&&!parseBool_(r.is_deleted);}); if(!current) throw new Error('Asset or gift not found'); requirePayloadPathAccess_(session,current); requirePayloadPathAccess_(session,Object.assign({},current,payload)); const now=new Date(); if(hi.map.is_deleted) sheet.getRange(current.rowNumber,hi.map.is_deleted).setValue(true); if(hi.map.updated_at) sheet.getRange(current.rowNumber,hi.map.updated_at).setValue(now); if(hi.map.updated_by) sheet.getRange(current.rowNumber,hi.map.updated_by).setValue(session.display_name||session.username); const next={is_deleted:true,updated_at:now,updated_by:session.display_name||session.username}; appendAssetsGiftsAudit_('DELETE_ASSET_GIFT',session,id,current,next); return Object.assign({},current,next); } finally{ lock.releaseLock(); } }
function getGuestJourneyLinkOptions_(){ return getGuestJourneysData_().map(function(j){ return { linked_journey_id:j.journey_id||'', linked_journey_title:j.journey_title||'' }; }).filter(function(j){return j.linked_journey_id;}); }
function appendAssetsGiftsAudit_(action,session,assetId,oldValues,newValues){ appendAuditLog_({ user:session.username, updated_by:session.display_name||session.username, action:action, operation:action, record:assetId, entity_type:'Assets & Gifts', entity_id:assetId, timestamp:new Date(), previous_value:JSON.stringify(oldValues||{}), new_value:JSON.stringify(newValues||{}), result:'success', reference:'Assets & Gifts' }); }

function getEventSiteHeaders_() {
  return ['site_id','site_code','garden_name','zone_number','site_name','activation_name','track_id','latitude','longitude','exact_location','area_sqm','capacity','site_image_file_id','layout_file_id','model_3d_file_id','activation_content_summary','installation_method','dismantling_method','electricity_requirement','electrical_load','internet_requirement','lighting_requirement','guest_route','entry_points','exit_points','nearest_emergency_exit','site_owner','vendor_ref','bad_weather_alternative_plan','site_approval_status','content_approval_status','operational_status','criticality','created_at','created_by','updated_at','updated_by','audit_ref'];
}

function getEventSiteWritableFields_() {
  return ['site_code','garden_name','zone_number','site_name','activation_name','track_id','latitude','longitude','exact_location','area_sqm','capacity','site_image_file_id','layout_file_id','model_3d_file_id','activation_content_summary','installation_method','dismantling_method','electricity_requirement','electrical_load','internet_requirement','lighting_requirement','guest_route','entry_points','exit_points','nearest_emergency_exit','site_owner','vendor_ref','bad_weather_alternative_plan','site_approval_status','content_approval_status','operational_status','criticality'];
}

function getFieldExperiencePermissions_(session) {
  return {
    read: canFieldExperience_(session, 'read'),
    create: canFieldExperience_(session, 'create'),
    update: canFieldExperience_(session, 'update'),
    delete: canFieldExperience_(session, 'delete')
  };
}

function canFieldExperience_(session, op) {
  if (hasFullAccess_(session)) return true;
  const pages = normalizeAllowedPages_(session);
  if (op === 'read') return pages.indexOf('fieldExperienceCenter') !== -1 || pages.indexOf('*') !== -1;
  return pages.indexOf('field_experience_sites_' + op) !== -1 || pages.indexOf('*') !== -1;
}

function requireFieldExperiencePermission_(session, op) {
  if (canFieldExperience_(session, op)) return;
  throw new Error('Forbidden: field experience ' + op + ' permission required');
}

function getEventSitesData_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(KAG_CONFIG.eventSitesSheetName);
  if (!sheet) return [];
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();
  if (lastRow < 2 || lastColumn < 1) return [];
  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0].map(function(h) { return String(h || '').trim(); });
  const values = sheet.getRange(2, 1, lastRow - 1, lastColumn).getValues();
  return values.filter(function(row) {
    if (!row.some(function(cell) { return String(cell || '').trim() !== ''; })) return false;
    const deletedIndex = headers.indexOf('is_deleted');
    return deletedIndex === -1 || !parseBool_(row[deletedIndex]);
  }).map(function(row, index) {
    const item = {};
    headers.forEach(function(header, col) { if (header) item[header] = normalizeCell_(row[col]); });
    item.row_number = index + 2;
    return item;
  });
}

function ensureEventSitesSoftDeleteColumns_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(KAG_CONFIG.eventSitesSheetName);
  if (!sheet) throw new Error('Event Sites sheet not found');
  addMissingFieldExperienceHeaders_(sheet, ['is_deleted','deleted_at','deleted_by']);
  return sheet;
}

function getEventSitesSheetForWrite_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(KAG_CONFIG.eventSitesSheetName);
  if (!sheet) throw new Error('Event Sites sheet not found');
  return sheet;
}

function eventSiteHeaderMap_(sheet) {
  const lastColumn = sheet.getLastColumn();
  const headers = lastColumn ? sheet.getRange(1, 1, 1, lastColumn).getValues()[0].map(function(h) { return String(h || '').trim(); }) : [];
  const map = {};
  headers.forEach(function(h, i) { if (h) map[h] = i + 1; });
  return { headers: headers, map: map };
}

function cleanEventSitePayload_(payload, isCreate) {
  const allowed = getEventSiteWritableFields_();
  const out = {};
  allowed.forEach(function(field) {
    var v = payload[field];
    if (v === undefined || v === null) v = '';
    if (typeof v === 'string') v = v.replace(/<[^>]*>|javascript:|script/gi, '').replace(/\s+/g, ' ').trim();
    out[field] = v;
  });
  ['site_code','garden_name','zone_number','site_name','site_owner','operational_status'].forEach(function(field) { if (!String(out[field] || '').trim()) throw new Error('Missing required field: ' + field); });
  validateEnum_(out.operational_status, ['Not Started','In Progress','Ready','Blocked','Completed','Cancelled'], 'operational_status');
  validateEnum_(out.site_approval_status, ['','Draft','Under Review','Approved','Rejected','Needs Update'], 'site_approval_status');
  validateEnum_(out.content_approval_status, ['','Not Started','Under Review','Approved','Rejected','Needs Update'], 'content_approval_status');
  validateEnum_(out.criticality, ['','Low','Medium','High','Critical'], 'criticality');
  validateEnum_(out.electricity_requirement, ['','Not Required','Required','TBD'], 'electricity_requirement');
  validateEnum_(out.internet_requirement, ['','Not Required','Required','TBD'], 'internet_requirement');
  validateEnum_(out.lighting_requirement, ['','Not Required','Required','TBD'], 'lighting_requirement');
  validateNumberRange_(out.latitude, -90, 90, 'latitude');
  validateNumberRange_(out.longitude, -180, 180, 'longitude');
  validateNonNegativeNumber_(out.area_sqm, 'area_sqm');
  validateNonNegativeInteger_(out.capacity, 'capacity');
  return out;
}
function validateEnum_(value, allowed, field) { if (allowed.indexOf(String(value || '')) === -1) throw new Error('Invalid value for ' + field); }
function validateNumberRange_(value, min, max, field) { if (value === '') return; const n = Number(value); if (!isFinite(n) || n < min || n > max) throw new Error('Invalid value for ' + field); }
function validateNonNegativeNumber_(value, field) { if (value === '') return; const n = Number(value); if (!isFinite(n) || n < 0) throw new Error('Invalid value for ' + field); }
function validateNonNegativeInteger_(value, field) { if (value === '') return; const n = Number(value); if (!isFinite(n) || n < 0 || Math.floor(n) !== n) throw new Error('Invalid value for ' + field); }

function eventSiteRowsWithHeaders_(sheet, headerInfo) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, headerInfo.headers.length).getValues();
  return values.map(function(row, i) {
    const item = { rowNumber: i + 2, row: row };
    headerInfo.headers.forEach(function(h, c) { if (h) item[h] = normalizeCell_(row[c]); });
    return item;
  });
}

function findDuplicateEventSiteCode_(rows, code, excludeId) {
  const wanted = String(code || '').trim().toLowerCase();
  return rows.some(function(r) { return String(r.site_code || '').trim().toLowerCase() === wanted && String(r.site_id || '') !== String(excludeId || '') && !parseBool_(r.is_deleted); });
}

function createEventSite_(payload, session) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sheet = getEventSitesSheetForWrite_();
    const hi = eventSiteHeaderMap_(sheet);
    const data = cleanEventSitePayload_(payload, true);
    const rows = eventSiteRowsWithHeaders_(sheet, hi);
    if (findDuplicateEventSiteCode_(rows, data.site_code, '')) throw new Error('Duplicate site_code');
    const now = new Date();
    const siteId = 'SITE-' + Utilities.getUuid();
    const row = hi.headers.map(function(h) { return data[h] !== undefined ? data[h] : ''; });
    if (hi.map.site_id) row[hi.map.site_id - 1] = siteId;
    if (hi.map.created_at) row[hi.map.created_at - 1] = now;
    if (hi.map.created_by) row[hi.map.created_by - 1] = session.display_name || session.username;
    if (hi.map.updated_at) row[hi.map.updated_at - 1] = now;
    if (hi.map.updated_by) row[hi.map.updated_by - 1] = session.display_name || session.username;
    sheet.appendRow(row);
    const rec = Object.assign({}, data, { site_id: siteId, created_at: now, created_by: session.display_name || session.username, updated_at: now, updated_by: session.display_name || session.username });
    appendEventSiteAudit_('CREATE_EVENT_SITE', session, siteId, {}, rec);
    return rec;
  } finally { lock.releaseLock(); }
}

function updateEventSite_(payload, session) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const siteId = String(payload.site_id || '').trim(); if (!siteId) throw new Error('Missing site_id');
    const sheet = getEventSitesSheetForWrite_(); const hi = eventSiteHeaderMap_(sheet);
    const rows = eventSiteRowsWithHeaders_(sheet, hi); const current = rows.find(function(r) { return String(r.site_id || '') === siteId && !parseBool_(r.is_deleted); });
    if (!current) throw new Error('Event site not found');
    requirePayloadPathAccess_(session, current);
    requirePayloadPathAccess_(session, Object.assign({}, current, payload));
    const data = cleanEventSitePayload_(payload, false);
    if (findDuplicateEventSiteCode_(rows, data.site_code, siteId)) throw new Error('Duplicate site_code');
    const oldValues = {}; const newValues = {};
    getEventSiteWritableFields_().forEach(function(f) { if (!hi.map[f]) return; oldValues[f] = current[f] || ''; newValues[f] = data[f]; sheet.getRange(current.rowNumber, hi.map[f]).setValue(data[f]); });
    const now = new Date();
    if (hi.map.updated_at) sheet.getRange(current.rowNumber, hi.map.updated_at).setValue(now);
    if (hi.map.updated_by) sheet.getRange(current.rowNumber, hi.map.updated_by).setValue(session.display_name || session.username);
    appendEventSiteAudit_('UPDATE_EVENT_SITE', session, siteId, oldValues, newValues);
    return Object.assign({}, current, newValues, { updated_at: now, updated_by: session.display_name || session.username });
  } finally { lock.releaseLock(); }
}

function deleteEventSite_(payload, session) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const siteId = String(payload.site_id || '').trim(); if (!siteId) throw new Error('Missing site_id');
    const sheet = ensureEventSitesSoftDeleteColumns_(); const hi = eventSiteHeaderMap_(sheet);
    const rows = eventSiteRowsWithHeaders_(sheet, hi); const current = rows.find(function(r) { return String(r.site_id || '') === siteId && !parseBool_(r.is_deleted); });
    if (!current) throw new Error('Event site not found');
    requirePayloadPathAccess_(session, current);
    requirePayloadPathAccess_(session, Object.assign({}, current, payload));
    const now = new Date();
    sheet.getRange(current.rowNumber, hi.map.is_deleted).setValue(true);
    sheet.getRange(current.rowNumber, hi.map.deleted_at).setValue(now);
    sheet.getRange(current.rowNumber, hi.map.deleted_by).setValue(session.display_name || session.username);
    appendEventSiteAudit_('DELETE_EVENT_SITE', session, siteId, current, { is_deleted: true, deleted_at: now, deleted_by: session.display_name || session.username });
    return { site_id: siteId, is_deleted: true };
  } finally { lock.releaseLock(); }
}

function appendEventSiteAudit_(action, session, siteId, oldValues, newValues) {
  appendAuditLog_({ user: session.username, updated_by: session.display_name || session.username, action: action, operation: action, record: siteId, entity_type: 'Event Site', entity_id: siteId, timestamp: new Date(), old_values: oldValues, new_values: newValues, source: 'Dashboard', previous_value: JSON.stringify(oldValues || {}), new_value: JSON.stringify(newValues || {}), result: 'success' });
}


// ===== ملفات المهام واعتماد الأمانة =====
// فريق ميادين يرفع الملفات على مهام مساره (نفس صلاحيات المسار للكتابة)،
// وتُحفظ في مجلد Drive خاص لا يُشارك. الفتح والتحميل يتمّان عبر اللوحة فقط
// بعد تسجيل الدخول. الاعتماد لمن يحمل can_approve_task_files = TRUE.
const TASK_FILES_SHEET = 'Task Files';
const TASK_FILE_APPROVALS_SHEET = 'Task File Approvals';
const TASK_FILES_FOLDER_PROPERTY = 'TASK_FILES_FOLDER_ID';
const TASK_FILES_FOLDER_NAME = 'KAG - ملفات المهام';
const TASK_FILE_MAX_BYTES = 20 * 1024 * 1024;
const TASK_FILE_ALLOWED_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'dwg'];
const TASK_FILE_STATUS = { pending: 'pending', approved: 'approved', rejected: 'rejected' };

function getTaskFileHeaders_() {
  return ['file_id', 'task_code', 'task_name', 'file_name', 'mime_type', 'size_bytes', 'drive_file_id', 'uploaded_by', 'uploaded_by_username', 'uploaded_at', 'is_deleted', 'deleted_by', 'deleted_at', 'link_url', 'pm_status', 'pm_decided_by', 'pm_decided_by_username', 'pm_decided_at'];
}
function getTaskFileApprovalHeaders_() {
  return ['task_code', 'status', 'reason', 'decided_by', 'decided_by_username', 'decided_at', 'updated_at', 'approval_ref'];
}

// شغّليها مرة واحدة من محرر Apps Script: تمنح صلاحية Drive وتنشئ المجلد والشيتات.
function setupTaskFiles() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  ensureRegisterSheet_(TASK_FILES_SHEET, getTaskFileHeaders_(), ss);
  ensureRegisterSheet_(TASK_FILE_APPROVALS_SHEET, getTaskFileApprovalHeaders_(), ss);
  ensureUserAccessSheet_();
  Logger.log('مجلد ملفات المهام: ' + taskFilesFolder_().getUrl());
}

// أي حساب من الفريق (غير العميل) يرفع ملفات على أي مهمة بغض النظر عن مساره. حسابات العميل تبقى على مساراتها.
function canUploadAnyTaskFile_(session) {
  return hasFullAccess_(session) || !isClientSession_(session);
}

function requireTaskUploadAccess_(session, task, context) {
  if (canUploadAnyTaskFile_(session)) return true;
  return requireRecordPathAccess_(session, task, context);
}

function taskUploadCodesForSession_(session, rows) {
  if (canUploadAnyTaskFile_(session)) return '*';
  const codes = [];
  (rows || []).forEach(function(row) {
    try { if (sessionCanAccessRecord_(session, row, {})) codes.push(taskCodeKey_(getField_(row, WBS_FIELD_ALIASES.taskId))); } catch (ignored) {}
  });
  return codes.filter(Boolean);
}

function canApproveTaskFiles_(session) {
  return !!(session && session.can_approve_task_files === true);
}

// hide_task_files = TRUE في شيت المستخدمين يخفي ملفات المهام عن هذا المستخدم مؤقتًا
// (لا تُرسل له ولا يستطيع فتحها). الملفات نفسها تبقى محفوظة، وإزالة القيمة تعيدها فورًا.
function canViewTaskFiles_(session) {
  return !(session && session.hide_task_files === true);
}

function requireTaskFilesVisible_(session) {
  if (!canViewTaskFiles_(session)) throw new Error('Forbidden: ملفات المهام غير متاحة لهذا الحساب حاليًا.');
}

// ===== تعميد مدير المشروع للملفات =====
// كل ملف يرفعه الفريق يبدأ pm_status = pending ولا يظهر لحسابات العميل (is_client = TRUE)
// إلا بعد أن يعمّده من يحمل can_approve_internal_files = TRUE (مدير المشروع).
// الملفات القديمة بدون pm_status: تُعامل كمعمّدة إذا كانت المهمة معتمدة من الأمانة، وإلا بانتظار التعميد.
function isClientSession_(session) {
  return !!(session && session.is_client === true);
}

function canApproveInternalFiles_(session) {
  return !!(session && session.can_approve_internal_files === true);
}

function effectivePmStatus_(file, taskApprovalStatus) {
  const st = String((file && file.pm_status) || '').trim();
  if (st === TASK_FILE_STATUS.approved || st === TASK_FILE_STATUS.rejected || st === TASK_FILE_STATUS.pending) return st;
  return taskApprovalStatus === TASK_FILE_STATUS.approved ? TASK_FILE_STATUS.approved : TASK_FILE_STATUS.pending;
}

function pmFieldsForUpload_(session) {
  if (!canApproveInternalFiles_(session)) return { pm_status: TASK_FILE_STATUS.pending, pm_decided_by: '', pm_decided_by_username: '', pm_decided_at: '' };
  return { pm_status: TASK_FILE_STATUS.approved, pm_decided_by: session.display_name || session.username, pm_decided_by_username: session.username, pm_decided_at: new Date() };
}

// ما يراه كل مستخدم من ملخص ملفات مهمة واحدة.
function taskFileSummaryItemForSession_(item, session) {
  if (!item || !canViewTaskFiles_(session)) return null;
  if (!isClientSession_(session)) return item;
  const files = (item.files || []).filter(function(f) { return f.pm_status === TASK_FILE_STATUS.approved; }).map(function(f) {
    return { link_url: f.link_url, file_id: f.file_id, file_name: f.file_name, mime_type: f.mime_type, size_bytes: f.size_bytes, uploaded_by: f.uploaded_by, uploaded_at: f.uploaded_at };
  });
  let status = item.status;
  if (!files.length && status === TASK_FILE_STATUS.pending) status = '';
  if (!files.length && !status) return null;
  return { status: status, files: files, reason: item.reason, decided_by: item.decided_by, decided_at: item.decided_at };
}

function taskFilesSummaryForSession_(summary, session) {
  if (!canViewTaskFiles_(session)) return {};
  if (!isClientSession_(session)) return summary || {};
  const out = {};
  Object.keys(summary || {}).forEach(function(code) {
    const item = taskFileSummaryItemForSession_(summary[code], session);
    if (item) out[code] = item;
  });
  return out;
}

function decideTaskFilePm_(payload, session) {
  if (!canApproveInternalFiles_(session)) throw new Error('Forbidden: تعميد الملفات متاح لمدير المشروع فقط.');
  const decision = String(payload.decision || '').trim();
  if ([TASK_FILE_STATUS.approved, TASK_FILE_STATUS.rejected].indexOf(decision) === -1) throw new Error('قرار غير معروف.');
  const fileId = String(payload.file_id || '').trim();
  if (!fileId) throw new Error('معرّف الملف مطلوب.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const filesSheet = ensureRegisterSheet_(TASK_FILES_SHEET, getTaskFileHeaders_(), ss);
    const file = readSheetObjects_(filesSheet).rows.filter(function(r) { return r.file_id === fileId && !parseBool_(r.is_deleted); })[0];
    if (!file) throw new Error('الملف غير موجود.');
    const code = taskCodeKey_(file.task_code);
    const approvalsSheet = ensureRegisterSheet_(TASK_FILE_APPROVALS_SHEET, getTaskFileApprovalHeaders_(), ss);
    const approval = taskApprovalRecord_(code, readSheetObjects_(approvalsSheet).rows);
    const current = effectivePmStatus_(file, approval ? approval.status : '');
    // التعميد نهائي: بعد ظهور الملف للعميل لا يمكن سحبه من هنا.
    if (current === TASK_FILE_STATUS.approved) throw new Error('الملف معمّد مسبقًا؛ التعميد نهائي.');
    const now = new Date();
    const updated = Object.assign({}, file, { pm_status: decision, pm_decided_by: session.display_name || session.username, pm_decided_by_username: session.username, pm_decided_at: now });
    writeSheetObjectRow_(filesSheet, sheetHeaders_(filesSheet), updated, file._row);
    // بعد التعميد يصير للأمانة ملف جديد تراجعه؛ نرجع حالة اعتمادها إلى «بانتظار الاعتماد».
    if (decision === TASK_FILE_STATUS.approved && (!approval || (approval.status !== TASK_FILE_STATUS.pending && approval.status !== TASK_FILE_STATUS.approved))) {
      setTaskApprovalStatus_(approvalsSheet, code, TASK_FILE_STATUS.pending, '', null, approval);
    }
    appendAuditLog_({ action: 'task_file_pm_decision', operation: decision === TASK_FILE_STATUS.approved ? 'تعميد ملف مهمة من مدير المشروع' : 'رفض ملف مهمة من مدير المشروع', updated_by: updated.pm_decided_by, record: code, reference: file.file_name, previous_value: current, new_value: decision, status: 'success' }, ss);
    return { task_code: code, summary: taskFileSummaryItemForSession_(buildTaskFilesSummary_(ss)[code] || null, session) };
  } finally {
    lock.releaseLock();
  }
}

function taskCodeKey_(code) { return String(code || '').replace(/\*/g, '').trim(); }

function readSheetObjects_(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return { headers: values[0] || [], rows: [] };
  const headers = values[0].map(function(h) { return normalizeHeader_(h); });
  const rows = [];
  for (var i = 1; i < values.length; i++) {
    if (!values[i].some(function(cell) { return String(cell || '').trim() !== ''; })) continue;
    const item = { _row: i + 1 };
    // قيم خام (بدون تحويل التواريخ لنص) حتى لا تضيع الأوقات عند إعادة الكتابة.
    headers.forEach(function(h, c) { if (h) item[h] = values[i][c]; });
    rows.push(item);
  }
  return { headers: headers, rows: rows };
}

function writeSheetObjectRow_(sheet, headers, record, rowNumber) {
  const row = headers.map(function(h) { return Object.prototype.hasOwnProperty.call(record, h) ? record[h] : ''; });
  if (rowNumber) sheet.getRange(rowNumber, 1, 1, row.length).setValues([row]);
  else sheet.appendRow(row);
}

function sheetHeaders_(sheet) {
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function(h) { return normalizeHeader_(h); });
}

function findWbsTaskByCode_(code) {
  const key = taskCodeKey_(code);
  if (!key) throw new Error('كود المهمة مطلوب.');
  const rows = getTaskRows_();
  const matches = rows.filter(function(row) { return taskCodeKey_(getField_(row, WBS_FIELD_ALIASES.taskId)) === key; });
  if (!matches.length) throw new Error('المهمة غير موجودة: ' + key);
  return { task: matches[0], context: buildPathAuthorizationContext_(rows, {}) };
}

function taskFilesFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(TASK_FILES_FOLDER_PROPERTY);
  if (id) { try { return DriveApp.getFolderById(id); } catch (err) { Logger.log('[task_files] stored folder missing: ' + err); } }
  const folder = DriveApp.createFolder(TASK_FILES_FOLDER_NAME);
  props.setProperty(TASK_FILES_FOLDER_PROPERTY, folder.getId());
  return folder;
}

function taskSubFolder_(code) {
  const root = taskFilesFolder_();
  const name = taskCodeKey_(code);
  const existing = root.getFoldersByName(name);
  return existing.hasNext() ? existing.next() : root.createFolder(name);
}

function taskApprovalRecord_(code, approvalRows) {
  const key = taskCodeKey_(code);
  return (approvalRows || []).filter(function(r) { return taskCodeKey_(r.task_code) === key; })[0] || null;
}

function activeTaskFiles_(code, fileRows) {
  const key = taskCodeKey_(code);
  return (fileRows || []).filter(function(r) { return taskCodeKey_(r.task_code) === key && !parseBool_(r.is_deleted); });
}

function setTaskApprovalStatus_(sheet, code, status, reason, session, existing, extra) {
  const headers = sheetHeaders_(sheet);
  const now = new Date();
  const record = Object.assign(existing ? Object.assign({}, existing) : { task_code: taskCodeKey_(code) }, extra || {});
  record.status = status;
  record.updated_at = now;
  if (session) {
    record.reason = reason || '';
    record.decided_by = session.display_name || session.username;
    record.decided_by_username = session.username;
    record.decided_at = now;
  }
  writeSheetObjectRow_(sheet, headers, record, existing && existing._row);
  return record;
}

function uploadTaskFile_(payload, session) {
  requireTaskFilesVisible_(session);
  const found = findWbsTaskByCode_(payload.task_code);
  requireTaskUploadAccess_(session, found.task, found.context);
  const fileName = String(payload.file_name || '').replace(/[\\\/:*?"<>|\u0000-\u001F]/g, ' ').trim().slice(0, 180);
  if (!fileName) throw new Error('اسم الملف مطلوب.');
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  if (TASK_FILE_ALLOWED_EXTENSIONS.indexOf(ext) === -1) throw new Error('نوع الملف غير مسموح. المسموح: ' + TASK_FILE_ALLOWED_EXTENSIONS.join(', '));
  const bytes = Utilities.base64Decode(String(payload.data_base64 || '').replace(/^data:[^,]*,/, ''));
  if (!bytes.length) throw new Error('الملف فارغ.');
  if (bytes.length > TASK_FILE_MAX_BYTES) throw new Error('حجم الملف أكبر من 20 ميجا.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const approvalsSheet = ensureRegisterSheet_(TASK_FILE_APPROVALS_SHEET, getTaskFileApprovalHeaders_(), ss);
    const approval = taskApprovalRecord_(payload.task_code, readSheetObjects_(approvalsSheet).rows);
    if (approval && approval.status === TASK_FILE_STATUS.approved) throw new Error('المهمة معتمدة؛ لا يمكن رفع ملفات جديدة.');
    const code = taskCodeKey_(getField_(found.task, WBS_FIELD_ALIASES.taskId));
    const mime = String(payload.mime_type || '').trim() || 'application/octet-stream';
    const driveFile = taskSubFolder_(code).createFile(Utilities.newBlob(bytes, mime, fileName));
    const filesSheet = ensureRegisterSheet_(TASK_FILES_SHEET, getTaskFileHeaders_(), ss);
    const now = new Date();
    const record = {
      file_id: 'TF-' + Utilities.getUuid().slice(0, 8).toUpperCase(),
      task_code: code,
      task_name: String(getField_(found.task, WBS_FIELD_ALIASES.taskName) || ''),
      file_name: fileName, mime_type: mime, size_bytes: bytes.length,
      drive_file_id: driveFile.getId(),
      uploaded_by: session.display_name || session.username, uploaded_by_username: session.username,
      uploaded_at: now, is_deleted: false, deleted_by: '', deleted_at: ''
    };
    Object.assign(record, pmFieldsForUpload_(session));
    writeSheetObjectRow_(filesSheet, sheetHeaders_(filesSheet), record);
    if (record.pm_status === TASK_FILE_STATUS.approved && (!approval || approval.status !== TASK_FILE_STATUS.pending)) setTaskApprovalStatus_(approvalsSheet, code, TASK_FILE_STATUS.pending, '', null, approval);
    appendAuditLog_({ action: 'task_file_upload', operation: 'رفع ملف مهمة', updated_by: record.uploaded_by, record: code, new_value: fileName, status: 'success' }, ss);
    return { task_code: code, file: publicTaskFile_(record), summary: taskFileSummaryItemForSession_(buildTaskFilesSummary_(ss)[code] || null, session) };
  } finally {
    lock.releaseLock();
  }
}

// رابط Google Drive للملفات الكبيرة: يُحفظ الرابط فقط، وصلاحيات المشاركة تُدار من Drive.
const TASK_FILE_LINK_RE = /^https:\/\/(drive|docs)\.google\.com\/[^\s<>"']+$/i;

function addTaskFileLink_(payload, session) {
  requireTaskFilesVisible_(session);
  const found = findWbsTaskByCode_(payload.task_code);
  requireTaskUploadAccess_(session, found.task, found.context);
  const url = String(payload.url || '').trim();
  if (!TASK_FILE_LINK_RE.test(url) || url.length > 1000) throw new Error('الرابط يجب أن يكون من Google Drive أو Google Docs.');
  let title = String(payload.title || '').replace(/[\u0000-\u001F]/g, ' ').trim().slice(0, 180);
  if (!title) title = 'رابط Google Drive';
  if (/^[=+\-@]/.test(title)) title = "'" + title;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const approvalsSheet = ensureRegisterSheet_(TASK_FILE_APPROVALS_SHEET, getTaskFileApprovalHeaders_(), ss);
    const approval = taskApprovalRecord_(payload.task_code, readSheetObjects_(approvalsSheet).rows);
    if (approval && approval.status === TASK_FILE_STATUS.approved) throw new Error('المهمة معتمدة؛ لا يمكن إضافة روابط جديدة.');
    const code = taskCodeKey_(getField_(found.task, WBS_FIELD_ALIASES.taskId));
    const filesSheet = ensureRegisterSheet_(TASK_FILES_SHEET, getTaskFileHeaders_(), ss);
    const record = {
      file_id: 'TF-' + Utilities.getUuid().slice(0, 8).toUpperCase(),
      task_code: code, task_name: String(getField_(found.task, WBS_FIELD_ALIASES.taskName) || ''),
      file_name: title, mime_type: 'link/google-drive', size_bytes: 0, drive_file_id: '',
      uploaded_by: session.display_name || session.username, uploaded_by_username: session.username,
      uploaded_at: new Date(), is_deleted: false, deleted_by: '', deleted_at: '', link_url: url
    };
    Object.assign(record, pmFieldsForUpload_(session));
    writeSheetObjectRow_(filesSheet, sheetHeaders_(filesSheet), record);
    if (record.pm_status === TASK_FILE_STATUS.approved && (!approval || approval.status !== TASK_FILE_STATUS.pending)) setTaskApprovalStatus_(approvalsSheet, code, TASK_FILE_STATUS.pending, '', null, approval);
    appendAuditLog_({ action: 'task_file_link_add', operation: 'إضافة رابط Drive لمهمة', updated_by: record.uploaded_by, record: code, new_value: title + ' — ' + url, status: 'success' }, ss);
    return { task_code: code, summary: taskFileSummaryItemForSession_(buildTaskFilesSummary_(ss)[code] || null, session) };
  } finally {
    lock.releaseLock();
  }
}

function deleteTaskFile_(payload, session) {
  requireTaskFilesVisible_(session);
  const fileId = String(payload.file_id || '').trim();
  if (!fileId) throw new Error('معرّف الملف مطلوب.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const filesSheet = ensureRegisterSheet_(TASK_FILES_SHEET, getTaskFileHeaders_(), ss);
    const file = readSheetObjects_(filesSheet).rows.filter(function(r) { return r.file_id === fileId && !parseBool_(r.is_deleted); })[0];
    if (!file) throw new Error('الملف غير موجود.');
    const found = findWbsTaskByCode_(file.task_code);
    // صاحب الملف يحذف ملفه دائمًا؛ غيره يحتاج صلاحية على مسار المهمة.
    const ownFile = String(file.uploaded_by_username || '').trim().toLowerCase() === String(session.username || '').trim().toLowerCase();
    if (!ownFile) requireRecordPathAccess_(session, found.task, found.context);
    const approvalsSheet = ensureRegisterSheet_(TASK_FILE_APPROVALS_SHEET, getTaskFileApprovalHeaders_(), ss);
    const approval = taskApprovalRecord_(file.task_code, readSheetObjects_(approvalsSheet).rows);
    if (approval && approval.status === TASK_FILE_STATUS.approved) throw new Error('المهمة معتمدة؛ لا يمكن حذف ملفاتها.');
    const updated = Object.assign({}, file, { is_deleted: true, deleted_by: session.display_name || session.username, deleted_at: new Date() });
    writeSheetObjectRow_(filesSheet, sheetHeaders_(filesSheet), updated, file._row);
    if (file.drive_file_id) { try { DriveApp.getFileById(file.drive_file_id).setTrashed(true); } catch (err) { Logger.log('[task_files] trash failed: ' + err); } }
    appendAuditLog_({ action: 'task_file_delete', operation: 'حذف ملف مهمة', updated_by: updated.deleted_by, record: file.task_code, previous_value: file.file_name, status: 'success' }, ss);
    return { task_code: taskCodeKey_(file.task_code), summary: taskFileSummaryItemForSession_(buildTaskFilesSummary_(ss)[taskCodeKey_(file.task_code)] || null, session) };
  } finally {
    lock.releaseLock();
  }
}

function downloadTaskFile_(payload, session) {
  if (!session || !session.username) throw new Error('Unauthorized');
  requirePageAccess_(session, 'tasks');
  requireTaskFilesVisible_(session);
  const fileId = String(payload.file_id || '').trim();
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(TASK_FILES_SHEET);
  if (!sheet) throw new Error('الملف غير موجود.');
  const file = readSheetObjects_(sheet).rows.filter(function(r) { return r.file_id === fileId && !parseBool_(r.is_deleted); })[0];
  if (!file) throw new Error('الملف غير موجود.');
  if (isClientSession_(session)) {
    const apSheet = ss.getSheetByName(TASK_FILE_APPROVALS_SHEET);
    const ap = apSheet ? taskApprovalRecord_(file.task_code, readSheetObjects_(apSheet).rows) : null;
    if (effectivePmStatus_(file, ap ? ap.status : '') !== TASK_FILE_STATUS.approved) throw new Error('الملف غير موجود.');
  }
  if (!file.drive_file_id) throw new Error('هذا رابط Drive؛ افتحه من زر «فتح الرابط».');
  const blob = DriveApp.getFileById(file.drive_file_id).getBlob();
  appendAuditLog_({ action: 'task_file_download', operation: 'فتح/تحميل ملف مهمة', updated_by: session.display_name || session.username, record: file.task_code, reference: file.file_name, status: 'success' }, ss);
  return { file_id: fileId, file_name: file.file_name, mime_type: blob.getContentType() || file.mime_type, data_base64: Utilities.base64Encode(blob.getBytes()) };
}

function decideTaskFiles_(payload, session) {
  if (!canApproveTaskFiles_(session)) throw new Error('Forbidden: اعتماد الملفات متاح لأصحاب صلاحية الاعتماد فقط.');
  requireTaskFilesVisible_(session);
  const decision = String(payload.decision || '').trim();
  // الاعتماد نهائي؛ لا يوجد قرار لإلغائه أو تحويله إلى «غير معتمد».
  if (['approved', 'rejected'].indexOf(decision) === -1) throw new Error('قرار غير معروف.');
  const reason = String(payload.reason || '').replace(/\r\n?/g, '\n').trim().slice(0, 1000).replace(/^([=+\-@])/, "'$1");
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let mailJob = null;
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const code = taskCodeKey_(payload.task_code);
    const wbsTask = findWbsTaskByCode_(code).task;
    const filesSheet = ensureRegisterSheet_(TASK_FILES_SHEET, getTaskFileHeaders_(), ss);
    const files = activeTaskFiles_(code, readSheetObjects_(filesSheet).rows);
    const approvalsSheet = ensureRegisterSheet_(TASK_FILE_APPROVALS_SHEET, getTaskFileApprovalHeaders_(), ss);
    const approvalRows = readSheetObjects_(approvalsSheet).rows;
    const approval = taskApprovalRecord_(code, approvalRows);
    const current = approval ? approval.status : '';
    const reviewable = isClientSession_(session) ? files.filter(function(f) { return effectivePmStatus_(f, current) === TASK_FILE_STATUS.approved; }) : files;
    if (!reviewable.length) throw new Error('لا توجد ملفات مرفوعة لهذه المهمة.');
    if (current === TASK_FILE_STATUS.approved) throw new Error('المهمة معتمدة؛ الاعتماد نهائي ولا يمكن تغييره.');
    const nextStatus = decision;
    // رقم مرجعي تسلسلي لكل اعتماد (KAG-APR-0001، 0002…) يُحفظ في عمود approval_ref.
    const ref = decision === 'approved' ? nextAmanahApprovalRef_(approvalRows) : '';
    setTaskApprovalStatus_(approvalsSheet, code, nextStatus, reason, session, approval, ref ? { approval_ref: ref } : null);
    if (decision === 'approved') {
      mailJob = { ss: ss, code: code, ref: ref, taskName: String(getField_(wbsTask, WBS_FIELD_ALIASES.taskName) || ''), path: String(getField_(wbsTask, WBS_FIELD_ALIASES.mainPath) || ''),
        approverName: session.display_name || session.username, approverTitle: amanahApproverTitle_(ss, session), approverEmail: amanahApproverEmail_(ss, session), at: new Date() };
    }
    appendAuditLog_({ action: 'task_file_decision', operation: decision === 'approved' ? 'اعتماد ملفات مهمة' : 'عدم اعتماد ملفات مهمة', updated_by: session.display_name || session.username, record: code, previous_value: current, new_value: nextStatus, notes: reason, status: 'success' }, ss);
    return { task_code: code, summary: taskFileSummaryItemForSession_(buildTaskFilesSummary_(ss)[code] || null, session) };
  } finally {
    lock.releaseLock();
    if (mailJob) sendAmanahApprovalEmails_(mailJob);
  }
}

function publicTaskFile_(r) {
  const at = r.uploaded_at instanceof Date ? r.uploaded_at.toISOString() : String(r.uploaded_at || '');
  const pmAt = r.pm_decided_at instanceof Date ? r.pm_decided_at.toISOString() : String(r.pm_decided_at || '');
  return { link_url: String(r.link_url || ''), file_id: String(r.file_id || ''), file_name: String(r.file_name || ''), mime_type: r.mime_type, size_bytes: Number(r.size_bytes) || 0, uploaded_by: r.uploaded_by, uploaded_at: at, pm_status: String(r.pm_status || ''), pm_decided_by: String(r.pm_decided_by || ''), pm_decided_at: pmAt };
}

// ملخص لكل مهمة: الحالة وآخر قرار وقائمة الملفات (بدون محتوى الملفات).
function buildTaskFilesSummary_(ss) {
  const summary = {};
  const filesSheet = ss.getSheetByName(TASK_FILES_SHEET);
  if (filesSheet) {
    readSheetObjects_(filesSheet).rows.forEach(function(r) {
      if (parseBool_(r.is_deleted)) return;
      const code = taskCodeKey_(r.task_code); if (!code) return;
      (summary[code] = summary[code] || { status: '', files: [] }).files.push(publicTaskFile_(r));
    });
  }
  const approvalsSheet = ss.getSheetByName(TASK_FILE_APPROVALS_SHEET);
  if (approvalsSheet) {
    readSheetObjects_(approvalsSheet).rows.forEach(function(r) {
      const code = taskCodeKey_(r.task_code); if (!code) return;
      const item = summary[code] = summary[code] || { status: '', files: [] };
      item.status = String(r.status || '');
      item.reason = String(r.reason || '');
      item.decided_by = String(r.decided_by || '');
      item.decided_at = r.decided_at instanceof Date ? r.decided_at.toISOString() : String(r.decided_at || '');
    });
  }
  Object.keys(summary).forEach(function(code) {
    const item = summary[code];
    if (!item.files.length && item.status === TASK_FILE_STATUS.pending) item.status = '';
    if (item.files.length && !item.status) item.status = TASK_FILE_STATUS.pending;
    item.files.forEach(function(f) { f.pm_status = effectivePmStatus_(f, item.status); });
  });
  return summary;
}

// ===== ملاحظة متابعة الأمانة =====
// عمود نصي في شيت WBS بجانب "مسؤول المتابعة من الأمانة". الكتابة فيه محصورة
// بالمستخدمين الذين يحملون can_edit_amanah_note = TRUE في User Access Matrix.
const AMANAH_NOTE_HEADER = 'ملاحظة متابعة الأمانة';
const AMANAH_NOTE_MAX_LENGTH = 1000;
const AMANAH_NOTE_HEADER_ALIASES = ['ملاحظة متابعة الأمانة', 'ملاحظات متابعة الأمانة', 'amanah_follow_up_note'];
const AMANAH_OWNER_HEADER_ALIASES = ['مسؤول المتابعة من الأمانة', 'amanah_follow_up_owner'];

function amanahHeaderKey_(value) {
  return normalizeHeader_(String(value || '')
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي'));
}

function findAmanahHeaderColumn_(headers, aliases) {
  const wanted = aliases.map(amanahHeaderKey_);
  for (var i = 0; i < headers.length; i++) {
    if (wanted.indexOf(amanahHeaderKey_(headers[i])) !== -1) return i;
  }
  return -1;
}

function canEditAmanahNote_(session) {
  return !!(session && session.can_edit_amanah_note === true);
}

function sanitizeAmanahNote_(value) {
  let note = String(value === null || value === undefined ? '' : value)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  if (note.length > AMANAH_NOTE_MAX_LENGTH) throw new Error('الملاحظة أطول من ' + AMANAH_NOTE_MAX_LENGTH + ' حرف.');
  // يمنع تفسير النص كمعادلة داخل Google Sheets.
  if (/^[=+\-@]/.test(note)) note = "'" + note;
  return note;
}

function updateAmanahFollowUpNote_(payload, session) {
  if (!canEditAmanahNote_(session)) throw new Error('Forbidden: تعديل ملاحظة متابعة الأمانة متاح لمنسوبي الأمانة فقط.');
  const taskCode = String(payload.task_code || payload.task_id || '').trim();
  if (!taskCode) throw new Error('كود المهمة مطلوب.');
  const note = sanitizeAmanahNote_(payload.note);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = findTaskSheet_(ss);
    let lastColumn = sheet.getLastColumn();
    const headers = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0];
    let noteColumn = findAmanahHeaderColumn_(headers, AMANAH_NOTE_HEADER_ALIASES);
    if (noteColumn === -1) {
      const ownerColumn = findAmanahHeaderColumn_(headers, AMANAH_OWNER_HEADER_ALIASES);
      if (ownerColumn !== -1) {
        sheet.insertColumnAfter(ownerColumn + 1);
        noteColumn = ownerColumn + 1;
      } else {
        noteColumn = lastColumn;
      }
      sheet.getRange(1, noteColumn + 1).setValue(AMANAH_NOTE_HEADER);
      lastColumn = sheet.getLastColumn();
    }
    const normalizedHeaders = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0].map(normalizeHeader_);
    const codeAliases = WBS_FIELD_ALIASES.taskId.map(normalizeHeader_);
    const codeColumn = normalizedHeaders.findIndex(function(header) { return codeAliases.indexOf(header) !== -1; });
    if (codeColumn === -1) throw new Error('عمود كود المهمة غير موجود في شيت WBS.');
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) throw new Error('المهمة غير موجودة.');
    const codes = sheet.getRange(2, codeColumn + 1, lastRow - 1, 1).getDisplayValues();
    const stripHold = function(value) { return String(value || '').replace(/\*/g, '').trim(); };
    const matches = [];
    codes.forEach(function(row, index) {
      const code = String(row[0] || '').trim();
      if (code === taskCode || (stripHold(code) && stripHold(code) === stripHold(taskCode))) matches.push(index + 2);
    });
    if (!matches.length) throw new Error('المهمة غير موجودة: ' + taskCode);
    if (matches.length > 1) throw new Error('كود المهمة مكرر في الشيت؛ صحّح التكرار ثم أعد المحاولة: ' + taskCode);
    const cell = sheet.getRange(matches[0], noteColumn + 1);
    const previous = String(cell.getDisplayValue() || '');
    cell.setValue(note);
    const savedNote = String(cell.getDisplayValue() || '');
    const now = new Date();
    appendAuditLog_({
      action: 'update_amanah_follow_up_note',
      operation: 'ملاحظة متابعة الأمانة',
      updated_by: session.display_name || session.username,
      record: taskCode,
      previous_value: previous,
      new_value: savedNote,
      status: 'success'
    }, ss);
    return {
      task_code: taskCode,
      note: savedNote,
      header: AMANAH_NOTE_HEADER,
      updated_by: session.display_name || session.username,
      updated_at: now.toISOString()
    };
  } finally {
    lock.releaseLock();
  }
}

function getTaskEscalationHeaders_() {
  return ['Escalation ID', 'Task ID', 'Task Name', 'Current Owner', 'Escalated By Username', 'Escalated By Name', 'Escalated To Username', 'Escalated To Name', 'Escalation Date', 'Reason', 'Notes', 'Status', 'Email To', 'Email CC', 'Email BCC', 'Email Status', 'Email Sent At', 'Email Error', 'Created At'];
}

function isOverdueTaskEscalationUser_(session) {
  const username = String((session && session.username) || '').trim().toLowerCase();
  return ['atheer', 'ahmad.amoudi', 'abdulaziz.obaid'].indexOf(username) !== -1;
}

function requireOverdueTaskEscalationUser_(session) {
  if (isOverdueTaskEscalationUser_(session)) return;
  throw new Error('ليس لديك صلاحية تنفيذ التصعيد.');
}

function isTaskOverdueForEscalation_(task) {
  if (/مكتمل|completed|done|closed/i.test(String(getField_(task, WBS_FIELD_ALIASES.status) || ''))) return false;
  const status = String(getField_(task, WBS_FIELD_ALIASES.status) || '').trim().toLowerCase();
  const normalizedStatus = status.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const inProgress = ['قيد التنفيذ', 'جاري التنفيذ', 'in progress', 'active'].indexOf(normalizedStatus) !== -1;
  const notStarted = ['لم تبدا', 'not started', 'pending'].indexOf(normalizedStatus) !== -1;
  if (!inProgress && !notStarted) return false;
  const dueRaw = getField_(task, WBS_FIELD_ALIASES.plannedEnd);
  if (!dueRaw) return false;
  const due = new Date(dueRaw);
  if (isNaN(due.getTime())) return false;
  const todayKey = Utilities.formatDate(new Date(), KAG_CONFIG.timezone, 'yyyy-MM-dd');
  const dueKey = Utilities.formatDate(due, KAG_CONFIG.timezone, 'yyyy-MM-dd');
  return dueKey < todayKey;
}

function findOfficialTaskForEscalation_(taskId) {
  const wanted = String(taskId || '').trim();
  if (!wanted) throw new Error('Missing task_id');
  const taskRead = readOfficialWbsTasks_(SpreadsheetApp.openById(SPREADSHEET_ID));
  const task = taskRead.rows.find(function(row) {
    return String(getField_(row, WBS_FIELD_ALIASES.taskId) || row.row_number || '').trim() === wanted;
  });
  if (!task) throw new Error('Task not found');
  return task;
}

function isValidEmail_(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function getOfficialUserForEscalation_(username, ss) {
  const sheet = (ss || SpreadsheetApp.openById(SPREADSHEET_ID)).getSheetByName(KAG_CONFIG.usersSheetName);
  if (!sheet) throw new Error('تعذر قراءة User Access Matrix.');
  const rows = readRegisterRowsFromSheet_(sheet, KAG_CONFIG.usersSheetName);
  const user = rows.find(function(row) { return String(row.username || '').trim().toLowerCase() === username; });
  if (!user) throw new Error('المستخدم المعتمد غير موجود في User Access Matrix: ' + username);
  return user;
}

function resolveOverdueEscalationRoute_(session, requestedUsername, ss) {
  requireOverdueTaskEscalationUser_(session);
  const actorUsername = String(session.username || '').trim().toLowerCase();
  var targetUsername = '';
  if (actorUsername === 'ahmad.amoudi') targetUsername = 'abdulaziz.obaid';
  if (actorUsername === 'abdulaziz.obaid') targetUsername = 'ahmad.amoudi';
  if (actorUsername === 'atheer') {
    targetUsername = String(requestedUsername || '').trim().toLowerCase();
    if (['ahmad.amoudi', 'abdulaziz.obaid'].indexOf(targetUsername) === -1) throw new Error('يجب على أثير اختيار أحمد العامودي أو عبدالعزيز العبيد.');
  }
  if (!targetUsername || targetUsername === actorUsername) throw new Error('لا يجوز للمستخدم التصعيد إلى نفسه.');
  const target = getOfficialUserForEscalation_(targetUsername, ss);
  const atheer = getOfficialUserForEscalation_('atheer', ss);
  if (!isValidEmail_(target.email)) throw new Error('بريد مستلم التصعيد مفقود أو غير صالح في User Access Matrix.');
  if (!isValidEmail_(atheer.email)) throw new Error('بريد أثير الثبيتي مفقود أو غير صالح في User Access Matrix.');
  return { target: target, atheer: atheer, cc: '' };
}

function buildOverdueEscalationClientConfig_(session, ss) {
  if (!isOverdueTaskEscalationUser_(session)) return { allowed: false };
  const username = String(session.username || '').toLowerCase();
  const choices = username === 'atheer' ? ['ahmad.amoudi', 'abdulaziz.obaid'] : [username === 'ahmad.amoudi' ? 'abdulaziz.obaid' : 'ahmad.amoudi'];
  return { allowed: true, actor_username: username, recipients: choices.map(function(u) { const x = getOfficialUserForEscalation_(u, ss); return { username: u, display_name: x.display_name || u, email: x.email || '' }; }), bcc: (function() { const x = getOfficialUserForEscalation_('atheer', ss); return { display_name: x.display_name || 'أثير الثبيتي', email: x.email || '' }; })() };
}

function buildOverdueTaskEscalationEmail_(item) {
  const body = [
    'الأستاذ/ة ' + item.escalated_to_name + ' المحترم/ة،',
    '',
    'نفيدكم بأنه تم تصعيد المهمة الموضحة أدناه نظرًا لتجاوز تاريخ الاستحقاق، ونأمل الاطلاع واتخاذ الإجراء المناسب.',
    '',
    'اسم المشروع: ' + (item.project || '-'),
    'كود المهمة: ' + (item.task_id || '-'),
    'اسم المهمة: ' + (item.task_name || '-'),
    'المسار: ' + (item.path || '-'),
    'المسؤول الحالي: ' + (item.current_owner || '-'),
    'تاريخ البداية المخطط: ' + (item.planned_start || '-'),
    'تاريخ النهاية المخطط: ' + (item.due_date || '-'),
    'عدد أيام التأخير: ' + (item.delay_days || '0'),
    'الحالة الحالية: ' + (item.task_status || '-'),
    'سبب التصعيد: ' + (item.reason || '-'),
    'الملاحظات: ' + (item.notes || '-'),
    'تم التصعيد بواسطة: ' + (item.escalated_by_name || '-'),
    'تم التصعيد إلى: ' + (item.escalated_to_name || '-'),
    'تاريخ ووقت التصعيد: ' + (item.escalation_date || '-'),
    item.task_url ? ('رابط المهمة أو المنصة: ' + item.task_url) : '',
    '',
    'تم تنفيذ التصعيد بواسطة: ' + (item.escalated_by_name || '-'),
    'تاريخ التصعيد: ' + (item.escalation_date || '-'),
    '',
    'هذا إشعار آلي صادر من منصة Mayadeen.'
  ].filter(function(line) { return line !== ''; }).join('\n\n');
  const htmlBody = '<div dir="rtl" style="direction:rtl;text-align:right;white-space:pre-wrap;font-family:Arial,Tahoma,sans-serif;line-height:1.8;color:#222">' + escapeHtmlEmail_(body) + '</div>';
  return { subject: 'تصعيد مهمة متأخرة | ' + item.task_id + ' | ' + item.task_name, body: body, htmlBody: htmlBody };
}

function escapeHtmlEmail_(value) {
  return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function escalateOverdueTask_(payload, session) {
  requireOverdueTaskEscalationUser_(session);
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const task = findOfficialTaskForEscalation_(payload.task_id || payload.taskId);
  requireRecordPathAccess_(session, task, buildPathAuthorizationContext_([task], {}));
  if (!isTaskOverdueForEscalation_(task)) throw new Error('لا يمكن تصعيد مهمة غير متأخرة.');
  const route = resolveOverdueEscalationRoute_(session, payload.escalated_to, ss);
  const sheet = ensureRegisterSheet_(KAG_CONFIG.taskEscalationsSheetName, getTaskEscalationHeaders_());
  const now = new Date();
  const escalationId = 'TES-' + Utilities.getUuid();
  const taskId = String(getField_(task, WBS_FIELD_ALIASES.taskId) || '').trim();
  const taskName = String(getField_(task, WBS_FIELD_ALIASES.taskName) || '').trim();
  const currentOwner = String(getField_(task, WBS_FIELD_ALIASES.owner) || '').trim();
  const actor = session.display_name || session.username;
  const escalationDate = Utilities.formatDate(now, KAG_CONFIG.timezone, 'yyyy-MM-dd HH:mm:ss');
  const existing = getTaskEscalationRows_(ss).some(function(row) { return String(row.itemId) === taskId && String(row.toUsername) === String(route.target.username) && String(row.status).toLowerCase() === 'open'; });
  if (existing) throw new Error('يوجد تصعيد مفتوح مسبقًا لنفس المهمة ونفس المستلم.');
  const item = {
    escalation_id: escalationId,
    task_id: taskId,
    task_name: taskName,
    current_owner: currentOwner,
    escalated_by_username: String(session.username || '').toLowerCase(), escalated_by_name: actor,
    escalated_to_username: String(route.target.username), escalated_to_name: route.target.display_name || route.target.username,
    escalation_date: escalationDate,
    reason: String(payload.reason || '').trim() || 'تجاوز تاريخ الاستحقاق',
    notes: String(payload.notes || '').trim(),
    status: 'Open',
    created_at: now,
    due_date: getField_(task, WBS_FIELD_ALIASES.plannedEnd) || '', planned_start: getField_(task, WBS_FIELD_ALIASES.plannedStart) || '',
    project: getField_(task, ['اسم المشروع', 'project', 'project_name']) || '', path: getField_(task, WBS_FIELD_ALIASES.mainPath) || '',
    delay_days: getField_(task, WBS_FIELD_ALIASES.delayDays) || '', task_status: getField_(task, WBS_FIELD_ALIASES.status) || getField_(task, WBS_FIELD_ALIASES.computedStatus) || '',
    task_url: String(payload.task_url || '').trim(), email_to: route.target.email, email_cc: '', email_bcc: route.atheer.email,
    email_status: 'Pending', email_sent_at: '', email_error: ''
  };
  sheet.appendRow([item.escalation_id,item.task_id,item.task_name,item.current_owner,item.escalated_by_username,item.escalated_by_name,item.escalated_to_username,item.escalated_to_name,item.escalation_date,item.reason,item.notes,item.status,item.email_to,item.email_cc,item.email_bcc,item.email_status,item.email_sent_at,item.email_error,item.created_at]);
  const rowNumber = sheet.getLastRow();
  try {
    const email = buildOverdueTaskEscalationEmail_(item);
    MailApp.sendEmail({ to: item.email_to, cc: '', bcc: item.email_bcc, subject: email.subject, body: email.body, htmlBody: email.htmlBody, name: 'Mayadeen Command Center' });
    item.email_status = 'Sent'; item.email_sent_at = escalationDate;
    sheet.getRange(rowNumber, 16, 1, 3).setValues([[item.email_status, item.email_sent_at, '']]);
    appendAuditLog_({ action:'ESCALATE_OVERDUE_TASK', operation:'escalate', record:item.task_id, title:item.task_name, updated_by:actor, escalated_to:item.escalated_to_name, reference:item.escalation_id, status:'success' });
  } catch (mailErr) {
    item.status = 'Email Failed'; item.email_status = 'Failed'; item.email_error = String(mailErr && mailErr.message || mailErr);
    sheet.getRange(rowNumber, 12).setValue(item.status);
    sheet.getRange(rowNumber, 16, 1, 3).setValues([[item.email_status, '', item.email_error]]);
    appendAuditLog_({ action:'ESCALATE_OVERDUE_TASK', operation:'escalate', record:item.task_id, title:item.task_name, updated_by:actor, escalated_to:item.escalated_to_name, reference:item.escalation_id, status:'failed', error:item.email_error });
    throw new Error('فشل إرسال بريد التصعيد: ' + item.email_error);
  }
  return item;
}

function getTaskEscalationRows_(ss) {
  const sheet = (ss || SpreadsheetApp.openById(SPREADSHEET_ID)).getSheetByName(KAG_CONFIG.taskEscalationsSheetName);
  if (!sheet) return [];
  return readRegisterRowsFromSheet_(sheet, KAG_CONFIG.taskEscalationsSheetName).map(function(r) { return { id:r.escalation_id, itemId:r.task_id, itemTitle:r.task_name, itemType:'تصعيد مهمة متأخرة', from:r.escalated_by_name, to:r.escalated_to_name, toUsername:r.escalated_to_username, createdAt:r.escalation_date, reason:r.reason, level:'تصعيد مهمة متأخرة', status:r.status, center:'مركز التصعيد', emailStatus:r.email_status }; });
}

function ensureRegisterSheet_(sheetName, headers, spreadsheet) {
  const ss = spreadsheet || SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  } else {
    ensureSheetColumns_(sheet, headers);
  }
  return sheet;
}

function ensureSheetColumns_(sheet, requiredHeaders) {
  const existing = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0]
    .map(function(h) { return normalizeHeader_(h); });
  requiredHeaders.forEach(function(header) {
    if (existing.indexOf(normalizeHeader_(header)) === -1) {
      sheet.getRange(1, sheet.getLastColumn() + 1).setValue(header);
      existing.push(normalizeHeader_(header));
    }
  });
}

function getExistingEscalationRows_(ss) {
  ss = ss || SpreadsheetApp.openById(SPREADSHEET_ID);
  for (var i = 0; i < KAG_CONFIG.escalationRegisterSheetNames.length; i++) {
    const name = KAG_CONFIG.escalationRegisterSheetNames[i];
    const sheet = ss.getSheetByName(name);
    if (sheet) return readRegisterRowsFromSheet_(sheet, name);
  }
  return [];
}

function readRegisterRowsFromSheet_(sheet, sheetName, requestValues) {
  const values = requestValues || sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(function(h) { return normalizeHeader_(h); });
  return values.slice(1).filter(function(row) {
    return row.some(function(cell) { return String(cell || '').trim() !== ''; });
  }).map(function(row, index) {
    const item = {};
    headers.forEach(function(header, col) {
      item[header || ('col_' + (col + 1))] = normalizeCell_(row[col]);
    });
    item.row_number = index + 2;
    item._source = 'google_sheets';
    item._sheet_name = sheetName;
    return item;
  }).filter(function(item) { return !isTestOrSyntheticRecord_(item); });
}

function deduplicateEscalationsById_(records) {
  const byId = {};
  (records || []).forEach(function(record) {
    const id = String(record.escalation_id || record.esc_number || record.esc || record.id || '').trim();
    if (!id) return;
    const current = byId[id];
    if (!current || escalationSortValue_(record) >= escalationSortValue_(current)) byId[id] = record;
  });
  return Object.keys(byId).map(function(id) { return byId[id]; }).sort(function(a, b) {
    return escalationSortValue_(b) - escalationSortValue_(a);
  });
}

function escalationSortValue_(record) {
  const updated = new Date(record.updated_at || record.updated || record.last_update || record.created_at || record.created || '');
  if (!isNaN(updated.getTime())) return updated.getTime();
  return Number(record.row_number || 0);
}

function getExistingRegisterRows_(ss, sheetName) {
  // data_sync must be read-only: Apps Script / Google Sheets remains the source of truth.
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  return readRegisterRowsFromSheet_(sheet, sheetName);
}

function getRegisterRows_(sheetName, expectedHeaders) {
  const sheet = ensureRegisterSheet_(sheetName, expectedHeaders);
  return readRegisterRowsFromSheet_(sheet, sheetName);
}

function appendMeeting_(payload) {
  const sheet = ensureRegisterSheet_(KAG_CONFIG.meetingsSheetName, getMeetingHeaders_());
  const now = new Date();
  const meeting = {
    meeting_id: payload.meeting_id || nextRegisterId_(sheet, 'MTG'),
    title: payload.title || '',
    date: payload.date || Utilities.formatDate(now, KAG_CONFIG.timezone, 'yyyy-MM-dd'),
    attendees: payload.attendees || '',
    decisions: payload.decisions || '',
    actions: payload.actions || '',
    path: payload.path || payload.main_path || '',
    linked_wbs_code: payload.linked_wbs_code || payload.wbs_code || payload.task_id || '',
    created_at: now,
    updated_at: now
  };
  const valuesByHeader = {
    meeting_id: meeting.meeting_id, title: meeting.title, date: meeting.date, attendees: meeting.attendees,
    decisions: meeting.decisions, actions: meeting.actions, path: meeting.path,
    linked_wbs_code: meeting.linked_wbs_code, created_at: meeting.created_at, updated_at: meeting.updated_at
  };
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(normalizeHeader_);
  sheet.appendRow(headers.map(function(header) { return valuesByHeader[header] === undefined ? '' : valuesByHeader[header]; }));
  appendAuditLog_({ action: 'meeting_record', task: meeting.meeting_id, title: meeting.title, updated_by: payload.updated_by || 'PMO', status: 'recorded' });
  return meeting;
}

function nextRegisterId_(sheet, prefix) {
  const nextNumber = Math.max(1, sheet.getLastRow());
  return prefix + '-' + String(nextNumber).padStart(3, '0');
}

function getAssignmentRows_(ss) {
  const sheet = ss ? ss.getSheetByName(KAG_CONFIG.assignmentsSheetName) : ensureAssignmentSheet_();
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map(function(h) { return normalizeHeader_(h); });
  return values.slice(1).filter(function(row) {
    return row.some(function(cell) { return String(cell || '').trim() !== ''; });
  }).map(function(row, index) {
    const item = {};
    headers.forEach(function(header, col) {
      item[header || ('col_' + (col + 1))] = normalizeCell_(row[col]);
    });
    item.row_number = index + 2;
    item._source = 'google_sheets';
    item._sheet_name = KAG_CONFIG.assignmentsSheetName;
    return item;
  }).filter(function(item) { return !isTestOrSyntheticRecord_(item); });
}

function appendAssignment_(payload) {
  const sheet = ensureAssignmentSheet_();
  const now = new Date();
  const assignment = {
    assignment_id: payload.assignment_id || nextAssignmentId_(sheet),
    wbs_code: payload.wbs_code || payload.linked_wbs_code || '',
    title: payload.title || payload.task || '',
    path: payload.path || payload.main_path || '',
    owner: payload.owner || payload.assignee || '',
    email: payload.email || payload.assignee_email || '',
    priority: payload.priority || 'متوسط',
    due_date: payload.due_date || '',
    status: payload.status || 'مكلفة',
    deliverable: payload.deliverable || payload.details || payload.description || '',
    details: payload.details || payload.description || '',
    drive_link: payload.drive_link || payload.link || '',
    email_body: payload.email_body || '',
    assigned_by: payload.assigned_by || 'PMO',
    email_sent_at: '',
    created_at: now,
    updated_at: now
  };
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function(h) { return normalizeHeader_(h); });
  const byHeader = {
    assignment_id: assignment.assignment_id,
    wbs_code: assignment.wbs_code,
    title: assignment.title,
    path: assignment.path,
    owner: assignment.owner,
    email: assignment.email,
    deliverable: assignment.deliverable,
    priority: assignment.priority,
    due_date: assignment.due_date,
    drive_link: assignment.drive_link,
    email_body: assignment.email_body,
    status: assignment.status,
    details: assignment.details,
    assigned_by: assignment.assigned_by,
    email_sent_at: assignment.email_sent_at,
    created_at: assignment.created_at,
    updated_at: assignment.updated_at
  };
  sheet.appendRow(headers.map(function(header) { return byHeader.hasOwnProperty(header) ? byHeader[header] : ''; }));

  appendAuditLog_({
    action: 'task_assignment_confirm',
    operation: 'create',
    task: assignment.assignment_id,
    record_ref: assignment.wbs_code || assignment.assignment_id,
    status: assignment.status,
    updated_by: assignment.assigned_by,
    title: assignment.title
  });

  return assignment;
}

function sendAssignmentEmail_(assignment) {
  if (!assignment.email) throw new Error('Missing assignee email');

  const props = PropertiesService.getScriptProperties();
  const pmoEmail = props.getProperty('PMO_EMAIL') || '';
  const subject = `[KAG PMO] تكليف مهمة: ${assignment.title}`;
  const body = [
    `السلام عليكم ${assignment.owner || ''},`,
    '',
    'تم تكليفك بالمهمة التالية من مكتب إدارة المشروع PMO:',
    '',
    `رقم التكليف: ${assignment.assignment_id}`,
    `عنوان المهمة: ${assignment.title}`,
    `الأولوية: ${assignment.priority || '-'}`,
    `تاريخ الاستحقاق: ${assignment.due_date || '-'}`,
    '',
    'التفاصيل والمخرجات المطلوبة:',
    assignment.details || '-',
    '',
    assignment.drive_link ? `رابط الملف/المسار: ${assignment.drive_link}` : '',
    '',
    'يرجى تأكيد الاستلام وتحديث حالة التنفيذ حسب الموعد المحدد.',
    '',
    'تحيات،',
    'PMO'
  ].filter(function(line) { return line !== ''; }).join('\n');

  const mailOptions = {
    to: assignment.email,
    subject: subject,
    body: body,
    name: 'KAG PMO'
  };
  if (pmoEmail) mailOptions.cc = pmoEmail;
  MailApp.sendEmail(mailOptions);

  markAssignmentEmailSent_(assignment.assignment_id);
  assignment.email_sent_at = Utilities.formatDate(new Date(), KAG_CONFIG.timezone, 'yyyy-MM-dd HH:mm:ss');
}

function markAssignmentEmailSent_(assignmentId) {
  const sheet = ensureAssignmentSheet_();
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(function(h) { return normalizeHeader_(h); });
  const idCol = headers.indexOf('assignment_id');
  const sentCol = headers.indexOf('email_sent_at');
  const updatedCol = headers.indexOf('updated_at');
  for (var r = 1; r < values.length; r++) {
    if (String(values[r][idCol]).trim() === String(assignmentId).trim()) {
      const now = new Date();
      if (sentCol !== -1) sheet.getRange(r + 1, sentCol + 1).setValue(now);
      if (updatedCol !== -1) sheet.getRange(r + 1, updatedCol + 1).setValue(now);
      return;
    }
  }
}

function nextAssignmentId_(sheet) {
  const nextNumber = Math.max(1, sheet.getLastRow());
  return 'ASG-' + String(nextNumber).padStart(3, '0');
}

function getApprovalRows_(ss) {
  const sheet = ss ? ss.getSheetByName(KAG_CONFIG.approvalsSheetName) : ensureApprovalSheet_();
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map(function(h) { return normalizeHeader_(h); });
  return values.slice(1).filter(function(row) {
    return row.some(function(cell) { return String(cell || '').trim() !== ''; });
  }).map(function(row, index) {
    const item = {};
    headers.forEach(function(header, col) {
      item[header || ('col_' + (col + 1))] = normalizeCell_(row[col]);
    });
    item.row_number = index + 2;
    item._source = 'google_sheets';
    item._sheet_name = KAG_CONFIG.approvalsSheetName;
    return item;
  }).filter(function(item) { return !isTestOrSyntheticRecord_(item); });
}

function getApprovalHistoryHeaders_() {
  return ['approval_history_id', 'record_type', 'record_id', 'decision', 'approver', 'decision_at', 'notes', 'version'];
}

function ensureApprovalHistorySheet_() {
  return ensureRegisterSheet_(KAG_CONFIG.approvalHistorySheetName, getApprovalHistoryHeaders_());
}


function getAllowedApprovalDecisionMakers_() {
  return [
    { display_name: 'أحمد العامودي', username: 'ahmad.amoudi' },
    { display_name: 'عبدالله المرحوم', username: 'abdullah.almarhoom' }
  ].map(function(allowed) {
    const matrixUser = findActiveUser_(allowed.username) || {};
    return Object.assign({}, allowed, { email: String(matrixUser.email || '').trim() });
  });
}

function normalizeApprovalPrincipal_(value) {
  return String(value || '').trim().toLowerCase();
}

function findAllowedApprovalDecisionMaker_(value) {
  const principal = normalizeApprovalPrincipal_(value);
  return getAllowedApprovalDecisionMakers_().find(function(user) {
    return [user.display_name, user.username, user.email].some(function(candidate) {
      return candidate && normalizeApprovalPrincipal_(candidate) === principal;
    });
  });
}

function requireValidApprovalDecisionMaker_(approver) {
  const found = findAllowedApprovalDecisionMaker_(approver);
  if (!found) throw new Error('Invalid approval decision maker');
  return found;
}

function requireAssignedApprovalDecisionMaker_(row, session) {
  const assigned = requireValidApprovalDecisionMaker_(row.approver);
  const currentUsername = normalizeApprovalPrincipal_(session.username);
  const currentEmail = normalizeApprovalPrincipal_(session.email);
  const assignedUsername = normalizeApprovalPrincipal_(assigned.username);
  const assignedEmail = normalizeApprovalPrincipal_(assigned.email);
  const isAssignedUsername = Boolean(assignedUsername) && currentUsername === assignedUsername;
  const isAssignedEmail = Boolean(assignedEmail) && currentEmail === assignedEmail;
  if (!isAssignedUsername && !isAssignedEmail) {
    throw new Error('Forbidden: assigned approver only');
  }
  return assigned;
}

function requireApprovalFields_(approval) {
  ['title', 'type', 'owner', 'follow_up_owner', 'approver', 'version', 'sent_at', 'response_sla_hours', 'status', 'comments_log'].forEach(function(field) {
    if (!String(approval[field] || '').trim()) throw new Error('Missing required approval field: ' + field);
  });
  if ([24, 48].indexOf(Number(approval.response_sla_hours)) === -1) throw new Error('Invalid response SLA hours');
}

function isSuggestionApproval_(row) {
  const marker = String([row.approval_id, row.reference_number, row.record_type, row.type, row.status, row.source, row.is_suggestion].join(' ')).trim();
  return /^SUG/i.test(String(row.approval_id || '')) || /^SUG/i.test(String(row.reference_number || '')) || /(^|\b)SUG/i.test(marker) || String(row.is_suggestion).toUpperCase() === 'TRUE';
}

function isFinalApprovalStatus_(status) {
  return /معتمد نهائيًا من العميل|معتمد نهائيا من العميل|final client approved/i.test(String(status || ''));
}

function hasOfficialApprovalEvidence_(row) {
  return Boolean(String(row.evidence_link || row.official_reference || row.official_evidence || '').trim());
}

function allowedApprovalTransition_(fromStatus, toStatus) {
  if (!toStatus || fromStatus === toStatus) return true;
  const flow = ['مسودة', 'تم إرسال المخرج', 'تحت المراجعة الأولية', 'تحت الاعتماد الداخلي', 'معتمد داخليًا', 'بانتظار الاعتماد النهائي من العميل', 'معتمد نهائيًا من العميل', 'مغلق وموثق'];
  if (toStatus === 'مطلوب تعديل' || toStatus === 'مرفوض') return true;
  if (fromStatus === 'مطلوب تعديل') return toStatus === 'تم إرسال المخرج' || toStatus === 'تحت المراجعة الأولية';
  const fromIndex = flow.indexOf(fromStatus || 'مسودة');
  const toIndex = flow.indexOf(toStatus);
  return fromIndex !== -1 && toIndex === fromIndex + 1;
}

function addBusinessHours_(start, hours) {
  const result = new Date(start);
  var remaining = Number(hours || 24);
  while (remaining > 0) {
    result.setHours(result.getHours() + 1);
    const day = result.getDay();
    const hour = result.getHours();
    if (day !== 5 && day !== 6 && hour >= 9 && hour < 18) remaining--;
  }
  return result;
}

function appendApprovalHistory_(payload) {
  const sheet = ensureApprovalHistorySheet_();
  const nextNumber = Math.max(1, sheet.getLastRow());
  sheet.appendRow([
    'DAH-' + String(nextNumber).padStart(3, '0'),
    payload.record_type || 'اعتماد رسمي',
    payload.record_id || '',
    payload.decision || '',
    payload.approver || '',
    new Date(),
    payload.notes || '',
    payload.version || ''
  ]);
}

function appendApproval_(payload) {
  const sheet = ensureApprovalSheet_();
  const now = new Date();
  const approval = {
    approval_id: payload.approval_id || nextApprovalId_(sheet),
    linked_wbs_code: payload.linked_wbs_code || payload.wbs_code || '',
    type: payload.type || 'اعتماد',
    title: payload.title || payload.approval_title || '',
    requester: payload.requester || payload.requested_by || '',
    approver: payload.approver || '',
    due_date: payload.due_date || '',
    status: payload.status || 'مسودة',
    current_stage: payload.current_stage || payload.stage || 'مسودة',
    sla_hours: payload.sla_hours || payload.response_sla_hours || 24,
    escalation_level: payload.escalation_level || 'L0',
    notes: payload.notes || '',
    created_at: now,
    updated_at: now,
    reference_number: payload.reference_number || payload.approval_id || '',
    owner: payload.owner || payload.approver || '',
    follow_up_owner: payload.follow_up_owner || payload.requester || payload.requested_by || '',
    version: payload.version || 'v1.0',
    comments_log: payload.comments_log || payload.notes || '',
    sent_at: payload.sent_at || '',
    resubmitted_at: payload.resubmitted_at || '',
    response_sla_hours: payload.response_sla_hours || payload.sla_hours || 24,
    response_due_at: payload.response_due_at || '',
    governance_stage: payload.governance_stage || payload.current_stage || payload.stage || 'مسودة',
    client_final_approver: payload.client_final_approver || '',
    evidence_link: payload.evidence_link || '',
    official_reference: payload.official_reference || '',
    closed_at: payload.closed_at || '',
    is_suggestion: payload.is_suggestion || (/^SUG/i.test(String(payload.approval_id || '')) ? 'TRUE' : 'FALSE')
  };
  approval.reference_number = approval.reference_number || approval.approval_id;
  approval.requester = payload.updated_by || payload.requester || payload.requested_by || '';
  approval.approver = requireValidApprovalDecisionMaker_(approval.approver).display_name;
  approval.response_sla_hours = Number(approval.response_sla_hours);
  approval.response_due_at = approval.sent_at ? addBusinessHours_(new Date(approval.sent_at), approval.response_sla_hours) : approval.response_due_at;
  approval.due_date = approval.due_date || approval.response_due_at;
  approval.governance_stage = approval.governance_stage || approval.status;
  if (isFinalApprovalStatus_(approval.status) && !hasOfficialApprovalEvidence_(approval)) throw new Error('Final approval requires official email or meeting minutes evidence');
  requireApprovalFields_(approval);

  sheet.appendRow([
    approval.approval_id, approval.linked_wbs_code, approval.type, approval.title, approval.requester, approval.approver,
    approval.due_date, approval.status, approval.current_stage, approval.sla_hours, approval.escalation_level, approval.notes,
    approval.created_at, approval.updated_at, approval.reference_number, approval.owner, approval.follow_up_owner, approval.version,
    approval.comments_log, approval.sent_at, approval.resubmitted_at, approval.response_sla_hours, approval.response_due_at,
    approval.governance_stage, approval.client_final_approver, approval.evidence_link, approval.official_reference,
    approval.closed_at, approval.is_suggestion
  ]);

  appendAuditLog_({
    action: 'approval_request',
    approval_id: approval.approval_id,
    reference_number: approval.reference_number,
    requester: approval.requester,
    owner: approval.owner,
    follow_up_owner: approval.follow_up_owner,
    approver: approval.approver,
    status: approval.status,
    created_at: approval.created_at,
    title: approval.title,
    updated_by: approval.requester,
    raw_approval_id: approval.approval_id
  });

  appendApprovalHistory_({ record_id: approval.approval_id, decision: approval.status, approver: approval.requester, notes: approval.notes, version: approval.version });

  return approval;
}

function updateApproval_(payload) {
  const sheet = ensureApprovalSheet_();
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(function(h) { return normalizeHeader_(h); });
  const idCol = headers.indexOf('approval_id');
  const targetId = String(payload.approval_id || '').trim();
  if (!targetId || idCol === -1) throw new Error('Missing approval_id');

  for (var r = 1; r < values.length; r++) {
    if (String(values[r][idCol]).trim() === targetId) {
      const rowNumber = r + 1;
      const current = {};
      headers.forEach(function(header, col) { current[header] = normalizeCell_(values[r][col]); });
      const nextStatus = payload.status || current.status;
      if (!isSuggestionApproval_(current)) requireAssignedApprovalDecisionMaker_(current, payload);
      if (!isSuggestionApproval_(current) && !allowedApprovalTransition_(current.status || 'مسودة', nextStatus)) throw new Error('Invalid approval governance transition');
      const evidenceCandidate = Object.assign({}, current, payload);
      if (!isSuggestionApproval_(current) && isFinalApprovalStatus_(nextStatus) && !hasOfficialApprovalEvidence_(evidenceCandidate)) throw new Error('Final approval requires official email or meeting minutes evidence');
      const now = new Date();
      const isResubmit = nextStatus === 'تم إرسال المخرج' && current.status === 'مطلوب تعديل';
      const sla = payload.response_sla_hours || payload.sla_hours || current.response_sla_hours || current.sla_hours || 24;
      const updates = {
        status: payload.status,
        approver: payload.approver,
        current_stage: payload.current_stage || payload.stage,
        sla_hours: payload.sla_hours,
        escalation_level: payload.escalation_level,
        notes: payload.notes,
        updated_at: now,
        governance_stage: payload.governance_stage || nextStatus,
        evidence_link: payload.evidence_link,
        official_reference: payload.official_reference,
        response_sla_hours: sla,
        response_due_at: (payload.sent_at || payload.resubmitted_at || isResubmit || nextStatus === 'بانتظار الاعتماد النهائي من العميل') ? addBusinessHours_(now, sla) : payload.response_due_at,
        sent_at: payload.sent_at || (nextStatus === 'تم إرسال المخرج' && !current.sent_at ? now : undefined),
        resubmitted_at: payload.resubmitted_at || (isResubmit ? now : undefined),
        version: payload.version || (isResubmit ? 'v' + (Number(String(current.version || 'v1.0').replace(/[^0-9.]/g, '')) + 0.1).toFixed(1) : undefined),
        comments_log: payload.comments_log || payload.notes,
        closed_at: payload.closed_at || (nextStatus === 'مغلق وموثق' ? now : undefined)
      };
      Object.keys(updates).forEach(function(key) {
        if (updates[key] === undefined || updates[key] === '') return;
        const col = headers.indexOf(key);
        if (col !== -1) sheet.getRange(rowNumber, col + 1).setValue(updates[key]);
      });
      appendApprovalHistory_({ record_id: targetId, decision: nextStatus, approver: payload.updated_by || payload.approver || current.approver, notes: payload.notes || '', version: updates.version || current.version });
      appendAuditLog_({
        action: 'approval_update',
        approval_id: targetId,
        previous_status: current.status || '',
        new_status: nextStatus,
        previous_stage: current.governance_stage || current.current_stage || '',
        new_stage: updates.governance_stage || nextStatus,
        decision_by: payload.updated_by || payload.display_name || payload.username || '',
        decision_username: payload.username || '',
        decision_at: now,
        notes: payload.notes || '',
        updated_at: now,
        task: targetId,
        status: nextStatus,
        updated_by: payload.updated_by || payload.username || '',
        title: payload.notes || ''
      });
      return getApprovalRows_().find(function(item) { return item.approval_id === targetId; }) || { approval_id: targetId };
    }
  }

  throw new Error('Approval not found: ' + targetId);
}

function nextApprovalId_(sheet) {
  const nextNumber = Math.max(1, sheet.getLastRow());
  return 'APP-' + String(nextNumber).padStart(3, '0');
}


function getProjectMasterHeaders_() {
  return ['project_id', 'project_name', 'project_prefix', 'prefix_status', 'project_owner', 'opening_date', 'timezone', 'status', 'created_at', 'updated_at', 'approved_by', 'approved_at'];
}

function getProjectSettingsHeaders_() {
  return ['setting_key', 'setting_value', 'status', 'project_id', 'description', 'created_at', 'updated_at', 'approved_by', 'approved_at'];
}

function getCodeSequenceHeaders_() {
  return ['project_id', 'entity_type', 'sequence_key', 'last_sequence', 'updated_at', 'updated_by'];
}

function getCodeRegistryHeaders_() {
  return ['generated_code', 'project_id', 'entity_type', 'wbs_code', 'path_code', 'version', 'code_date', 'sequence', 'created_at', 'created_by', 'source_action', 'notes'];
}

function getCodeMigrationReportHeaders_() {
  return ['detected_at', 'record_type', 'row_number', 'existing_code', 'project_id', 'entity_type', 'compatibility_status', 'issue', 'recommended_action'];
}

function ensureProjectGovernanceSheets_(payload) {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  ensureRegisterSheet_(KAG_CONFIG.projectMasterSheetName, getProjectMasterHeaders_());
  ensureRegisterSheet_(KAG_CONFIG.projectSettingsSheetName, getProjectSettingsHeaders_());
  ensureRegisterSheet_(KAG_CONFIG.codeSequencesSheetName, getCodeSequenceHeaders_());
  ensureRegisterSheet_(KAG_CONFIG.codeRegistrySheetName, getCodeRegistryHeaders_());
  ensureRegisterSheet_(KAG_CONFIG.codeMigrationReportSheetName, getCodeMigrationReportHeaders_());
  appendAuditLog_({ action: 'project_governance_ensure', operation: 'sheet_setup', status: 'success', updated_by: payload.updated_by || payload.username || '', result: 'no_email_no_notification' });
  return { sheets: [KAG_CONFIG.projectMasterSheetName, KAG_CONFIG.projectSettingsSheetName, KAG_CONFIG.codeSequencesSheetName, KAG_CONFIG.codeRegistrySheetName, KAG_CONFIG.codeMigrationReportSheetName] };
}

function getProjectMasterRows_(ss) {
  ss = ss || SpreadsheetApp.openById(SPREADSHEET_ID);
  return getExistingRegisterRows_(ss, KAG_CONFIG.projectMasterSheetName).map(function(project) {
    // Keep Project Master as the single opening-date source and make the wire
    // representation independent of the cell's display format.
    project.opening_date = parseDateKey_(project.opening_date);
    return project;
  });
}

function getProjectSettingsRows_(ss) {
  ss = ss || SpreadsheetApp.openById(SPREADSHEET_ID);
  return getExistingRegisterRows_(ss, KAG_CONFIG.projectSettingsSheetName);
}

function requireCanManageProjectConfig_(session) {
  requireCanManageUsers_(session);
  return true;
}

function upsertProjectMaster_(payload) {
  if (!payload.project_id || !payload.project_name) throw new Error('project_id and project_name are required');
  const openingDate = parseDateKey_(payload.opening_date);
  if (payload.opening_date && !openingDate) throw new Error('opening_date must be a valid date');
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  ensureProjectGovernanceSheets_(payload);
  const sheet = spreadsheet.getSheetByName(KAG_CONFIG.projectMasterSheetName);
  const headers = getProjectMasterHeaders_();
  const values = sheet.getDataRange().getValues();
  const id = String(payload.project_id).trim();
  const now = new Date();
  const row = [id, payload.project_name, payload.project_prefix || '', payload.project_prefix ? 'بانتظار اعتماد PMO' : 'غير متاح', payload.project_owner || '', openingDate, payload.timezone || KAG_CONFIG.timezone, payload.status || KAG_CONFIG.defaultProjectStatus, now, now, '', ''];
  for (var r = 1; r < values.length; r++) {
    if (String(values[r][0]).trim() === id) {
      const previous = JSON.stringify(values[r]);
      headers.forEach(function(header, col) {
        if (col === 8 || col === 10 || col === 11) return;
        sheet.getRange(r + 1, col + 1).setValue(row[col]);
      });
      appendAuditLog_({ action: 'project_master_update', operation: 'write', status: 'success', updated_by: payload.updated_by || payload.username || '', record: id, previous_value: previous, new_value: JSON.stringify(row), result: 'no_email_no_notification' });
      return readProjectById_(spreadsheet, id);
    }
  }
  sheet.appendRow(row);
  appendAuditLog_({ action: 'project_master_create', operation: 'write', status: 'success', updated_by: payload.updated_by || payload.username || '', record: id, new_value: JSON.stringify(row), result: 'no_email_no_notification' });
  return readProjectById_(spreadsheet, id);
}

function approveProjectPrefix_(payload) {
  if (!payload.project_id || !payload.project_prefix) throw new Error('project_id and approved project_prefix are required; prefix is never inferred');
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  ensureProjectGovernanceSheets_(payload);
  const sheet = spreadsheet.getSheetByName(KAG_CONFIG.projectMasterSheetName);
  const values = sheet.getDataRange().getValues();
  const id = String(payload.project_id).trim();
  for (var r = 1; r < values.length; r++) {
    if (String(values[r][0]).trim() === id) {
      const previous = JSON.stringify(values[r]);
      sheet.getRange(r + 1, 3).setValue(String(payload.project_prefix).trim());
      sheet.getRange(r + 1, 4).setValue(KAG_CONFIG.approvedPrefixStatus);
      sheet.getRange(r + 1, 8).setValue(payload.status || 'نشط');
      sheet.getRange(r + 1, 10).setValue(new Date());
      sheet.getRange(r + 1, 11).setValue(payload.updated_by || payload.username || 'PMO');
      sheet.getRange(r + 1, 12).setValue(new Date());
      appendAuditLog_({ action: 'project_prefix_approve', operation: 'write', status: 'success', updated_by: payload.updated_by || payload.username || '', record: id, previous_value: previous, new_value: payload.project_prefix, result: 'no_email_no_notification' });
      return readProjectById_(spreadsheet, id);
    }
  }
  throw new Error('Project not found: ' + id);
}

function readProjectById_(ss, projectId) {
  const rows = getProjectMasterRows_(ss);
  return rows.find(function(row) { return String(row.project_id || '').trim() === String(projectId || '').trim(); }) || null;
}

function generateProjectCode_(payload) {
  const entityType = String(payload.entity_type || '').trim();
  if (!entityType) throw new Error('entity_type is required');
  if (KAG_CONFIG.codeEntityTypes.indexOf(entityType) === -1) throw new Error('Unsupported entity_type for central code service');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
    ensureProjectGovernanceSheets_(payload);
    const project = readProjectById_(spreadsheet, payload.project_id);
    if (!project) throw new Error('Project Master record is required before code generation');
    if (project.prefix_status !== KAG_CONFIG.approvedPrefixStatus || !project.project_prefix) throw new Error('Project prefix is not approved; code generation is blocked');
    const datePart = payload.code_date ? Utilities.formatDate(new Date(payload.code_date), project.timezone || KAG_CONFIG.timezone, 'yyyyMMdd') : Utilities.formatDate(new Date(), project.timezone || KAG_CONFIG.timezone, 'yyyyMMdd');
    const sequenceKey = [project.project_id, entityType, payload.wbs_code || 'NA', payload.path_code || 'NA', payload.version || 'NA', datePart].join('|');
    const seqSheet = spreadsheet.getSheetByName(KAG_CONFIG.codeSequencesSheetName);
    const values = seqSheet.getDataRange().getValues();
    var next = 1;
    var targetRow = 0;
    for (var r = 1; r < values.length; r++) {
      if (String(values[r][2]) === sequenceKey) {
        next = Number(values[r][3] || 0) + 1;
        targetRow = r + 1;
        break;
      }
    }
    const seq = String(next).padStart(4, '0');
    const code = [project.project_prefix, entityType.toUpperCase(), payload.wbs_code || '', payload.path_code || '', payload.version || '', datePart, seq].filter(Boolean).join('-');
    if (findExistingGeneratedCode_(spreadsheet, code)) throw new Error('Generated code collision detected; no code written');
    if (targetRow) {
      seqSheet.getRange(targetRow, 4).setValue(next);
      seqSheet.getRange(targetRow, 5).setValue(new Date());
      seqSheet.getRange(targetRow, 6).setValue(payload.updated_by || payload.username || '');
    } else {
      seqSheet.appendRow([project.project_id, entityType, sequenceKey, next, new Date(), payload.updated_by || payload.username || '']);
    }
    spreadsheet.getSheetByName(KAG_CONFIG.codeRegistrySheetName).appendRow([code, project.project_id, entityType, payload.wbs_code || '', payload.path_code || '', payload.version || '', datePart, next, new Date(), payload.updated_by || payload.username || '', payload.action || 'generate_project_code', payload.notes || '']);
    appendAuditLog_({ action: 'generate_project_code', operation: 'write', status: 'success', updated_by: payload.updated_by || payload.username || '', record: code, new_value: code, result: 'no_email_no_notification' });
    return { generated_code: code, project_id: project.project_id, entity_type: entityType, sequence: next };
  } finally {
    lock.releaseLock();
  }
}

function findExistingGeneratedCode_(ss, code) {
  const sheet = ss.getSheetByName(KAG_CONFIG.codeRegistrySheetName);
  const values = sheet.getDataRange().getValues();
  return values.some(function(row, index) { return index > 0 && String(row[0]).trim() === String(code).trim(); });
}

function buildCodeMigrationReport_(payload) {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  ensureProjectGovernanceSheets_(payload);
  const sheet = spreadsheet.getSheetByName(KAG_CONFIG.codeMigrationReportSheetName);
  const rows = getTaskRows_(spreadsheet);
  const now = new Date();
  const report = rows.map(function(row) {
    const existingCode = getField_(row, WBS_FIELD_ALIASES.taskId);
    const status = existingCode ? 'قابل للمراجعة' : 'غير متاح';
    const issue = existingCode ? 'يتطلب مطابقة مع Project Master قبل أي ترحيل' : 'لا توجد بيانات كافية: كود المهمة مفقود';
    return [now, 'task', row.row_number || '', existingCode || 'غير متاح', payload.project_id || '', payload.entity_type || 'task', status, issue, 'مراجعة يدوية فقط؛ لا يتم تعديل الأكواد الحالية تلقائيًا'];
  });
  if (report.length) sheet.getRange(sheet.getLastRow() + 1, 1, report.length, report[0].length).setValues(report);
  appendAuditLog_({ action: 'code_migration_report', operation: 'read_report', status: 'success', updated_by: payload.updated_by || payload.username || '', result: 'no_email_no_notification', new_value: report.length + ' rows' });
  return { rows_written: report.length, changed_existing_codes: false };
}

function getStaleTasks_() {
  return getTaskRows_().filter(function(row) {
    const status = getField_(row, WBS_FIELD_ALIASES.status);
    const updated = getField_(row, WBS_FIELD_ALIASES.lastUpdate);
    if (String(status).match(/مكتمل|completed|done/i)) return false;
    if (!updated) return true;
    const last = new Date(updated);
    if (isNaN(last.getTime())) return false;
    return daysBetween_(last, new Date()) >= 3;
  }).slice(0, KAG_CONFIG.maxSlackItems);
}

function getCriticalTasks_() {
  return getTaskRows_().filter(function(row) {
    const status = getField_(row, WBS_FIELD_ALIASES.status);
    const priority = getField_(row, WBS_FIELD_ALIASES.priority);
    const risk = getField_(row, WBS_FIELD_ALIASES.risk);
    return String(status + ' ' + priority + ' ' + risk).match(/حرج|متأخر|عالي|critical|late|high|blocked/i);
  }).slice(0, KAG_CONFIG.maxSlackItems);
}

function buildExecutiveSummary_(rows) {
  const total = rows.length;
  const approvals = getApprovalRows_().filter(function(row) { return !isSuggestionApproval_(row); });
  const openApprovals = approvals.filter(function(row) {
    return !String(getField_(row, ['status', 'الحالة'])).match(/معتمد|مرفوض|approved|rejected/i);
  }).length;
  const lateApprovals = approvals.filter(function(row) {
    const status = String(getField_(row, ['status', 'الحالة']));
    const due = new Date(getField_(row, ['due_date', 'due', 'الاستحقاق']));
    return status.match(/متأخر|late|overdue/i) || (!isNaN(due.getTime()) && due < new Date() && !status.match(/معتمد|approved/i));
  }).length;
  const completed = rows.filter(function(row) {
    return String(getField_(row, WBS_FIELD_ALIASES.status)).match(/مكتمل|completed|done/i);
  }).length;
  const late = rows.filter(function(row) {
    return String(getField_(row, WBS_FIELD_ALIASES.status)).match(/متأخر|late|delayed/i);
  }).length;
  const critical = getCriticalTasks_();
  const stale = getStaleTasks_();

  return [
    `إجمالي البنود في مصدر البيانات: ${total}`,
    `المكتمل: ${completed}`,
    `المتأخر/المتعثر حسب البيانات: ${late}`,
    `تحتاج تحديث: ${stale.length}`,
    `الاعتمادات المفتوحة: ${openApprovals}`,
    `الاعتمادات المتأخرة: ${lateApprovals}`,
    '',
    formatTaskList_('أهم البنود الحرجة', critical)
  ].join('\n');
}

function requireSupervisorDashboardAccess_(session) {
  const pages = String((session.allowed_pages || []).join ? session.allowed_pages.join(',') : (session.allowed_pages || '')).split(/[,،]/).map(function(x) { return String(x).trim(); }).filter(Boolean);
  const role = String(session.role || '').toLowerCase();
  const display = String(session.display_name || session.username || '').trim();
  const isPmo = role.indexOf('pmo') !== -1 || pages.indexOf('supervisorDaily') !== -1 || pages.indexOf('*') !== -1 || hasFullAccess_(session);
  const isAhmedAlamoudi = normalizeArabicText_(display).indexOf(normalizeArabicText_('أحمد العامودي')) !== -1;
  if (isPmo || isAhmedAlamoudi) return;
  throw new Error('Forbidden: supervisor dashboard permission required');
}

function normalizeArabicText_(value) {
  return String(value || '').replace(/[\u064B-\u065F\u0670\u200B-\u200F\uFEFF]/g, '').replace(/[إأآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim().toLowerCase();
}

function buildSupervisorDraftPreview_(session) {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const tasks = getTaskRows_(spreadsheet);
  const today = Utilities.formatDate(new Date(), KAG_CONFIG.timezone, 'yyyy-MM-dd');
  const overdue = tasks.filter(function(t) { return isSupervisorOverdueTask_(t, today); });
  const blocked = getDecisionRows_(spreadsheet).concat(getApprovalRows_(spreadsheet)).filter(function(r) {
    const status = normalizeArabicText_(valueOf_(r, ['status','الحالة','approval_status']));
    return status && ['معتمد','مرفوض','مكتمله','مكتمل','approved','rejected','completed','done'].indexOf(status) === -1;
  });
  const byOwner = {};
  overdue.forEach(function(t) {
    const owner = valueOf_(t, WBS_FIELD_ALIASES.owner) || 'لا توجد بيانات كافية';
    if (!byOwner[owner]) byOwner[owner] = [];
    byOwner[owner].push(t);
  });
  const drafts = Object.keys(byOwner).map(function(owner) {
    const linked = byOwner[owner].map(function(t) { return valueOf_(t, WBS_FIELD_ALIASES.taskId) || ('row_' + t.row_number); });
    return {
      recipient: owner,
      subject: 'مسودة متابعة مهام متأخرة - ' + today,
      body: 'مسودة قابلة للتعديل فقط، ولم يتم إرسالها.\nيرجى تحديث حالة المهام المتأخرة وإرفاق المخرجات المطلوبة.\nالمهام: ' + linked.join(', '),
      linked_tasks: linked
    };
  });
  if (blocked.length) {
    drafts.push({ recipient: 'PMO', subject: 'مسودة تصعيد قرارات واعتمادات معطلة - ' + today, body: 'مسودة قابلة للتعديل فقط، ولم يتم إرسالها.\nتوجد قرارات أو اعتمادات مفتوحة تعطل التنفيذ: ' + blocked.length, linked_tasks: blocked.map(function(r) { return valueOf_(r, ['approval_id','decision_id','linked_wbs_code','id','code']) || ''; }).filter(Boolean) });
  }
  appendAuditLog_({
    action: 'supervisor_draft_preview',
    operation: 'supervisor_draft_preview',
    status: 'success',
    updated_by: session.display_name || session.username,
    record: 'draft_count=' + drafts.length,
    reference: drafts.reduce(function(all, d) { return all.concat(d.linked_tasks || []); }, []).join(','),
    result: 'preview_only_no_email_no_slack',
    riyadh_time: Utilities.formatDate(new Date(), KAG_CONFIG.timezone, 'yyyy-MM-dd HH:mm:ss'),
    draft_count: drafts.length
  });
  return { ok: true, message: 'Draft preview only; no email or Slack sent', drafts: drafts };
}

function isSupervisorOverdueTask_(task, todayKey) {
  const status = normalizeArabicText_(valueOf_(task, WBS_FIELD_ALIASES.status));
  if (['مكتمله','مكتمل','completed','done','ملغاه','ملغي','cancelled','canceled'].indexOf(status) !== -1) return false;
  const end = valueOf_(task, WBS_FIELD_ALIASES.plannedEnd);
  return end && String(end) < todayKey;
}

function valueOf_(obj, names) {
  for (var i = 0; i < names.length; i++) {
    const key = normalizeHeader_(names[i]);
    if (obj && obj[key] !== undefined && obj[key] !== null && obj[key] !== '') return obj[key];
  }
  return '';
}

function appendAuditLog_(payload, spreadsheet) {
  const ss = spreadsheet || SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(KAG_CONFIG.auditSheetName) || ss.insertSheet(KAG_CONFIG.auditSheetName);
  const headers = ['timestamp', 'date', 'time', 'user', 'operation', 'record', 'previous_value', 'new_value', 'result', 'reference', 'action', 'status', 'raw_json'];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
  }
  const now = new Date();
  const safePayload = redactAuditPayload_(payload || {});
  sheet.appendRow([
    now,
    Utilities.formatDate(now, KAG_CONFIG.timezone, 'yyyy-MM-dd'),
    Utilities.formatDate(now, KAG_CONFIG.timezone, 'HH:mm:ss'),
    safePayload.updated_by || safePayload.user || safePayload.username || safePayload.actor_username || '',
    safePayload.operation || safePayload.action || '',
    safePayload.record || safePayload.record_id || safePayload.task || safePayload.approval_id || safePayload.assignment_id || safePayload.title || '',
    safePayload.previous_value || safePayload.previous_status || '',
    safePayload.new_value || safePayload.new_status || safePayload.status || safePayload.percent_complete || safePayload.progress || '',
    safePayload.result || safePayload.status || 'success',
    safePayload.reference || safePayload.record_ref || safePayload.reference_number || safePayload.official_reference || safePayload.evidence_link || '',
    safePayload.action || '',
    safePayload.status || '',
    JSON.stringify(safePayload)
  ]);
}

function redactAuditPayload_(payload) {
  const blocked = /password|secret|token|webhook|key|authorization/i;
  const clean = {};
  Object.keys(payload || {}).forEach(function(key) {
    clean[key] = blocked.test(key) ? '[REDACTED]' : payload[key];
  });
  return clean;
}

function sendSlack_(text) {
  const props = PropertiesService.getScriptProperties();
  const webhook = props.getProperty('SLACK_WEBHOOK_URL');
  if (!webhook) throw new Error('Missing SLACK_WEBHOOK_URL script property');

  const payload = {
    text: text,
    mrkdwn: true
  };

  UrlFetchApp.fetch(webhook, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
}

function getMentions_() {
  const props = PropertiesService.getScriptProperties();
  return {
    pmo: mention_(props.getProperty('PMO_USER_ID')),
    munther: mention_(props.getProperty('MUNTHER_USER_ID')),
    bandar: mention_(props.getProperty('BANDAR_USER_ID')),
    abdulaziz: mention_(props.getProperty('ABDULAZIZ_USER_ID'))
  };
}

function mention_(id) {
  return id ? `<@${id}>` : '';
}

function formatTaskList_(title, rows) {
  if (!rows || rows.length === 0) return `${title}: لا توجد عناصر ظاهرة حاليًا.`;
  const lines = rows.map(function(row, index) {
    const code = getField_(row, WBS_FIELD_ALIASES.taskId) || ('#' + row.row_number);
    const name = getField_(row, WBS_FIELD_ALIASES.taskName) || 'بدون عنوان';
    const owner = getField_(row, WBS_FIELD_ALIASES.owner) || '-';
    const status = getField_(row, WBS_FIELD_ALIASES.status) || '-';
    return `${index + 1}. ${code} - ${name} | المسؤول: ${owner} | الحالة: ${status}`;
  });
  return `${title}:\n${lines.join('\n')}`;
}

function getField_(row, keys) {
  for (var i = 0; i < keys.length; i++) {
    const wanted = normalizeHeader_(keys[i]);
    if (row[wanted] !== undefined && row[wanted] !== '') return row[wanted];
  }
  return '';
}

function normalizeHeader_(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^\u0600-\u06FFa-z0-9_]/g, '');
}

function normalizeCell_(value) {
  if (Object.prototype.toString.call(value) === '[object Date]') {
    return Utilities.formatDate(value, KAG_CONFIG.timezone, 'yyyy-MM-dd');
  }
  return value === null || value === undefined ? '' : String(value).trim();
}

function parseBody_(e) {
  if (!e || !e.postData || !e.postData.contents) return {};
  try {
    return JSON.parse(e.postData.contents);
  } catch (err) {
    return {};
  }
}

function json_(body, statusCode) {
  const output = ContentService
    .createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
  return output;
}

function isWorkday_() {
  const day = Number(Utilities.formatDate(new Date(), KAG_CONFIG.timezone, 'u'));
  return day === 7 || (day >= 1 && day <= 4);
}

function daysBetween_(from, to) {
  const ms = 24 * 60 * 60 * 1000;
  return Math.floor((to.getTime() - from.getTime()) / ms);
}

// ===== مركز التخطيط الداخلي (resourcePlanning) =====
// صفحة مالية داخلية تُبنى بالكامل هنا في السيرفر ولا تُرسل إلا لمن اسمه في تبويب «صلاحيات الدخول»
// داخل شيت مالي منفصل. رقم الشيت يُحفظ في Script Properties باسم RP_SPREADSHEET_ID (لا يُكتب في الكود).
// index.html لا يحتوي إلا حاوية فارغة؛ لذلك لا يظهر في الكود العام أي نص يدل على محتوى الصفحة.
//
// الشيت فيه 4 تبويبات، والبيانات تُنسخ فيها كما هي من ملفاتها الأصلية:
//   صلاحيات الدخول: من يرى الصفحة
//   الإعدادات: قيمة العقد مع العميل، التكلفة المخططة الكلية، ميزانية الموردين، حد انخفاض الهامش
//   العرض المالي: بنود العرض المرسل للعميل وأسعارها (الإيراد)
//   الموردين: جدول التوريد كما هو (التكلفة الفعلية): العقد بدون VAT، حالة الاعتماد، الدفعات
const RP_SPREADSHEET_PROPERTY = 'RP_SPREADSHEET_ID';
const RP_TABS = {
  access: { name: 'صلاحيات الدخول', headers: ['اسم المستخدم', 'الدور', 'ملاحظات'] },
  settings: { name: 'الإعدادات', headers: ['الإعداد', 'القيمة'] },
  offer: { name: 'العرض المالي', headers: ['#', 'البند', 'سعر الوحدة', 'الكمية', 'الأيام', 'الإجمالي', 'القسم'] },
  suppliers: { name: 'الموردين', headers: ['#', 'التصنيف', 'البند', 'المورد', 'الاعتماد', 'ملاحظات', 'قيمة التعاقد بدون VAT', 'VAT', 'الدفعة المقدمة', 'الدفعة الثانية', 'الدفعة الثالثة'] },
  scope: { name: 'بنود الكراسة', headers: ['#', 'بند جدول الكميات', 'الكمية / اليوم', 'تفاصيل البند (نطاق العمل بالكراسة)', 'الاضافي', 'الاجمالي', 'المتبقي من البند', 'الملاحظات', 'قيمة الإضافي', 'مصدر الطلب', 'المرجع (إيميل / محضر + التاريخ)', 'يُطالب به؟'] }
};
const RP_DEFAULT_SETTINGS = [['اسم المشروع', 'حدائق الملك عبدالله'], ['قيمة العقد مع العميل', ''], ['التكلفة المخططة الكلية', ''],
  ['ميزانية الموردين', ''], ['حد انخفاض الهامش %', 3], ['الأرقام', 'قبل الضريبة']];
const RP_VAT_RATE = 0.15;

function rpSpreadsheet_() {
  const id = String(PropertiesService.getScriptProperties().getProperty(RP_SPREADSHEET_PROPERTY) || '').trim();
  if (!id) return null;
  try { return SpreadsheetApp.openById(id); } catch (err) { Logger.log('[rp] cannot open sheet: ' + err); return null; }
}

function rpNorm_(v) { return String(v == null ? '' : v).replace(/[\sـ]+/g, '').replace(/[ٌ]/g, '').toLowerCase(); }

// يقرأ التبويب حتى لو لُصق الجدول مع صفوف عنوان فوقه: يبحث في أول 15 صفًا عن صف العناوين.
function rpTable_(ss, tab, mustHave) {
  const sh = ss.getSheetByName(tab.name);
  if (!sh || sh.getLastRow() < 1) return [];
  const values = sh.getRange(1, 1, sh.getLastRow(), Math.max(sh.getLastColumn(), 1)).getValues();
  const want = mustHave.map(rpNorm_);
  let hr = -1;
  for (let i = 0; i < Math.min(values.length, 15) && hr < 0; i++) {
    const cells = values[i].map(rpNorm_);
    if (want.every(function(w) { return cells.indexOf(w) !== -1; })) hr = i;
  }
  if (hr < 0) return [];
  const headers = values[hr].map(rpNorm_);
  return values.slice(hr + 1).map(function(row) {
    const o = { _cells: {} };
    headers.forEach(function(h, i) { if (h && !(h in o._cells)) o._cells[h] = row[i]; });
    o.get = function(name) { return o._cells[rpNorm_(name)]; };
    o.find = function(re) { return Object.keys(o._cells).filter(function(k) { return re.test(k); }).map(function(k) { return o._cells[k]; }); };
    return o;
  });
}

function rpNum_(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  const n = Number(String(v == null ? '' : v).replace(/[٠-٩]/g, function(d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[,\s،]|ريال|sar/gi, ''));
  return isFinite(n) ? n : 0;
}

function rpAccessRole_(ss, session) {
  if (!ss || !session || !session.username) return '';
  const me = String(session.username).trim().toLowerCase();
  const hit = rpTable_(ss, RP_TABS.access, ['اسم المستخدم']).filter(function(r) { return String(r.get('اسم المستخدم') || '').trim().toLowerCase() === me; })[0];
  return hit ? (String(hit.get('الدور') || '').trim() || 'مصرّح') : '';
}

function rpCompute_(ss) {
  const settings = {};
  rpTable_(ss, RP_TABS.settings, ['الإعداد', 'القيمة']).forEach(function(r) { settings[String(r.get('الإعداد') || '').trim()] = r.get('القيمة'); });
  const threshold = rpNum_(settings['حد انخفاض الهامش %'] != null ? settings['حد انخفاض الهامش %'] : settings['حد تآكل الهامش %']) || 3;
  const contractSetting = rpNum_(settings['قيمة العقد مع العميل']);
  const plannedSetting = rpNum_(settings['التكلفة المخططة الكلية']);
  const supplierBudget = rpNum_(settings['ميزانية الموردين']);

  // العرض المالي: كل صف فيه بند وإجمالي هو إيراد.
  const offer = rpTable_(ss, RP_TABS.offer, ['البند', 'الإجمالي']).map(function(r) {
    const name = String(r.get('البند') || '').trim();
    let total = rpNum_(r.get('الإجمالي'));
    if (!total) total = rpNum_(r.get('سعر الوحدة')) * (rpNum_(r.get('الكمية')) || 1) * (rpNum_(r.get('الأيام')) || 1);
    return { no: String(r.get('#') || '').trim(), name: name, total: total, section: String(r.get('القسم') || '').trim() };
  }).filter(function(o) { return o.name && o.total; });
  const offerTotal = offer.reduce(function(a, o) { return a + o.total; }, 0);

  // الموردين: جدول التوريد كما هو.
  const lines = rpTable_(ss, RP_TABS.suppliers, ['البند', 'المورد']).map(function(r) {
    const name = String(r.get('البند') || '').trim();
    if (!name) return null;
    const contract = rpNum_(r.get('قيمة التعاقد بدون VAT'));
    const vatCell = String(r.get('VAT') == null ? '' : r.get('VAT')).trim();
    const vatApplies = !/^(x|لا|بدون|0)$/i.test(vatCell);
    const status = String(r.get('الاعتماد') || '').trim();
    const signed = contract > 0 && /complete|موقع|معتمد|done/i.test(status) && !/غير/.test(status);
    const paidGross = r.find(/^الدفعة/).reduce(function(a, v) { return a + rpNum_(v); }, 0);
    const paid = vatApplies ? paidGross / (1 + RP_VAT_RATE) : paidGross;
    return { no: String(r.get('#') || '').trim(), category: String(r.get('التصنيف') || '').trim() || 'غير مصنّف', name: name,
      supplier: String(r.get('المورد') || '').trim(), note: String(r.get('ملاحظات') || '').trim(),
      committed: contract, pending: contract > 0 && !signed ? contract : 0, actual: paid, hasContract: contract > 0 };
  }).filter(Boolean);
  const sum = function(arr, f) { return arr.reduce(function(a, x) { return a + (x[f] || 0); }, 0); };
  const contracted = sum(lines, 'committed'), pendingTotal = sum(lines, 'pending'), paidTotal = sum(lines, 'actual');

  const revenue = contractSetting || offerTotal;
  const budget = supplierBudget || contracted;
  const planned = plannedSetting || budget;
  const otherCosts = Math.max(0, planned - budget);
  // تكلفة الموردين المتوقعة = الأكبر من ميزانيتهم والمتعاقد عليه (موقع وغير موقع).
  const supplierForecast = Math.max(budget, contracted);
  const forecast = otherCosts + supplierForecast;
  const plannedMargin = revenue - planned, forecastMargin = revenue - forecast;
  const erosion = plannedMargin - forecastMargin;

  const cats = {}, catOrder = [];
  lines.forEach(function(l) {
    if (!cats[l.category]) { cats[l.category] = { name: l.category, lines: [] }; catOrder.push(l.category); }
    cats[l.category].lines.push(l);
  });
  const categories = catOrder.map(function(n) {
    const c = cats[n];
    ['committed', 'pending', 'actual'].forEach(function(f) { c[f] = sum(c.lines, f); });
    return c;
  }).sort(function(a, b) { return b.committed - a.committed; });

  const alerts = [];
  const pendingList = lines.filter(function(l) { return l.pending; });
  if (pendingTotal > 0) alerts.push({ level: erosion > 0 ? 'r' : 'y',
    text: 'عقود غير موقعة بقيمة ' + rpMoney_(pendingTotal) + (erosion > 0 ? '، والتجاوز الحالي ' + rpMoney_(erosion) : ''),
    sub: (erosion > 0 ? 'التفاوض عليها قبل التوقيع ممكن يقلل التجاوز · ' : '') + pendingList.map(function(l) { return l.name + (l.supplier ? ' (' + l.supplier + ')' : '') + ' ' + rpMoney_(l.pending); }).slice(0, 6).join('، ') });
  if (supplierBudget && contracted > supplierBudget) alerts.push({ level: 'r', text: 'تكلفة الموردين تجاوزت ميزانيتها بـ ' + rpMoney_(contracted - supplierBudget), sub: 'المتعاقد عليه ' + rpMoney_(contracted) + ' مقابل ميزانية ' + rpMoney_(supplierBudget) });
  const noContract = lines.filter(function(l) { return !l.hasContract; });
  if (noContract.length) alerts.push({ level: 'y', text: noContract.length + ' بنود بدون مورد أو قيمة تعاقد حتى الآن', sub: 'تكلفتها غير محسوبة بعد، فالتكلفة المتوقعة قد تزيد · ' + noContract.map(function(l) { return l.name; }).slice(0, 6).join('، ') });
  if (contractSetting && offerTotal && Math.abs(contractSetting - offerTotal) > 1) alerts.push({ level: 'y', text: 'مجموع «العرض المالي» (' + rpMoney_(offerTotal) + ') لا يطابق قيمة العقد في «الإعدادات» (' + rpMoney_(contractSetting) + ')', sub: 'الصفحة تعتمد الرقم اللي في «الإعدادات»' });
  if (!supplierBudget) alerts.push({ level: 'y', text: 'ميزانية الموردين غير معبأة في «الإعدادات»', sub: 'بدونها ما نقدر نعرف هل المتعاقد عليه تجاوز المخطط' });
  if (!plannedSetting) alerts.push({ level: 'y', text: 'التكلفة المخططة الكلية غير معبأة في «الإعدادات»', sub: 'الهامش محسوب على تكلفة الموردين فقط' });
  if (!revenue) alerts.push({ level: 'y', text: 'قيمة العقد مع العميل غير معبأة', sub: 'عبّيها في «الإعدادات» أو الصقي بنود «العرض المالي»' });

  return { project: String(settings['اسم المشروع'] || ''), vatNote: String(settings['الأرقام'] || ''), threshold: threshold,
    revenue: revenue, planned: planned, forecast: forecast, plannedMargin: plannedMargin, forecastMargin: forecastMargin,
    erosion: erosion, erosionPts: revenue ? erosion / revenue * 100 : 0, categories: categories, alerts: alerts,
    lineCount: lines.length, offer: offer, offerTotal: offerTotal, supplierBudget: budget, linesForecast: contracted,
    pendingTotal: pendingTotal, paidTotal: paidTotal, otherCosts: otherCosts };
}

function rpEsc_(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

function rpMoney_(n) {
  const a = Math.abs(n), s = n < 0 ? '− ' : '';
  if (a >= 1e6) return s + (a / 1e6).toFixed(2) + ' م';
  if (a >= 1e3) return s + Math.round(a / 1e3) + ' ألف';
  return s + Math.round(a);
}
function rpPct_(n, d) { return d ? (n / d * 100).toFixed(1) + '%' : '—'; }

function rpRenderHtml_(d, role) {
  const e = rpEsc_, m = rpMoney_;
  const now = Utilities.formatDate(new Date(), 'Asia/Riyadh', 'yyyy/MM/dd HH:mm');
  const bad = d.erosionPts > d.threshold;
  // كل أشرطة «وين راح الهامش؟» على مقياس واحد: الهامش المخطط = 100%.
  const wfScale = Math.max(Math.abs(d.plannedMargin), Math.abs(d.forecastMargin), 1);
  const wfW = function(v) { const w = Math.abs(v) / wfScale * 100; return Math.min(100, Math.max(w > 0 ? 0.8 : 0, Math.round(w * 10) / 10)); };
  const wfPct = function(v) {
    if (!(d.plannedMargin > 0)) return '';
    const p = Math.abs(v) / d.plannedMargin * 100;
    return ' (' + (p < 1 ? p.toFixed(1) : Math.round(p)) + '%)';
  };
  const movers = Math.round(d.erosion) !== 0 ? [{ name: d.erosion > 0 ? 'تجاوز ميزانية الموردين' : 'وفر في ميزانية الموردين', delta: d.erosion }] : [];
  const css = '<style>' +
    '#resourcePlanning .rp{direction:rtl;color:#e6e4f5;font-size:13px}' +
    '#resourcePlanning .rp-hd{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin-bottom:16px;flex-wrap:wrap}' +
    '#resourcePlanning .rp-hd h1{margin:0 0 4px;font-size:24px}' +
    '#resourcePlanning .rp-mu{color:#8f8cb0;font-size:12px}' +
    '#resourcePlanning .rp-btn{border:1px solid rgba(167,139,250,.4);background:rgba(124,92,255,.14);color:#e4dcff;border-radius:10px;padding:7px 14px;font:inherit;font-weight:700;cursor:pointer}' +
    '#resourcePlanning .rp-kp{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:16px}' +
    '#resourcePlanning .rp-card{background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:14px 16px}' +
    '#resourcePlanning .rp-kp b{display:block;font-size:26px;font-weight:800;margin:4px 0}' +
    '#resourcePlanning .rp-sec{margin-bottom:16px}' +
    '#resourcePlanning .rp-st{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px}' +
    '#resourcePlanning .rp-st h2{margin:0;font-size:15px}' +
    '#resourcePlanning .rp-wf{display:grid;grid-template-columns:minmax(140px,220px) minmax(0,1fr) 150px;gap:8px 14px;align-items:center}' +
    '#resourcePlanning .rp-bar{height:14px;border-radius:5px}' +
    '#resourcePlanning .rp-n{font-variant-numeric:tabular-nums;white-space:nowrap}' +
    '#resourcePlanning .rp-row{display:grid;grid-template-columns:minmax(0,1fr) 110px 110px 110px 110px 110px 96px;gap:8px;align-items:center;padding:9px 10px}' +
    '#resourcePlanning .rp-th{color:#8f8cb0;font-size:11.5px;border-bottom:1px solid rgba(167,139,250,.22)}' +
    '#resourcePlanning details{border-bottom:1px solid rgba(255,255,255,.06)}' +
    '#resourcePlanning summary{list-style:none;cursor:pointer;border-radius:10px}' +
    '#resourcePlanning summary::-webkit-details-marker{display:none}' +
    '#resourcePlanning summary:hover{background:rgba(124,92,255,.08)}' +
    '#resourcePlanning summary .rp-cat::before{content:"‹ ";color:#8f8cb0}' +
    '#resourcePlanning details[open] summary .rp-cat::before{content:"⌄ "}' +
    '#resourcePlanning .rp-lines .rp-row{font-size:12px;color:#c9c6e6;padding-right:28px}' +
    '#resourcePlanning .rp-pr{height:4px;border-radius:2px;background:rgba(255,255,255,.08);margin-top:5px;overflow:hidden;max-width:220px}' +
    '#resourcePlanning .rp-pr i{display:block;height:100%}' +
    '#resourcePlanning .rp-b{display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:800;border:1px solid}' +
    '#resourcePlanning .rp-b.g{background:rgba(34,197,94,.14);color:#86efac;border-color:rgba(34,197,94,.35)}' +
    '#resourcePlanning .rp-b.y{background:rgba(234,179,8,.14);color:#fde68a;border-color:rgba(234,179,8,.35)}' +
    '#resourcePlanning .rp-b.r{background:rgba(239,68,68,.14);color:#fca5a5;border-color:rgba(239,68,68,.35)}' +
    '#resourcePlanning .rp-al{display:flex;gap:10px;padding:9px 0;border-top:1px solid rgba(255,255,255,.06)}' +
    '#resourcePlanning .rp-dot{width:9px;height:9px;border-radius:50%;margin-top:5px;flex:0 0 auto}' +
    '#resourcePlanning .rp-wi-in{display:grid;grid-template-columns:repeat(2,minmax(0,260px));gap:12px;margin-bottom:12px}' +
    '#resourcePlanning .rp-wi-in label{display:flex;flex-direction:column;gap:6px;color:#8f8cb0;font-size:12px}' +
    '#resourcePlanning .rp-wi-in input{direction:ltr;text-align:right;height:38px;border-radius:10px;border:1px solid rgba(167,139,250,.3);background:rgba(255,255,255,.05);color:#f1efff;padding:0 12px;font:inherit;font-size:14px}' +
    '#resourcePlanning .rp-wi-out{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}' +
    '#resourcePlanning .rp-wi-out>div{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:10px 12px}' +
    '#resourcePlanning .rp-wi-out b{display:block;font-size:18px;font-weight:800;margin:3px 0}' +
    '#resourcePlanning .rp-wi-st{margin-top:10px;padding:9px 12px;border-radius:10px;font-weight:700}' +
    '#resourcePlanning .rp-wi-st.ok{background:rgba(34,197,94,.12);color:#86efac}#resourcePlanning .rp-wi-st.bad{background:rgba(239,68,68,.12);color:#fca5a5}' +
    '@media(max-width:1100px){#resourcePlanning .rp-wi-out{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
    '@media(max-width:1100px){#resourcePlanning .rp-kp{grid-template-columns:repeat(2,minmax(0,1fr))}#resourcePlanning .rp-tbl{overflow-x:auto}#resourcePlanning .rp-tbl>div{min-width:860px}}' +
    ':root[data-theme="light"] #resourcePlanning .rp{color:#160F40}:root[data-theme="light"] #resourcePlanning .rp-card{background:#fff;border-color:#e6e2f5}' +
    '</style>';
  const kpi = function(label, value, color, sub, border) { return '<div class="rp-card"' + (border ? ' style="border-color:' + border + '"' : '') + '><span class="rp-mu">' + e(label) + '</span><b style="color:' + color + '">' + e(value) + '</b><span class="rp-mu">' + e(sub) + '</span></div>'; };
  let html = css + '<div class="rp">' +
    '<div class="rp-hd"><div><h1>مركز التخطيط الداخلي</h1><div class="rp-mu">' + e(d.project) + (d.vatNote ? ' · الأرقام ' + e(d.vatNote) : '') + ' · ' + d.offer.length + ' بند في العرض · ' + d.lineCount + ' بند موردين</div></div>' +
    '<div style="display:flex;gap:10px;align-items:center"><span class="rp-mu">آخر تحديث: ' + e(now) + ' · دخولك: ' + e(role) + '</span><button type="button" class="rp-btn" onclick="loadResourcePlanning(true)">تحديث</button></div></div>';
  if (!d.revenue && !d.lineCount) {
    return html + '<div class="rp-card">ما فيه بيانات بعد. عبّي تبويب «' + e(RP_TABS.settings.name) + '» والصقي «' + e(RP_TABS.offer.name) + '» و«' + e(RP_TABS.suppliers.name) + '» في الشيت.</div></div>';
  }
  html += '<div class="rp-kp">' +
    kpi('قيمة العقد', m(d.revenue), '#c4b5fd', 'ريال') +
    kpi('الهامش المخطط', m(d.plannedMargin), '#93c5fd', rpPct_(d.plannedMargin, d.revenue) + ' من العقد') +
    kpi('الهامش المتوقع', m(d.forecastMargin), bad ? '#fde68a' : '#86efac', rpPct_(d.forecastMargin, d.revenue) + ' من العقد') +
    kpi('انخفاض الهامش', d.erosion > 0 ? m(-d.erosion) : (d.erosion < 0 ? '+ ' + m(-d.erosion) : '0'), bad ? '#fca5a5' : '#86efac',
      d.erosionPts.toFixed(1) + ' نقطة · ' + (bad ? 'فوق' : 'ضمن') + ' حد ' + d.threshold + '%', bad ? 'rgba(239,68,68,.5)' : '') +
    '</div>';
  html += '<div class="rp-kp">' +
    kpi('ميزانية الموردين', m(d.supplierBudget), '#93c5fd', 'المخطط في العرض المالي') +
    kpi('المتعاقد عليه', m(d.linesForecast), d.linesForecast > d.supplierBudget ? '#fca5a5' : '#86efac', rpPct_(d.linesForecast, d.supplierBudget) + ' من الميزانية') +
    kpi('عقود غير موقعة', m(d.pendingTotal), d.pendingTotal ? '#fde68a' : '#8f8cb0', 'ضمن المتعاقد عليه') +
    kpi('المدفوع', m(d.paidTotal), '#c4b5fd', rpPct_(d.paidTotal, d.linesForecast) + ' من المتعاقد عليه · بدون ضريبة') +
    '</div>';
  html += '<div class="rp-card rp-sec"><div class="rp-st"><h2>وين راح الهامش؟</h2><span class="rp-mu">من ' + e(m(d.plannedMargin)) + ' المخطط إلى ' + e(m(d.forecastMargin)) + ' المتوقع</span></div><div class="rp-wf">' +
    '<span class="rp-mu">الهامش المخطط</span><div class="rp-bar" style="background:#3b82f6;width:' + wfW(d.plannedMargin) + '%"></div><span class="rp-n" style="color:#93c5fd">' + e(m(d.plannedMargin)) + '</span>' +
    (movers.length ? movers.map(function(c) {
      return '<span>' + e(c.name) + '</span><div><div class="rp-bar" style="width:' + wfW(c.delta) + '%;background:' + (c.delta > 0 ? '#ef4444' : '#22c55e') + '"></div></div><span class="rp-n" style="color:' + (c.delta > 0 ? '#fca5a5' : '#86efac') + '">' + e((c.delta > 0 ? m(-c.delta) : '+ ' + m(-c.delta)) + wfPct(c.delta)) + '</span>';
    }).join('') : '<span class="rp-mu" style="grid-column:1/-1">لا يوجد انحراف عن المخطط حتى الآن.</span>') +
    '<span class="rp-mu">الهامش المتوقع</span><div class="rp-bar" style="background:' + (d.forecastMargin < 0 ? '#ef4444' : '#eab308') + ';width:' + wfW(d.forecastMargin) + '%"></div><span class="rp-n" style="color:#fde68a">' + e(m(d.forecastMargin)) + '</span>' +
    '</div></div>';
  html += rpWhatIfHtml_(d);
  const pst = function(x) { if (!x.committed) return ['', 'بدون مورد']; if (x.pending) return ['y', 'غير موقع']; return ['g', 'متعاقد']; };
  const gray = ' style="color:#8f8cb0;border-color:rgba(143,140,176,.35)"';
  const pbar = function(x) { const p = x.committed > 0 ? Math.round(x.actual / x.committed * 100) : 0; return '<div class="rp-pr" title="المدفوع ' + p + '% من المتعاقد عليه"><i style="width:' + Math.min(p, 100) + '%;background:#7c5cff"></i></div>'; };
  const money = function(v) { return '<span class="rp-n">' + e(v ? m(v) : '—') + '</span>'; };
  const cells = function(x) { return money(x.committed - x.pending) + money(x.pending) + money(x.actual) + money(Math.max(0, x.committed - x.actual)); };
  html += '<div class="rp-card rp-sec"><div class="rp-st"><h2>الموردين حسب التصنيف</h2><span class="rp-mu">اضغط على التصنيف لعرض بنوده · الشريط = نسبة المدفوع من المتعاقد عليه</span></div><div class="rp-tbl"><div>' +
    '<div class="rp-row rp-th"><span>التصنيف</span><span>موقع</span><span>غير موقع</span><span>المدفوع</span><span>الباقي للدفع</span><span>البنود</span><span>الحالة</span></div>' +
    d.categories.map(function(c) {
      const s = pst(c);
      return '<details><summary class="rp-row"><span><span class="rp-cat">' + e(c.name) + '</span>' + pbar(c) + '</span>' + cells(c) + '<span class="rp-n">' + c.lines.length + '</span><span><span class="rp-b ' + s[0] + '"' + (s[0] ? '' : gray) + '>' + s[1] + '</span></span></summary>' +
        '<div class="rp-lines">' + c.lines.map(function(l) {
          const ls = pst(l);
          return '<div class="rp-row"><span>' + (l.no ? e(l.no) + ' · ' : '') + e(l.name) + (l.supplier ? ' <span class="rp-mu">(' + e(l.supplier) + ')</span>' : '') + pbar(l) + '</span>' + cells(l) + '<span></span><span><span class="rp-b ' + ls[0] + '"' + (ls[0] ? '' : gray) + '>' + ls[1] + '</span></span></div>';
        }).join('') + '</div></details>';
    }).join('') + '</div></div></div>';
  if (d.offer.length) {
    const top = d.offer.slice().sort(function(a, b) { return b.total - a.total; });
    const offerRow = function(o) { return '<div class="rp-row" style="grid-template-columns:minmax(0,1fr) 140px 120px"><span>' + (o.no ? e(o.no) + ' · ' : '') + e(o.name) + '</span><span class="rp-n">' + e(m(o.total)) + '</span><span class="rp-n rp-mu">' + rpPct_(o.total, d.offerTotal) + '</span></div>'; };
    html += '<div class="rp-card rp-sec"><div class="rp-st"><h2>العرض المالي للعميل</h2><span class="rp-mu">' + d.offer.length + ' بند · المجموع ' + e(m(d.offerTotal)) + ' · مرتبة من الأعلى</span></div>' +
      '<div class="rp-row rp-th" style="grid-template-columns:minmax(0,1fr) 140px 120px"><span>البند</span><span>سعر العميل</span><span>من العرض</span></div>' +
      top.slice(0, 8).map(offerRow).join('') +
      (top.length > 8 ? '<details><summary class="rp-row" style="grid-template-columns:1fr"><span class="rp-cat rp-mu">باقي البنود (' + (top.length - 8) + ')</span></summary>' + top.slice(8).map(offerRow).join('') + '</details>' : '') +
      '</div>';
  }
  html += '<div class="rp-card"><div class="rp-st"><h2>تنبيهات</h2><span class="rp-mu">' + d.alerts.length + '</span></div>' +
    (d.alerts.length ? d.alerts.map(function(a) { return '<div class="rp-al"><span class="rp-dot" style="background:' + (a.level === 'r' ? '#ef4444' : '#eab308') + '"></span><div><div>' + e(a.text) + '</div><div class="rp-mu">' + e(a.sub) + '</div></div></div>'; }).join('') : '<div class="rp-mu">لا توجد تنبيهات.</div>') +
    '</div>';
  html += '<div class="rp-mu" style="margin-top:12px">تكلفة الموردين المتوقعة = الأكبر من ميزانيتهم والمتعاقد عليه (موقع وغير موقع). باقي التكاليف (' + e(m(d.otherCosts)) + ') محسوبة كما في العرض المالي. المدفوع بدون ضريبة.</div></div>';
  return html;
}

// حاسبة «لو وافقنا على طلب إضافي»: تُحسب في المتصفح من أرقام الصفحة، ولا تُحفظ في أي مكان.
function rpWhatIfHtml_(d) {
  const plannedPct = d.revenue ? d.plannedMargin / d.revenue * 100 : 0;
  const js = "var b=this,d=b.dataset,R=+d.r,F=+d.fm,P=+d.pp,T=+d.t,q=function(s){return b.querySelector(s)};" +
    "var n=function(v){return Math.max(0,+String(v||'').replace(/[٠-٩]/g,function(x){return '٠١٢٣٤٥٦٧٨٩'.indexOf(x)}).replace(/[^0-9.]/g,'')||0)};" +
    "var p=n(q('[name=rpwp]').value),c=n(q('[name=rpwc]').value),o=q('.rp-wi-res');" +
    "var M=function(v){var a=Math.abs(v),s=v<0?'− ':'';return a>=1e6?s+(a/1e6).toFixed(2)+' م':a>=1e3?s+Math.round(a/1e3)+' ألف':s+Math.round(a)};" +
    "if(!p&&!c){o.hidden=true;return}o.hidden=false;" +
    "var nm=F+p-c,np=(R+p)?nm/(R+p)*100:0,gap=P-np,cp=R?F/R:0,mn=cp<1?c/(1-cp):0;" +
    "q('[data-o=nm]').textContent=M(nm);q('[data-o=np]').textContent=np.toFixed(1)+'% من العقد بعد الطلب';" +
    "var im=q('[data-o=im]');im.textContent=(p-c>0?'+ ':'')+M(p-c);im.style.color=p-c<0?'#fca5a5':'#86efac';" +
    "q('[data-o=ow]').textContent=p?((p-c)/p*100).toFixed(1)+'%':'—';" +
    "q('[data-o=mn]').textContent=M(Math.ceil(mn/1000)*1000);" +
    "var st=q('[data-o=st]'),bad=gap>T;st.className='rp-wi-st '+(bad?'bad':'ok');" +
    "var g0=R?P-F/R*100:0;st.textContent='انخفاض الهامش: الحالي '+g0.toFixed(1)+' نقطة ← بعد الطلب '+gap.toFixed(1)+' نقطة ('+(bad?'فوق':'ضمن')+' حد '+T+'%)'+(gap<g0-0.05?' · الطلب يحسّن الهامش.':gap>g0+0.05?' · الطلب يزيد الانخفاض.':'')+(p&&p<mn?' · السعر أقل من الحد الأدنى المقترح.':'');";
  return '<div class="rp-card rp-sec" data-r="' + d.revenue + '" data-fm="' + d.forecastMargin + '" data-pp="' + plannedPct + '" data-t="' + d.threshold + '" oninput="' + rpEsc_(js) + '">' +
    '<div class="rp-st"><h2>لو وافقنا على طلب إضافي من العميل</h2><span class="rp-mu">للتقدير فقط · لا يُحفظ</span></div>' +
    '<div class="rp-wi-in">' +
    '<label>السعر اللي بيدفعه العميل للطلب (ريال)<input name="rpwp" inputmode="numeric" placeholder="مثال: 450000" autocomplete="off"></label>' +
    '<label>التكلفة المتوقعة علينا (ريال)<input name="rpwc" inputmode="numeric" placeholder="مثال: 380000" autocomplete="off"></label>' +
    '</div>' +
    '<div class="rp-wi-res" hidden><div class="rp-wi-out">' +
    '<div><span class="rp-mu">الهامش المتوقع بعد الطلب</span><b data-o="nm"></b><span class="rp-mu" data-o="np"></span></div>' +
    '<div><span class="rp-mu">أثر الطلب على الهامش</span><b data-o="im"></b><span class="rp-mu">الربح أو الخسارة من الطلب نفسه</span></div>' +
    '<div><span class="rp-mu">هامش الطلب نفسه</span><b data-o="ow" style="color:#c4b5fd"></b><span class="rp-mu">من سعر الطلب</span></div>' +
    '<div><span class="rp-mu">أقل سعر مقترح</span><b data-o="mn" style="color:#93c5fd"></b><span class="rp-mu">يحافظ على نسبة الهامش الحالية</span></div>' +
    '</div><div data-o="st" class="rp-wi-st"></div></div></div>';
}

// يُستدعى من الداشبورد بعد الدخول. من ليس في القائمة يحصل على enabled:false فقط، بدون أي نص.
function rpBootstrap_(session) {
  const ss = rpSpreadsheet_();
  const role = rpAccessRole_(ss, session);
  if (!role) return { enabled: false };
  const pages = [];
  try { pages.push({ id: 'resourcePlanning2', label: RP2_LABEL, html: rp2RenderHtml_(rp2Compute_(ss), role) }); }
  catch (err) { Logger.log('[rp2] ' + err); }
  return { enabled: true, label: 'مركز التخطيط الداخلي', html: rpRenderHtml_(rpCompute_(ss), role), pages: pages };
}

// شغّليها من محرر Apps Script بعد حفظ RP_SPREADSHEET_ID في Script Properties.
// تنشئ التبويبات الناقصة وعناوينها، وتضيف أي إعداد ناقص. لا تحذف ولا تغيّر شيئًا موجودًا.
function setupResourcePlanning() {
  const ss = rpSpreadsheet_();
  if (!ss) throw new Error('احفظي رقم الشيت أولًا في Script Properties باسم ' + RP_SPREADSHEET_PROPERTY);
  Object.keys(RP_TABS).forEach(function(k) {
    const tab = RP_TABS[k];
    const sh = ss.getSheetByName(tab.name) || ss.insertSheet(tab.name);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, tab.headers.length).setValues([tab.headers]).setFontWeight('bold').setBackground('#ede9fe');
      sh.setFrozenRows(1);
      sh.setRightToLeft(true);
    }
  });
  const settings = ss.getSheetByName(RP_TABS.settings.name);
  const have = {};
  rpTable_(ss, RP_TABS.settings, ['الإعداد', 'القيمة']).forEach(function(r) { have[String(r.get('الإعداد') || '').trim()] = true; });
  if (have['حد تآكل الهامش %']) have['حد انخفاض الهامش %'] = true;
  const missing = RP_DEFAULT_SETTINGS.filter(function(row) { return !have[row[0]]; });
  if (missing.length) settings.getRange(settings.getLastRow() + 1, 1, missing.length, 2).setValues(missing);
  Logger.log('تم تجهيز الشيت. الصقي العرض المالي في «' + RP_TABS.offer.name + '» وجدول التوريد في «' + RP_TABS.suppliers.name + '» وجدول البنود في «' + RP_TABS.scope.name + '».');
}

// ===== مركز داخلي ٢: بنود الكراسة والإضافي =====
// تبويب «بنود الكراسة» في نفس الشيت المالي: يُلصق جدول البنود كما هو.
// البنود اللي بعد أول صف فاضي بين البنود، أو ملاحظتها «غير مذكور في الكراسة»، تُعد خارج الكراسة.
// نفس صلاحيات «مركز التخطيط الداخلي» (تبويب صلاحيات الدخول).
const RP2_LABEL = 'مركز داخلي ٢';

function rp2Pick_(r, re) {
  const v = r.find(re).filter(function(x) { return String(x == null ? '' : x).trim() !== ''; })[0];
  return v == null ? '' : String(v).trim();
}

function rp2Status_(status, notes) {
  const s = String(status || '').trim(), n = String(notes || '').trim();
  if (/ملغ/.test(s) || /^ملغ/.test(n)) return { k: 'no', t: 'ملغي' };
  if (!s) return { k: '', t: '—' };
  if (/^تم/.test(s)) return { k: 'ok', t: s };
  if (/تعميد|اعتماد|تحديد|انتظار/.test(s)) return { k: 'wt', t: s };
  if (/تنفيذ/.test(s)) return { k: 'go', t: s };
  return { k: 'go', t: s };
}

function rp2Claim_(v) {
  const s = String(v || '').trim();
  if (/^نعم/.test(s)) return { k: 'yes', t: 'يُطالب به' };
  if (/^لا/.test(s)) return { k: 'no', t: 'لا يُطالب به' };
  if (/نقاش/.test(s)) return { k: 'talk', t: 'يحتاج نقاش' };
  return { k: '', t: 'غير محدد' };
}

function rp2Compute_(ss) {
  const rows = rpTable_(ss, RP_TABS.scope, ['بند جدول الكميات', 'الملاحظات']);
  const items = [];
  let started = false, out = false, n = 0;
  rows.forEach(function(r) {
    const name = String(r.get('بند جدول الكميات') || '').trim();
    if (!name) { if (started) out = true; return; }
    started = true; n++;
    const notes = rp2Pick_(r, /^الملاحظات/);
    const extra = rp2Pick_(r, /^ال[اأإ]ضاف[يى]$/);
    const price = rpNum_(rp2Pick_(r, /^قيمةال[اأإ]ضاف[يى]/));
    const isOut = out || /غيرمذكور/.test(rpNorm_(notes));
    const st = rp2Status_(rp2Pick_(r, /^المتبق[يى]/), notes);
    const hasExtra = isOut || (!!extra && !/^[-—–]+$/.test(extra)) || price > 0;
    items.push({ no: String(r.get('#') || '').trim() || String(n), name: name, qty: rp2Pick_(r, /^الكمي[هة]/),
      details: rp2Pick_(r, /^تفاصيل/), extra: extra, total: rp2Pick_(r, /^ال[اأإ]جمال[يى]$/), notes: notes,
      price: price, out: isOut, hasExtra: hasExtra, st: st,
      source: rp2Pick_(r, /^مصدرالطلب/), ref: rp2Pick_(r, /^المرجع/), claim: rp2Claim_(rp2Pick_(r, /^ي[ُ]?طالب/)) });
  });
  const inScope = items.filter(function(i) { return !i.out; });
  const extras = items.filter(function(i) { return i.hasExtra; });
  const noRef = function(i) { return i.claim.k !== 'no' && (!i.ref || /^شفه/.test(i.ref)); };
  return { items: items, scopeCount: inScope.length,
    extraCount: inScope.filter(function(i) { return i.hasExtra; }).length,
    outCount: items.length - inScope.length,
    waitCount: items.filter(function(i) { return i.st.k === 'wt'; }).length,
    priceTotal: items.reduce(function(a, i) { return a + i.price; }, 0),
    extrasTotal: extras.length,
    filled: extras.filter(function(i) { return i.source && i.claim.k; }).length,
    claimCount: extras.filter(function(i) { return i.claim.k === 'yes'; }).length,
    talkCount: extras.filter(function(i) { return i.claim.k === 'talk'; }).length,
    noRefCount: extras.filter(noRef).length,
    noRef: noRef };
}

function rp2RenderHtml_(d, role) {
  const e = rpEsc_, P = '#resourcePlanning2 ';
  const now = Utilities.formatDate(new Date(), 'Asia/Riyadh', 'yyyy/MM/dd HH:mm');
  const css = '<style>' +
    P + '.rp{direction:rtl;color:#e6e4f5;font-size:13px}' +
    P + '.rp-hd{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin-bottom:16px;flex-wrap:wrap}' +
    P + '.rp-hd h1{margin:0 0 4px;font-size:24px}' + P + '.rp-mu{color:#8f8cb0;font-size:12px}' +
    P + '.rp-btn{border:1px solid rgba(167,139,250,.4);background:rgba(124,92,255,.14);color:#e4dcff;border-radius:10px;padding:7px 14px;font:inherit;font-weight:700;cursor:pointer}' +
    P + '.rp-kp{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:16px}' +
    P + '.rp-card{background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:14px 16px}' +
    P + '.rp-kp b{display:block;font-size:26px;font-weight:800;margin:4px 0}' +
    P + '.rp-f{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}' +
    P + '.rp-f button{border:1px solid rgba(167,139,250,.3);background:transparent;color:#c9c6e6;border-radius:999px;padding:5px 14px;font:inherit;font-size:12px;cursor:pointer}' +
    P + '.rp-f button.on{background:rgba(124,92,255,.22);color:#f1efff;border-color:rgba(167,139,250,.6)}' +
    P + '.rp-row{display:grid;grid-template-columns:42px minmax(0,1.8fr) minmax(0,1.4fr) 110px 130px minmax(0,1.6fr);gap:10px;align-items:start;padding:10px}' +
    P + '.rp-th{color:#8f8cb0;font-size:11.5px;border-bottom:1px solid rgba(167,139,250,.22)}' +
    P + 'details,' + P + '.rp-it{border-bottom:1px solid rgba(255,255,255,.06)}' +
    P + 'summary{list-style:none;cursor:pointer;border-radius:10px}' + P + 'summary::-webkit-details-marker{display:none}' +
    P + 'summary:hover{background:rgba(124,92,255,.08)}' +
    P + 'summary .rp-nm::after{content:" ‹";color:#8f8cb0}' + P + 'details[open] summary .rp-nm::after{content:" ⌄"}' +
    P + '.rp-q{display:block;color:#8f8cb0;font-size:11.5px;margin-top:3px}' +
    P + '.rp-x{color:#c4b5fd;font-weight:700}' +
    P + '.rp-dt{margin:0 52px 12px 10px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.04);color:#c9c6e6;font-size:12px;line-height:1.8;white-space:pre-line}' +
    P + '.rp-b{display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:800;border:1px solid}' +
    P + '.rp-b.ok{background:rgba(34,197,94,.14);color:#86efac;border-color:rgba(34,197,94,.35)}' +
    P + '.rp-b.go{background:rgba(59,130,246,.14);color:#93c5fd;border-color:rgba(59,130,246,.35)}' +
    P + '.rp-b.wt{background:rgba(234,179,8,.14);color:#fde68a;border-color:rgba(234,179,8,.35)}' +
    P + '.rp-b.no{background:rgba(239,68,68,.14);color:#fca5a5;border-color:rgba(239,68,68,.35)}' +
    P + '.rp-b.na{color:#8f8cb0;border-color:rgba(255,255,255,.12)}' +
    P + '.rp-sh{margin:18px 0 4px;font-size:15px;font-weight:800}' +
    P + '.rp-src{display:block;margin-top:4px;font-size:11.5px;color:#a9a6c9;font-weight:400}' +
    P + '.rp-src.miss{color:#fca5a5}' +
    P + '.rp-b.yes{background:rgba(124,92,255,.18);color:#d8ccff;border-color:rgba(167,139,250,.5)}' +
    P + '.rp-b.talk{background:rgba(234,179,8,.10);color:#fde68a;border-color:rgba(234,179,8,.3);border-style:dashed}' +
    P + '.rp-stk{display:flex;flex-direction:column;gap:5px;align-items:flex-start}' +
    P + '.rp-prog{height:6px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:8px}' + P + '.rp-prog i{display:block;height:100%;background:#7c5cff}' +
    '@media(max-width:1100px){' + P + '.rp-tbl{overflow-x:auto}' + P + '.rp-tbl>div{min-width:900px}}' +
    ':root[data-theme="light"] ' + P + '.rp{color:#160F40}:root[data-theme="light"] ' + P + '.rp-card{background:#fff;border-color:#e6e2f5}' +
    '</style>';
  let html = css + '<div class="rp">' +
    '<div class="rp-hd"><div><h1>' + e(RP2_LABEL) + '</h1><div class="rp-mu">بنود الكراسة وما أضافته ميادين · ' + d.items.length + ' بند</div></div>' +
    '<div style="display:flex;gap:10px;align-items:center"><span class="rp-mu">آخر تحديث: ' + e(now) + ' · دخولك: ' + e(role) + '</span><button type="button" class="rp-btn" onclick="loadResourcePlanning(true)">تحديث</button></div></div>';
  if (!d.items.length) {
    return html + '<div class="rp-card">ما فيه بيانات بعد. الصقي جدول البنود في تبويب «' + e(RP_TABS.scope.name) + '» في الشيت.</div></div>';
  }
  const kpi = function(label, value, color, sub) { return '<div class="rp-card"><span class="rp-mu">' + e(label) + '</span><b style="color:' + color + '">' + e(value) + '</b><span class="rp-mu">' + e(sub) + '</span></div>'; };
  html += '<div class="rp-kp">' +
    kpi('بنود الكراسة', d.scopeCount, '#e6e4f5', 'بند في النطاق') +
    kpi('بنود فيها إضافة', d.extraCount, '#c4b5fd', 'من بنود الكراسة') +
    kpi('بنود خارج الكراسة', d.outCount, '#c4b5fd', 'بند إضافي كامل') +
    kpi('بانتظار تعميد أو اعتماد', d.waitCount, '#fde68a', 'بند') +
    (d.priceTotal > 0 ? kpi('قيمة الإضافي', rpMoney_(d.priceTotal), '#86efac', 'ريال · من عمود قيمة الإضافي') : '') +
    '</div>';
  const pct = d.extrasTotal ? Math.round(d.filled / d.extrasTotal * 100) : 0;
  html += '<div class="rp-kp">' +
    '<div class="rp-card"><span class="rp-mu">تعبئة بيانات المطالبة</span><b style="color:#c4b5fd">' + d.filled + ' / ' + d.extrasTotal + '</b><span class="rp-mu">بند معبّى فيه المصدر و«يُطالب به؟»</span><div class="rp-prog"><i style="width:' + pct + '%"></i></div></div>' +
    kpi('يُطالب به', d.claimCount, '#d8ccff', 'بند جاهز للمطالبة') +
    kpi('يحتاج نقاش', d.talkCount, '#fde68a', 'بند') +
    kpi('بدون مرجع مكتوب', d.noRefCount, '#fca5a5', 'بند إضافي ما له إيميل أو محضر') +
    '</div>';
  const filt = "var p=this.closest('.rp');p.querySelectorAll('.rp-f button').forEach(function(x){x.classList.toggle('on',x===this)},this);" +
    "var k=this.getAttribute('data-k');p.querySelectorAll('[data-t]').forEach(function(r){r.style.display=(k==='all'||(' '+r.getAttribute('data-t')+' ').indexOf(' '+k+' ')>-1)?'':'none'})";
  html += '<div class="rp-card"><div class="rp-f">' +
    [['all', 'الكل'], ['x', 'فيها إضافة'], ['out', 'خارج الكراسة'], ['cl', 'يُطالب به'], ['talk', 'يحتاج نقاش'], ['nr', 'بدون مرجع'], ['wt', 'بانتظار تعميد'], ['no', 'ملغي']].map(function(f, i) {
      return '<button type="button" data-k="' + f[0] + '"' + (i ? '' : ' class="on"') + ' onclick="' + e(filt) + '">' + e(f[1]) + '</button>';
    }).join('') + '</div><div class="rp-tbl"><div>' +
    '<div class="rp-row rp-th"><span>#</span><span>البند والكمية</span><span>الإضافي من ميادين</span><span>الإجمالي</span><span>الحالة</span><span>الملاحظات</span></div>';
  let outShown = false;
  d.items.forEach(function(i) {
    if (i.out && !outShown) { outShown = true; html += '<div class="rp-sh" data-t="out x">بنود خارج الكراسة</div>'; }
    const tags = [i.hasExtra ? 'x' : '', i.out ? 'out' : '', i.st.k, i.hasExtra && i.claim.k === 'yes' ? 'cl' : '',
      i.hasExtra && i.claim.k === 'talk' ? 'talk' : '', i.hasExtra && d.noRef(i) ? 'nr' : ''].filter(String).join(' ');
    const src = !i.hasExtra ? '' : (i.source || i.ref)
      ? '<span class="rp-src' + (d.noRef(i) ? ' miss' : '') + '">' + e([i.source || 'المصدر غير محدد', i.ref || 'بدون مرجع'].join(' · ')) + '</span>'
      : '<span class="rp-src miss">المصدر والمرجع غير معبّأين</span>';
    const extra = i.extra || (i.out ? 'بند كامل' : '—');
    const row = '<div class="rp-row"><span class="rp-mu">' + e(i.no) + '</span>' +
      '<span><span class="rp-nm">' + e(i.name) + '</span>' + (i.qty ? '<span class="rp-q">' + e(i.qty) + '</span>' : '') + '</span>' +
      '<span class="' + (i.hasExtra ? 'rp-x' : 'rp-mu') + '">' + e(extra) + (i.price > 0 ? '<span class="rp-q">' + e(rpMoney_(i.price)) + ' ريال</span>' : '') + src + '</span>' +
      '<span>' + e(i.total || '—') + '</span>' +
      '<span class="rp-stk"><span class="rp-b ' + (i.st.k || 'na') + '">' + e(i.st.t) + '</span>' +
      (i.hasExtra ? '<span class="rp-b ' + (i.claim.k === 'no' ? 'na' : (i.claim.k || 'na')) + '">' + e(i.claim.t) + '</span>' : '') + '</span>' +
      '<span class="rp-mu" style="color:#c9c6e6">' + e(i.notes) + '</span></div>';
    html += i.details
      ? '<details data-t="' + tags + '"><summary>' + row + '</summary><div class="rp-dt">' + e(i.details) + '</div></details>'
      : '<div class="rp-it" data-t="' + tags + '">' + row + '</div>';
  });
  return html + '</div></div></div><div class="rp-mu" style="margin-top:12px">اضغطي على البند يطلع تفصيله من الكراسة. «بدون مرجع» يعني ما فيه إيميل أو محضر مكتوب، أو المرجع «شفهي». البنود بعد أول صف فاضي في الجدول، أو اللي ملاحظتها «غير مذكور في الكراسة»، تُحسب خارج الكراسة.</div></div>';
}

// ===== إيميل اعتماد الأمانة =====
// عند «اعتماد» الأمانة لملفات مهمة يُرسل إيميل واحد فورًا:
//   إلى: من اعتمد (من عمود email في حسابه بشيت المستخدمين)
//   نسخة CC: كل مستخدم عليه notify_amanah_approvals = TRUE وله email
// «غير معتمد» لا يُرسل عنه شيء. فشل الإرسال لا يلغي الاعتماد.
// وضع التجربة: إذا وُجدت Script Property باسم AMANAH_EMAIL_TEST_TO يذهب الإيميل لهذا العنوان فقط.
// الشعار: Script Property اختيارية MAYADEEN_LOGO_URL، وإلا يُستخدم شعار الداشبورد المنشور.
const AMANAH_EMAIL_TEST_PROPERTY = 'AMANAH_EMAIL_TEST_TO';
const AMANAH_EMAIL_SENDER_NAME = 'ميادين | مركز قيادة مشروع حدائق الملك عبدالله';
const AMANAH_EMAIL_DEFAULT_LOGO = 'https://mayadeen-x049.onrender.com/assets/mayadeen-logo-20261124.png';

function amanahMailEsc_(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

function amanahMailDate_(d) {
  const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const tz = 'Asia/Riyadh';
  const dow = Number(Utilities.formatDate(d, tz, 'u')) % 7;
  const h = Number(Utilities.formatDate(d, tz, 'H'));
  const date = Number(Utilities.formatDate(d, tz, 'd')) + ' ' + months[Number(Utilities.formatDate(d, tz, 'M')) - 1] + ' ' + Utilities.formatDate(d, tz, 'yyyy');
  return { day: days[dow], date: date, time: ((h % 12) || 12) + ':' + Utilities.formatDate(d, tz, 'mm') + ' ' + (h < 12 ? 'صباحًا' : 'مساءً') };
}

// التاريخ الهجري (أم القرى). إذا لم يدعمه الخادم يُترك فارغًا ويُكتفى بالميلادي.
const AMANAH_APPROVAL_REF_PREFIX = 'KAG-APR-';

// الرقم التالي = أكبر رقم مسجّل في عمود approval_ref + 1. يُستدعى داخل القفل فلا يتكرر.
function nextAmanahApprovalRef_(approvalRows) {
  let max = 0;
  (approvalRows || []).forEach(function(r) {
    const m = String(r.approval_ref || '').trim().match(/^KAG-APR-(\d+)$/i);
    if (m) max = Math.max(max, Number(m[1]));
  });
  return AMANAH_APPROVAL_REF_PREFIX + ('0000' + (max + 1)).slice(-Math.max(4, String(max + 1).length));
}

function amanahMailHtml_(job, when, testNote) {
  const e = amanahMailEsc_;
  const logo = String(PropertiesService.getScriptProperties().getProperty('MAYADEEN_LOGO_URL') || AMANAH_EMAIL_DEFAULT_LOGO);
  const cell = 'padding:8px 10px;border-bottom:1px solid #efedf7;font-size:13px';
  const row = function(label, value) { return '<tr><td style="' + cell + ';color:#6a6880;width:120px;background:#faf9fe">' + e(label) + '</td><td style="' + cell + '">' + value + '</td></tr>'; };
  const name = String(job.approverName || '').trim();
  const testBox = testNote ? '<div style="max-width:560px;margin:0 auto 10px;background:#fff7e0;border:1px solid #f3d27a;border-radius:10px;padding:8px 12px;color:#7a5600;font-size:12px;line-height:1.7">نسخة تجريبية · في التشغيل الفعلي:<br>' + testNote + '</div>' : '';
  return '<div dir="rtl" style="background:#f6f5fb;padding:20px 12px;font-family:Tahoma,Arial,sans-serif">' + testBox +
    '<table role="presentation" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;margin:0 auto;background:#ffffff;border:1px solid #e7e4f3;border-radius:14px;border-collapse:separate;overflow:hidden;color:#1b1640;line-height:1.8">' +
    '<tr><td style="padding:18px 22px;border-bottom:3px solid #5b53c9"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
    '<td style="text-align:right"><img src="' + e(logo) + '" alt="ميادين" width="120" style="display:block;width:120px;height:auto;border:0"></td>' +
    '<td style="text-align:left;color:#6a6880;font-size:11px;line-height:1.6">مشروع حدائق الملك عبدالله<br>مركز قيادة المشروع</td></tr></table></td></tr>' +
    '<tr><td style="padding:22px;font-size:13.5px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid #efedf7;margin-bottom:14px"><tr>' +
    '<td style="color:#6a6880;font-size:11.5px;padding-bottom:10px">الرقم المرجعي: ' + e(job.ref || '—') + '</td>' +
    '<td style="color:#6a6880;font-size:11.5px;padding-bottom:10px;text-align:left">' + e(when.date) + '</td></tr></table>' +
    '<p style="margin:0">' + (name ? e(amanahTitledName_(job.approverTitle, name)) : 'السادة الكرام،') + '</p>' +
    '<p style="margin:2px 0 0">تحية طيبة،</p>' +
    '<p style="margin:10px 0 0">نفيدكم بأنه تم تسجيل اعتمادكم لملفات المهمة الموضحة أدناه، شاكرين لكم تعاونكم.</p>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:14px 0">' +
    row('المهمة', '<b>' + e(job.code) + '</b> · ' + e(job.taskName || '—')) +
    row('تاريخ الاعتماد', e(when.day + ' ' + when.date + ' · ' + when.time)) +
    row('الحالة', '<span style="display:inline-block;background:#e8f7ee;color:#157a3e;border-radius:6px;padding:2px 10px;font-size:12px;font-weight:bold">معتمد</span>') +
    '</table>' +
    '<p style="margin:16px 0 0">مع خالص التحية،<br><b>إدارة المشروع</b><br><span style="color:#6a6880">شركة ميادين لتنظيم وتشغيل الفعاليات</span></p>' +
    '</td></tr>' +
    '<tr><td style="padding:12px 22px;background:#faf9fe;color:#8a87a3;font-size:11px;border-top:1px solid #efedf7">هذه رسالة آلية صادرة من نظام إدارة المشروع.</td></tr>' +
    '</table></div>';
}

function amanahNotifyRecipients_(ss) {
  const sheet = ensureRegisterSheet_(KAG_CONFIG.usersSheetName, getUserAccessHeaders_(), ss);
  const seen = {};
  return readSheetObjects_(sheet).rows.filter(function(u) {
    const email = String(u.email || '').trim().toLowerCase();
    if (!email || seen[email] || !parseBool_(u.notify_amanah_approvals)) return false;
    if (/disabled|inactive|موقوف|معطل/i.test(String(u.status || ''))) return false;
    seen[email] = true;
    return true;
  }).map(function(u) { return { email: String(u.email).trim(), name: String(u.display_name || u.username || '').trim() }; });
}

// لقب المعتمد في الإيميل من عمود title بشيت المستخدمين: فاضي = «الأستاذ/»، «أنثى» = «الأستاذة/»، أو أي لقب يُكتب كما هو (مثل: الدكتور).
function amanahTitledName_(title, name) {
  const t = String(title || '').trim();
  if (!name) return '';
  if (!t) return 'الأستاذ/ ' + name;
  if (/^(أنثى|انثى|female|f|أ)$/i.test(t)) return 'الأستاذة/ ' + name;
  return t.replace(/\/+$/, '') + '/ ' + name;
}

function amanahApproverTitle_(ss, session) {
  const sheet = ss.getSheetByName(KAG_CONFIG.usersSheetName);
  if (!sheet || !session) return '';
  const me = String(session.username || '').trim().toLowerCase();
  const hit = readSheetObjects_(sheet).rows.filter(function(u) { return String(u.username || '').trim().toLowerCase() === me; })[0];
  return hit ? String(hit.title || '').trim() : '';
}

function amanahApproverEmail_(ss, session) {
  const direct = String((session && session.email) || '').trim();
  if (direct) return direct;
  const sheet = ss.getSheetByName(KAG_CONFIG.usersSheetName);
  if (!sheet || !session) return '';
  const me = String(session.username || '').trim().toLowerCase();
  const hit = readSheetObjects_(sheet).rows.filter(function(u) { return String(u.username || '').trim().toLowerCase() === me; })[0];
  return hit ? String(hit.email || '').trim() : '';
}

// يرسل إيميل الاعتماد. لا يرمي أخطاء: فشل الإيميل لا يلغي الاعتماد.
function sendAmanahApprovalEmails_(job) {
  try {
    const testTo = String(PropertiesService.getScriptProperties().getProperty(AMANAH_EMAIL_TEST_PROPERTY) || '').trim();
    job.at = job.at || new Date();
    const when = amanahMailDate_(job.at);
    const approver = String(job.approverEmail || '').trim();
    const cc = amanahNotifyRecipients_(job.ss).filter(function(r) { return r.email.toLowerCase() !== approver.toLowerCase(); });
    // إذا لم يكن لحساب المعتمد إيميل، يذهب الإيميل للمدراء مباشرة حتى لا يضيع الإشعار.
    const to = approver ? [approver] : cc.map(function(r) { return r.email; });
    const ccList = approver ? cc.map(function(r) { return r.email; }) : [];
    const subject = 'تأكيد تسجيل الاعتماد | ' + (job.ref ? job.ref + ' | ' : '') + job.code + ' ' + (job.taskName || '');
    const text = 'تم تسجيل اعتماد ملفات المهمة ' + job.code + ' ' + (job.taskName || '') + '\nتاريخ الاعتماد: ' + when.day + ' ' + when.date + ' · ' + when.time + '\nإدارة المشروع - شركة ميادين لتنظيم وتشغيل الفعاليات';
    const e = amanahMailEsc_;
    const note = testTo ? 'إلى: ' + e(approver ? (job.approverName || '') + ' (' + approver + ')' : 'لا يوجد إيميل لحساب المعتمد، فيذهب للمدراء') +
      '<br>نسخة CC: ' + e(cc.length ? cc.map(function(r) { return r.name + ' (' + r.email + ')'; }).join('، ') : 'لا أحد بعد (لم يُضف أحد في notify_amanah_approvals)') : '';
    const finalTo = testTo ? [testTo] : to;
    if (!finalTo.length) { Logger.log('[amanah_mail] no recipients for ' + job.code); return; }
    const opts = { to: finalTo.join(','), subject: (testTo ? '[تجربة] ' : '') + subject, htmlBody: amanahMailHtml_(job, when, note), body: text, name: AMANAH_EMAIL_SENDER_NAME };
    if (!testTo && ccList.length) opts.cc = ccList.join(',');
    MailApp.sendEmail(opts);
  } catch (err) {
    Logger.log('[amanah_mail] failed: ' + err);
  }
}

// شغّليها من المحرر لتجربة شكل الإيميل بدون اعتماد حقيقي. تتطلب AMANAH_EMAIL_TEST_TO.
function sendAmanahApprovalTestEmails() {
  const testTo = String(PropertiesService.getScriptProperties().getProperty(AMANAH_EMAIL_TEST_PROPERTY) || '').trim();
  if (!testTo) throw new Error('أضيفي Script Property باسم ' + AMANAH_EMAIL_TEST_PROPERTY + ' وقيمتها إيميلك أولًا.');
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let code = 'p.34', taskName = 'اعداد خطة كبار الشخصيات والبروتوكول', path = 'المراسم';
  try {
    const row = getTaskRows_()[0];
    if (row) { code = taskCodeKey_(getField_(row, WBS_FIELD_ALIASES.taskId)) || code; taskName = String(getField_(row, WBS_FIELD_ALIASES.taskName) || taskName); path = String(getField_(row, WBS_FIELD_ALIASES.mainPath) || path); }
  } catch (err) { Logger.log('[amanah_mail] sample task fallback: ' + err); }
  let ref = AMANAH_APPROVAL_REF_PREFIX + '0001';
  try { ref = nextAmanahApprovalRef_(readSheetObjects_(ensureRegisterSheet_(TASK_FILE_APPROVALS_SHEET, getTaskFileApprovalHeaders_(), ss)).rows); } catch (err) { Logger.log('[amanah_mail] ref: ' + err); }
  sendAmanahApprovalEmails_({ ss: ss, code: code, ref: ref, taskName: taskName, path: path, approverName: 'فيصل الفريدي', approverEmail: 'client@example.com', at: new Date() });
  Logger.log('تم إرسال إيميل تجريبي إلى ' + testTo);
}


// Bundled inquiry module. Source: apps-script/Inquiries.gs
const INQUIRY_PROJECT_ID = "KAG";
const KAG_INQUIRY_CONFIG = Object.freeze({
  inquiriesSheetName: "Inquiries",
  inquiryRepliesSheetName: "Inquiry Replies",
  inquiryEventsSheetName: "Inquiry Events",
  inquiryReadsSheetName: "Inquiry Reads",
  inquiryNotificationsSheetName: "Inquiry Notifications",
});
let kagInquiryContext = null;
const INQUIRY_DETAIL_PAGE_SIZE = 100;
const INQUIRY_DETAIL_CHUNK_SIZE = 100;
const INQUIRY_SCHEMA_CACHE_KEY = "kag-inquiry-schema-v1";
const INQUIRY_SCHEMA_CACHE_TTL_SECONDS = 21600;
const INQUIRY_LIST_CACHE_TTL_SECONDS = 300;
const INQUIRY_GENERATION_PROPERTY_PREFIX = "kag-inquiry-generation-v1:";
const inquiryFallbackGenerations_ = {};
const INQUIRY_STATUS = ["جديد", "قيد المعالجة", "تمت الإجابة", "مغلق"];
const INQUIRY_PRIORITY = ["عادي", "عاجل"];

function inquiryPerfStart_(action) {
  return {
    action: String(action || "inquiry"),
    started_at_ms: Date.now(),
    spreadsheet_accesses: 0,
    sheet_reads: 0,
    rows_read: 0,
    response_size_chars: 0,
    cache_hits: 0,
    cache_misses: 0,
    timings_ms: {},
  };
}
function inquiryPerfTimed_(name, callback) {
  const started = Date.now();
  try {
    return callback();
  } finally {
    const perf = kagInquiryContext && kagInquiryContext.perf;
    if (perf)
      perf.timings_ms[name] =
        (perf.timings_ms[name] || 0) + (Date.now() - started);
  }
}
function inquiryPerfCache_(hit) {
  const perf = kagInquiryContext && kagInquiryContext.perf;
  if (!perf) return;
  if (hit) perf.cache_hits++;
  else perf.cache_misses++;
}
function inquiryPerfRead_(range, sheetName) {
  const values = range.getValues();
  const perf = kagInquiryContext && kagInquiryContext.perf;
  if (perf) {
    perf.sheet_reads++;
    perf.rows_read += values.length;
  }
  return values;
}
function inquiryPerfFinish_() {
  const perf = kagInquiryContext && kagInquiryContext.perf;
  if (!perf || perf.logged) return;
  perf.logged = true;
  if (typeof Logger === "undefined" || !Logger.log) return;
  Logger.log(
    "[inquiry_perf] " +
      JSON.stringify({
        action: perf.action,
        duration_ms: Date.now() - perf.started_at_ms,
        rows_read: perf.rows_read,
        spreadsheet_accesses: perf.spreadsheet_accesses,
        sheet_reads: perf.sheet_reads,
        response_size_chars: perf.response_size_chars,
        cache_hits: perf.cache_hits,
        cache_misses: perf.cache_misses,
        timings_ms: perf.timings_ms,
      }),
  );
}
function inquiryPerfResponse_(response) {
  const perf = kagInquiryContext && kagInquiryContext.perf;
  if (perf) perf.response_size_chars = JSON.stringify(response).length;
  return response;
}
function inquirySpreadsheet_() {
  if (!kagInquiryContext) {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  }
  if (kagInquiryContext.spreadsheet) {
    inquiryPerfCache_(true);
    return kagInquiryContext.spreadsheet;
  }
  inquiryPerfCache_(false);
  kagInquiryContext.perf.spreadsheet_accesses++;
  kagInquiryContext.spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  return kagInquiryContext.spreadsheet;
}
function inquiryRequestCacheGet_(key) {
  if (!kagInquiryContext || !kagInquiryContext.rows[key]) {
    inquiryPerfCache_(false);
    return null;
  }
  inquiryPerfCache_(true);
  return kagInquiryContext.rows[key];
}
function inquiryCache_() {
  try {
    return typeof CacheService !== "undefined" && CacheService.getScriptCache
      ? CacheService.getScriptCache()
      : null;
  } catch (error) {
    return null;
  }
}
function inquiryCacheGet_(key) {
  try {
    const cache = inquiryCache_();
    return cache ? cache.get(key) : null;
  } catch (error) {
    return null;
  }
}
function inquiryCachePut_(key, value, ttl) {
  try {
    const cache = inquiryCache_();
    if (cache) cache.put(key, value, ttl);
  } catch (error) {}
}
function inquiryCacheRemove_(key) {
  try {
    const cache = inquiryCache_();
    if (cache) cache.remove(key);
  } catch (error) {}
}
function inquiryGenerationStore_() {
  return typeof PropertiesService !== "undefined" &&
    PropertiesService.getScriptProperties
    ? PropertiesService.getScriptProperties()
    : null;
}
function inquiryGeneration_(name) {
  const key = INQUIRY_GENERATION_PROPERTY_PREFIX + name,
    store = inquiryGenerationStore_();
  if (store) return String(store.getProperty(key) || "0");
  return String(inquiryFallbackGenerations_[key] || "0");
}
function inquiryGenerationSnapshot_(username) {
  return {
    global: inquiryGeneration_("global"),
    user: inquiryGeneration_("user:" + username),
  };
}
function inquirySameGeneration_(left, right) {
  return left.global === right.global && left.user === right.user;
}
function inquiryBumpGeneration_(name) {
  const key = INQUIRY_GENERATION_PROPERTY_PREFIX + name,
    value = inquiryNow_() + ":" + Utilities.getUuid(),
    store = inquiryGenerationStore_();
  if (store) store.setProperty(key, value);
  else inquiryFallbackGenerations_[key] = value;
  return value;
}
function inquiryInvalidateGlobal_() {
  inquiryBumpGeneration_("global");
}
function inquiryInvalidateUser_(username) {
  inquiryBumpGeneration_("user:" + username);
}

function inquiryHeaders_() {
  return [
    "inquiry_id",
    "project_id",
    "title",
    "details",
    "sender_username",
    "recipient_username",
    "task_id",
    "task_title",
    "priority",
    "status",
    "created_at",
    "updated_at",
    "request_id",
  ];
}
function inquiryReplyHeaders_() {
  return [
    "reply_id",
    "inquiry_id",
    "project_id",
    "author_username",
    "body",
    "created_at",
    "request_id",
  ];
}
function inquiryEventHeaders_() {
  return [
    "event_id",
    "inquiry_id",
    "project_id",
    "event_type",
    "actor_username",
    "from_value",
    "to_value",
    "created_at",
    "request_id",
  ];
}
function inquiryReadHeaders_() {
  return ["inquiry_id", "project_id", "username", "last_read_at"];
}
function inquiryNotificationHeaders_() {
  return [
    "notification_id",
    "project_id",
    "inquiry_id",
    "username",
    "kind",
    "created_at",
    "read_at",
    "request_key",
  ];
}
function inquirySheet_(name, headers) {
  const ss = inquirySpreadsheet_(),
    s = ss.getSheetByName(name);
  if (!s) throw new Error("تبويب الاستفسارات غير موجود: " + name);
  if (kagInquiryContext && kagInquiryContext.schemaValidated) return s;
  const actual = inquiryPerfRead_(
    s.getRange(1, 1, 1, headers.length),
    name,
  )[0];
  headers.forEach(function (h, i) {
    if (String(actual[i] || "").trim() !== h)
      throw new Error(
        "عنوان غير مطابق في " + name + "، العمود " + (i + 1) + ": المطلوب " + h,
      );
  });
  return s;
}
function inquiryRows_(name, headers) {
  const cached = inquiryRequestCacheGet_(name);
  if (cached) return cached;
  const s = inquirySheet_(name, headers),
    n = s.getLastRow(),
    values =
      n < 2
        ? []
        : inquiryPerfRead_(
            s.getRange(2, 1, n - 1, headers.length),
            name,
          ),
    rows = values
            .map(function (v, i) {
              const o = { _row: i + 2 };
              headers.forEach(function (h, j) {
                o[h] =
                  v[j] instanceof Date
                    ? v[j].toISOString()
                    : String(v[j] === undefined ? "" : v[j]);
              });
              return o;
            })
            .filter(function (r) {
              return r.project_id === INQUIRY_PROJECT_ID;
            });
  if (kagInquiryContext) kagInquiryContext.rows[name] = rows;
  return rows;
}
// Detail reads are deliberately independent of inquiryRows_: they walk append-only
// history sheets from the newest rows backwards and never populate the full-sheet
// request cache.
function inquiryTailRows_(name, headers, inquiryId, limit) {
  const s = inquirySheet_(name, headers),
    lastRow = s.getLastRow(),
    wanted = Math.max(1, Math.min(Number(limit) || INQUIRY_DETAIL_PAGE_SIZE, 1000)),
    chunkSize = Math.max(INQUIRY_DETAIL_CHUNK_SIZE, wanted);
  let endRow = lastRow,
    rows = [],
    stoppedEarly = false;
  while (endRow >= 2 && rows.length < wanted) {
    const startRow = Math.max(2, endRow - chunkSize + 1),
      values = inquiryPerfRead_(
        s.getRange(startRow, 1, endRow - startRow + 1, headers.length),
        name,
      );
    for (let i = values.length - 1; i >= 0 && rows.length < wanted; i--) {
      const value = values[i],
        row = { _row: startRow + i };
      headers.forEach(function (header, column) {
        row[header] =
          value[column] instanceof Date
            ? value[column].toISOString()
            : String(value[column] === undefined ? "" : value[column]);
      });
      if (
        row.project_id === INQUIRY_PROJECT_ID &&
        row.inquiry_id === String(inquiryId)
      )
        rows.push(row);
    }
    endRow = startRow - 1;
    stoppedEarly = rows.length >= wanted && endRow >= 2;
  }
  rows.reverse();
  return { rows: rows, has_older: stoppedEarly };
}
function inquirySafeCell_(v) {
  return typeof v === "string" && /^[=+@-]/.test(v) ? "'" + v : v;
}
function inquiryGroupBy_(name, headers, key) {
  const cache = kagInquiryContext && kagInquiryContext.indexes;
  const cacheKey = name + ":" + key;
  if (cache && cache[cacheKey]) return cache[cacheKey];
  const grouped = {};
  inquiryRows_(name, headers).forEach(function (row) {
    const value = String(row[key] || "");
    (grouped[value] || (grouped[value] = [])).push(row);
  });
  if (cache) cache[cacheKey] = grouped;
  return grouped;
}
function inquiryUserReadMap_(username) {
  const cache = kagInquiryContext && kagInquiryContext.indexes;
  const cacheKey = "reads:" + username;
  if (cache && cache[cacheKey]) return cache[cacheKey];
  const result = {};
  inquiryRows_(KAG_INQUIRY_CONFIG.inquiryReadsSheetName, inquiryReadHeaders_())
    .forEach(function (row) {
      if (row.username === username) result[row.inquiry_id] = row;
    });
  if (cache) cache[cacheKey] = result;
  return result;
}
function inquiryAppend_(name, headers, obj) {
  inquirySheet_(name, headers).appendRow(
    headers.map(function (h) {
      return inquirySafeCell_(obj[h] === undefined ? "" : obj[h]);
    }),
  );
  if (kagInquiryContext) {
    delete kagInquiryContext.rows[name];
    kagInquiryContext.indexes = {};
  }
  return obj;
}
function inquiryNow_() {
  return new Date().toISOString();
}
function inquiryText_(v, max, label) {
  const s = String(v === undefined ? "" : v).trim();
  if (!s) throw new Error(label + " مطلوب");
  if (s.length > max) throw new Error(label + " يتجاوز الحد المسموح");
  return s;
}
function inquiryIsAdmin_(u) {
  return hasFullAccess_(u) || parseBool_(u.can_manage_users);
}
function inquiryCanUse_(u) {
  // requireSession_ supplies only an authenticated, currently active user.
  // Inquiry access is intentionally independent of page, path, role and
  // access-level entitlements; record/action checks remain enforced below.
  return !!u && !!u.username;
}
function inquiryCanViewTask_(u) {
  const p = normalizeAllowedPages_(u);
  return (
    hasFullAccess_(u) || p.indexOf("*") !== -1 || p.indexOf("tasks") !== -1
  );
}
function inquiryUsers_() {
  if (kagInquiryContext && kagInquiryContext.users) {
    inquiryPerfCache_(true);
    return kagInquiryContext.users;
  }
  inquiryPerfCache_(false);
  const sheet = inquirySpreadsheet_().getSheetByName(
    KAG_CONFIG.usersSheetName,
  );
  if (!sheet) throw new Error("جدول حسابات المستخدمين غير موجود");
  const values = inquiryPerfRead_(sheet.getDataRange(), KAG_CONFIG.usersSheetName),
    headers = values.shift() || [],
    seen = {};
  ["username", "status", "allowed_pages", "access_level"].forEach(function (h) {
    if (headers.indexOf(h) < 0) throw new Error("عنوان حسابات مفقود: " + h);
  });
  const users = values
    .map(function (row) {
      const user = {};
      headers.forEach(function (h, i) {
        user[String(h)] = row[i];
      });
      user.username = String(user.username || "")
        .trim()
        .toLowerCase();
      return user;
    })
    .filter(function (user) {
      if (
        !user.username ||
        String(user.status || "active")
          .trim()
          .toLowerCase() !== "active"
      )
        return false;
      if (seen[user.username])
        throw new Error("حساب مكرر في جدول المستخدمين: " + user.username);
      seen[user.username] = true;
      return true;
    });
  if (kagInquiryContext) kagInquiryContext.users = users;
  return users;
}
function inquiryPublicUser_(u) {
  return {
    username: String(u.username || ""),
    display_name: String(u.display_name || u.username || ""),
    role: String(u.role || ""),
  };
}
function inquiryRedirectUsers_(q, currentUser) {
  const task = q && q.task_id ? inquiryTask_(q.task_id) : null;
  return inquiryUsers_()
    .filter(function (candidate) {
      return (
        candidate.username !== currentUser.username &&
        (!task || inquiryCanViewTask_(candidate))
      );
    })
    .map(inquiryPublicUser_);
}
function inquiryFindUser_(username) {
  const key = String(username || "")
    .trim()
    .toLowerCase();
  return (
    inquiryUsers_().find(function (u) {
      return (
        String(u.username || "")
          .trim()
          .toLowerCase() === key
      );
    }) || null
  );
}
function inquiryTasks_() {
  if (kagInquiryContext && kagInquiryContext.tasks) {
    inquiryPerfCache_(true);
    return kagInquiryContext.tasks;
  }
  inquiryPerfCache_(false);
  const rows = readOfficialWbsTasks_(
    inquirySpreadsheet_(),
  ).rows;
  const perf = kagInquiryContext && kagInquiryContext.perf;
  if (perf) {
    perf.sheet_reads++;
    perf.rows_read += rows.length + 1;
  }
  if (!Array.isArray(rows)) throw new Error("تعذر قراءة المهام الرسمية");
  if (kagInquiryContext) kagInquiryContext.tasks = rows;
  return rows;
}
function inquiryTask_(taskId) {
  if (!taskId) return null;
  return (
    inquiryTasks_().find(function (r) {
      return taskCode_(r) === String(taskId);
    }) || null
  );
}
function inquiryEligibleRecipient_(username, task) {
  const u = inquiryFindUser_(username);
  if (!u) throw new Error("المستلم غير نشط أو غير موجود");
  if (task && !inquiryCanViewTask_(u))
    throw new Error("المستلم لا يملك صلاحية الاطلاع على المهمة");
  return u;
}
function inquiryFind_(id) {
  return (
    inquiryRows_(KAG_INQUIRY_CONFIG.inquiriesSheetName, inquiryHeaders_()).find(
      function (x) {
        return (
          x.inquiry_id === String(id) && x.project_id === INQUIRY_PROJECT_ID
        );
      },
    ) || null
  );
}
function inquiryCanAccess_(q, u) {
  return (
    inquiryIsAdmin_(u) ||
    q.sender_username === u.username ||
    q.recipient_username === u.username
  );
}
function inquiryRequire_(id, u) {
  const q = inquiryFind_(id);
  if (!q) throw new Error("الاستفسار غير موجود");
  if (!inquiryCanAccess_(q, u))
    throw new Error("Forbidden: inquiry access denied");
  return q;
}
function inquiryDisplayNameMap_() {
  if (kagInquiryContext && kagInquiryContext.indexes.displayNames)
    return kagInquiryContext.indexes.displayNames;
  const m = {};
  inquiryUsers_().forEach(function (u) {
    m[u.username] = u.display_name || u.username;
  });
  if (kagInquiryContext) kagInquiryContext.indexes.displayNames = m;
  return m;
}

// The list view has an authoritative notification for every mutation that can
// make an inquiry unread.  Building the list from that compact sheet avoids
// scanning the (potentially very large) reply history.  Reply rows remain a
// detail-only concern and are read lazily by inquiryTailRows_.
function inquiryUnreadNotificationMap_(username) {
  const cache = kagInquiryContext && kagInquiryContext.indexes;
  const cacheKey = "unread-notifications:" + username;
  if (cache && cache[cacheKey]) return cache[cacheKey];
  const result = {};
  inquiryRows_(
    KAG_INQUIRY_CONFIG.inquiryNotificationsSheetName,
    inquiryNotificationHeaders_(),
  ).forEach(function (notification) {
    if (notification.username === username && !notification.read_at) {
      const state = result[notification.inquiry_id] || { any: false, reply: false };
      state.any = true;
      if (notification.kind === "رد جديد") state.reply = true;
      result[notification.inquiry_id] = state;
    }
  });
  if (cache) cache[cacheKey] = result;
  return result;
}
function inquiryUpdateRow_(q, changes) {
  const h = inquiryHeaders_(),
    s = inquirySheet_(KAG_INQUIRY_CONFIG.inquiriesSheetName, h);
  Object.keys(changes).forEach(function (k) {
    q[k] = changes[k];
  });
  s.getRange(q._row, 1, 1, h.length).setValues([
    h.map(function (k) {
      return inquirySafeCell_(q[k] === undefined ? "" : q[k]);
    }),
  ]);
  if (kagInquiryContext)
    delete kagInquiryContext.rows[KAG_INQUIRY_CONFIG.inquiriesSheetName];
  if (kagInquiryContext) kagInquiryContext.indexes = {};
  return q;
}
function inquiryEvent_(q, type, actor, from, to, requestId) {
  return inquiryAppend_(
    KAG_INQUIRY_CONFIG.inquiryEventsSheetName,
    inquiryEventHeaders_(),
    {
      event_id: Utilities.getUuid(),
      inquiry_id: q.inquiry_id,
      project_id: INQUIRY_PROJECT_ID,
      event_type: type,
      actor_username: actor.username,
      from_value: from || "",
      to_value: to || "",
      created_at: inquiryNow_(),
      request_id: requestId || "",
    },
  );
}
function inquiryNotify_(q, username, kind, key) {
  if (!username) return;
  const h = inquiryNotificationHeaders_(),
    rows = inquiryRows_(KAG_INQUIRY_CONFIG.inquiryNotificationsSheetName, h);
  if (
    rows.some(function (n) {
      return n.request_key === key && n.username === username;
    })
  )
    return;
  inquiryAppend_(KAG_INQUIRY_CONFIG.inquiryNotificationsSheetName, h, {
    notification_id: Utilities.getUuid(),
    project_id: INQUIRY_PROJECT_ID,
    inquiry_id: q.inquiry_id,
    username: username,
    kind: kind,
    created_at: inquiryNow_(),
    read_at: "",
    request_key: key,
  });
}
function inquiryReadCursor_(q, u, replies) {
  replies = replies || inquiryTailRows_(
    KAG_INQUIRY_CONFIG.inquiryRepliesSheetName,
    inquiryReplyHeaders_(),
    q.inquiry_id,
    1,
  ).rows;
  const notifications = inquiryRows_(
    KAG_INQUIRY_CONFIG.inquiryNotificationsSheetName,
    inquiryNotificationHeaders_(),
  ).filter(function (n) {
    return (
      n.inquiry_id === q.inquiry_id && n.username === u.username && !n.read_at
    );
  });
  const boundaries = [q.created_at]
    .concat(
      replies.map(function (r) {
        return r.created_at;
      }),
    )
    .filter(Boolean)
    .sort();
  return {
    through_at: boundaries.length ? boundaries[boundaries.length - 1] : "",
    notification_ids: notifications.map(function (n) {
      return n.notification_id;
    }),
  };
}
function inquiryReplyBoundaryExists_(inquiryId, through) {
  const headers = inquiryReplyHeaders_(),
    sheet = inquirySheet_(KAG_INQUIRY_CONFIG.inquiryRepliesSheetName, headers),
    createdAtColumn = headers.indexOf("created_at"),
    inquiryIdColumn = headers.indexOf("inquiry_id"),
    projectIdColumn = headers.indexOf("project_id");
  let endRow = sheet.getLastRow();
  while (endRow >= 2) {
    const startRow = Math.max(2, endRow - INQUIRY_DETAIL_CHUNK_SIZE + 1),
      values = inquiryPerfRead_(
        sheet.getRange(startRow, 1, endRow - startRow + 1, headers.length),
        KAG_INQUIRY_CONFIG.inquiryRepliesSheetName,
      );
    if (values.some(function (row) {
      const createdAt = row[createdAtColumn] instanceof Date
        ? row[createdAtColumn].toISOString()
        : String(row[createdAtColumn] === undefined ? "" : row[createdAtColumn]);
      return (
        String(row[inquiryIdColumn] || "") === String(inquiryId) &&
        String(row[projectIdColumn] || "") === INQUIRY_PROJECT_ID &&
        createdAt === through
      );
    })) return true;
    endRow = startRow - 1;
  }
  return false;
}
function inquiryMarkRead_(q, u, cursor) {
  const through = String((cursor && cursor.through_at) || ""),
    ids = Array.isArray(cursor && cursor.notification_ids)
      ? cursor.notification_ids.map(String)
      : [];
  const parsed = Date.parse(through),
    nowMs = Date.now();
  if (!through || !isFinite(parsed) || parsed > nowMs)
    throw new Error("حد القراءة غير صالح");
  if (through !== q.created_at && !inquiryReplyBoundaryExists_(q.inquiry_id, through))
    throw new Error("حد القراءة لم يعد صالحًا");
  const h = inquiryReadHeaders_(),
    s = inquirySheet_(KAG_INQUIRY_CONFIG.inquiryReadsSheetName, h),
    rows = inquiryRows_(KAG_INQUIRY_CONFIG.inquiryReadsSheetName, h),
    r = rows.find(function (x) {
      return x.inquiry_id === q.inquiry_id && x.username === u.username;
    });
  const current = r ? r.last_read_at : "",
    next = !current || through > current ? through : current,
    vals = {
      inquiry_id: q.inquiry_id,
      project_id: INQUIRY_PROJECT_ID,
      username: u.username,
      last_read_at: next,
    };
  if (!r)
    s.appendRow(
      h.map(function (k) {
        return vals[k];
      }),
    );
  else if (next !== current)
    s.getRange(r._row, 1, 1, h.length).setValues([
      h.map(function (k) {
        return vals[k];
      }),
    ]);
  const nh = inquiryNotificationHeaders_(),
    ns = inquirySheet_(KAG_INQUIRY_CONFIG.inquiryNotificationsSheetName, nh),
    allowed = {};
  ids.forEach(function (id) {
    allowed[id] = true;
  });
  const notificationRows = inquiryRows_(KAG_INQUIRY_CONFIG.inquiryNotificationsSheetName, nh)
    .filter(function (n) {
      return (
        allowed[n.notification_id] &&
        n.inquiry_id === q.inquiry_id &&
        n.username === u.username &&
        !n.read_at &&
        Date.parse(n.created_at) <= nowMs
      );
    })
    .map(function (n) {
      return "G" + n._row;
    });
  if (notificationRows.length)
    ns.getRangeList(notificationRows).setValue(inquiryNow_());
  if (kagInquiryContext) {
    delete kagInquiryContext.rows[KAG_INQUIRY_CONFIG.inquiryReadsSheetName];
    delete kagInquiryContext.rows[
      KAG_INQUIRY_CONFIG.inquiryNotificationsSheetName
    ];
    kagInquiryContext.indexes = {};
  }
  return { last_read_at: next };
}
function inquirySerializeImpl_(q, u, detail, detailLimit) {
  // The list route uses inquiryListItem_ directly, but keep the non-detail
  // serializer cheap as a regression guard for compatibility callers.
  if (!detail)
    return inquiryListItem_(
      q,
      u,
      inquiryDisplayNameMap_(),
      inquiryUnreadNotificationMap_(u.username),
    );
  const names = inquiryDisplayNameMap_(),
    read = inquiryUserReadMap_(u.username)[q.inquiry_id],
    limit = Math.max(1, Math.min(Number(detailLimit) || INQUIRY_DETAIL_PAGE_SIZE, 1000)),
    replyPage = detail
      ? inquiryTailRows_(KAG_INQUIRY_CONFIG.inquiryRepliesSheetName, inquiryReplyHeaders_(), q.inquiry_id, limit)
      : null,
    eventPage = detail
      ? inquiryTailRows_(KAG_INQUIRY_CONFIG.inquiryEventsSheetName, inquiryEventHeaders_(), q.inquiry_id, limit)
      : null,
    replies = detail
      ? replyPage.rows
      : (inquiryGroupBy_(KAG_INQUIRY_CONFIG.inquiryRepliesSheetName, inquiryReplyHeaders_(), "inquiry_id")[q.inquiry_id] || []),
    events = detail ? eventPage.rows : [],
    notifications = inquiryGroupBy_(
      KAG_INQUIRY_CONFIG.inquiryNotificationsSheetName,
      inquiryNotificationHeaders_(),
      "inquiry_id",
    )[q.inquiry_id] || [],
    hasUnreadNotification = notifications.some(function (n) {
      return n.username === u.username && !n.read_at;
    });
  const last = read ? read.last_read_at : "",
    out = Object.assign({}, q, {
      sender_name: names[q.sender_username] || q.sender_username,
      recipient_name: names[q.recipient_username] || q.recipient_username,
      unread:
        hasUnreadNotification ||
        replies.some(function (r) {
          return (
            r.author_username !== u.username && (!last || r.created_at > last)
          );
        }),
    });
  if (q.task_id && !inquiryCanViewTask_(u)) {
    out.task_id = "";
    out.task_title = "";
  }
  delete out._row;
  if (detail) {
    out.replies = replies.map(function (r) {
      return Object.assign({}, r, {
        author_name: names[r.author_username] || r.author_username,
      });
    });
    out.events = events.map(function (e) {
      return Object.assign({}, e, {
        actor_name: names[e.actor_username] || e.actor_username,
      });
    });
    out.can_admin = inquiryIsAdmin_(u);
    out.can_reply = q.status !== "مغلق";
    out.read_cursor = inquiryReadCursor_(q, u, replies);
    out.reply_count = replies.length;
    out.event_count = events.length;
    out.has_older_replies = replyPage.has_older;
    out.has_older_events = eventPage.has_older;
  }
  return out;
}
function inquirySerialize_(q, u, detail, detailLimit) {
  return inquiryPerfTimed_("serialization", function () {
    return inquirySerializeImpl_(q, u, detail, detailLimit);
  });
}
function inquiryListItem_(q, u, names, unread) {
  return {
    inquiry_id: q.inquiry_id,
    project_id: q.project_id,
    title: q.title,
    sender_username: q.sender_username,
    sender_name: names[q.sender_username] || q.sender_username,
    recipient_username: q.recipient_username,
    recipient_name: names[q.recipient_username] || q.recipient_username,
    task_id: q.task_id && inquiryCanViewTask_(u) ? q.task_id : "",
    task_title: q.task_id && inquiryCanViewTask_(u) ? q.task_title : "",
    priority: q.priority,
    status: q.status,
    updated_at: q.updated_at,
    unread: !!(unread[q.inquiry_id] && unread[q.inquiry_id].any),
  };
}
function inquiryList_(u, scope) {
  if (scope === "all" && !inquiryIsAdmin_(u))
    throw new Error("Forbidden: administration required");
  const names = inquiryDisplayNameMap_(),
    unread = inquiryUnreadNotificationMap_(u.username);
  return inquiryRows_(KAG_INQUIRY_CONFIG.inquiriesSheetName, inquiryHeaders_())
    .filter(function (q) {
      if (q.project_id !== INQUIRY_PROJECT_ID || !inquiryCanAccess_(q, u))
        return false;
      if (scope === "mine") return q.sender_username === u.username;
      if (scope === "assigned") return q.recipient_username === u.username;
      return true;
    })
    .map(function (q) {
      return inquiryListItem_(q, u, names, unread);
    })
    .sort(function (a, b) {
      return b.updated_at.localeCompare(a.updated_at);
    });
}
function inquirySummary_(u) {
  const all = inquiryRows_(KAG_INQUIRY_CONFIG.inquiriesSheetName, inquiryHeaders_())
      .filter(function (q) { return inquiryCanAccess_(q, u); }),
    unread = inquiryUnreadNotificationMap_(u.username);
  return {
    needs_reply: all.filter(function (q) {
      return (
        q.recipient_username === u.username &&
        (q.status === "جديد" || q.status === "قيد المعالجة")
      );
    }).length,
    new_replies: all.filter(function (q) {
      return (
        q.sender_username === u.username &&
        !!(unread[q.inquiry_id] && unread[q.inquiry_id].reply)
      );
    }).length,
  };
}
function inquiryListCacheKey_(u, generation) {
  return [
    "kag-inquiry-list-v1",
    u.username,
    inquiryIsAdmin_(u) ? "admin" : "user",
    inquiryCanViewTask_(u) ? "tasks" : "no-tasks",
    generation.global,
    generation.user,
  ].join(":");
}
function inquiryBuildListState_(u) {
  return { items: inquiryList_(u, "accessible"), summary: inquirySummary_(u) };
}
function inquiryResetListBuild_() {
  if (kagInquiryContext) {
    kagInquiryContext.rows = {};
    kagInquiryContext.indexes = {};
  }
}
function inquiryListState_(u) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const before = inquiryGenerationSnapshot_(u.username),
      key = inquiryListCacheKey_(u, before),
      cached = inquiryCacheGet_(key),
      afterGet = inquiryGenerationSnapshot_(u.username);
    if (cached && inquirySameGeneration_(before, afterGet)) {
      try {
        inquiryPerfCache_(true);
        return JSON.parse(cached);
      } catch (error) {
        inquiryCacheRemove_(key);
      }
    }
    inquiryPerfCache_(false);
    const state = inquiryBuildListState_(u),
      beforePut = inquiryGenerationSnapshot_(u.username);
    if (!inquirySameGeneration_(before, beforePut)) {
      inquiryResetListBuild_();
      if (attempt === 0) continue;
      return inquiryBuildListState_(u);
    }
    inquiryCachePut_(key, JSON.stringify(state), INQUIRY_LIST_CACHE_TTL_SECONDS);
    const afterPut = inquiryGenerationSnapshot_(u.username);
    if (!inquirySameGeneration_(before, afterPut)) {
      // A mutation raced cache publication. The versioned key is unreachable,
      // and best-effort removal avoids retaining even that obsolete copy.
      inquiryCacheRemove_(key);
      if (attempt === 0) {
        inquiryResetListBuild_();
        continue;
      }
      inquiryResetListBuild_();
      return inquiryBuildListState_(u);
    }
    return state;
  }
}
function inquiryListForScope_(state, u, scope) {
  if (scope === "mine")
    return state.items.filter(function (q) {
      return q.sender_username === u.username;
    });
  if (scope === "assigned")
    return state.items.filter(function (q) {
      return q.recipient_username === u.username;
    });
  return state.items;
}
function inquiryComposerBootstrap_(u) {
  const active = inquiryUsers_(),
    eligible = active.filter(inquiryCanViewTask_),
    users = active
      .filter(function (x) {
        return x.username !== u.username;
      })
      .map(inquiryPublicUser_),
    tasks = inquiryCanViewTask_(u)
      ? inquiryTasks_()
          .map(function (t) {
            const email = String(taskField_(t, "ownerEmail") || "")
                .trim()
                .toLowerCase(),
              matches = email
                ? eligible.filter(function (x) {
                    return (
                      String(x.email || "")
                        .trim()
                        .toLowerCase() === email && x.username !== u.username
                    );
                  })
                : [];
            return {
              id: taskCode_(t),
              title: taskName_(t),
              eligible_recipients: eligible.map(function (x) {
                return x.username;
              }),
              suggested_recipient:
                matches.length === 1 ? matches[0].username : "",
            };
          })
          .filter(function (t) {
            return t.id;
          })
      : [];
  return {
    ok: true,
    users: users,
    tasks: tasks,
    can_admin: inquiryIsAdmin_(u),
  };
}
// Keep the original response contract while older web clients are still in
// service.  The composer-specific endpoint below avoids these list reads.
function inquiryBootstrap_(u) {
  const result = inquiryComposerBootstrap_(u);
  result.summary = inquirySummary_(u);
  result.notifications = inquiryRows_(
    KAG_INQUIRY_CONFIG.inquiryNotificationsSheetName,
    inquiryNotificationHeaders_(),
  )
    .filter(function (n) {
      return n.username === u.username && !n.read_at;
    })
    .filter(function (n) {
      const q = inquiryFind_(n.inquiry_id);
      return q && inquiryCanAccess_(q, u);
    });
  return result;
}
function inquiryRequestStatus_(p, u) {
  const kind = String(p.request_kind || ""),
    requestId = inquiryText_(p.request_id, 100, "معرف الطلب");
  if (kind !== "create") throw new Error("نوع طلب غير صالح");
  const found = inquiryRows_(KAG_INQUIRY_CONFIG.inquiriesSheetName, inquiryHeaders_())
    .find(function (q) {
      return q.sender_username === u.username && q.request_id === requestId;
    });
  return { ok: true, found: !!found, inquiry_id: found ? found.inquiry_id : "" };
}
function inquiryCreate_(p, u) {
  const requestId = inquiryText_(p.request_id, 100, "معرف الطلب"),
    existing = inquiryRows_(
      KAG_INQUIRY_CONFIG.inquiriesSheetName,
      inquiryHeaders_(),
    ).find(function (q) {
      return q.sender_username === u.username && q.request_id === requestId;
    });
  if (existing)
    return {
      ok: true,
      inquiry: inquirySerialize_(existing, u, true),
      deduplicated: true,
    };
  const title = inquiryText_(p.title, 150, "العنوان"),
    details = inquiryText_(p.details, 5000, "التفاصيل"),
    priority = String(p.priority || "عادي");
  if (INQUIRY_PRIORITY.indexOf(priority) < 0)
    throw new Error("أولوية غير صالحة");
  const task = inquiryTask_(String(p.task_id || "").trim());
  if (p.task_id && !task) throw new Error("المهمة غير موجودة");
  if (task && !inquiryCanViewTask_(u))
    throw new Error("لا تملك صلاحية الاطلاع على المهمة");
  const recipient = inquiryEligibleRecipient_(p.recipient_username, task),
    now = inquiryNow_(),
    q = {
      inquiry_id: Utilities.getUuid(),
      project_id: INQUIRY_PROJECT_ID,
      title: title,
      details: details,
      sender_username: u.username,
      recipient_username: recipient.username,
      task_id: task ? taskCode_(task) : "",
      task_title: task ? taskName_(task) : "",
      priority: priority,
      status: "جديد",
      created_at: now,
      updated_at: now,
      request_id: requestId,
    };
  inquiryAppend_(KAG_INQUIRY_CONFIG.inquiriesSheetName, inquiryHeaders_(), q);
  inquiryEvent_(q, "إنشاء", u, "", "جديد", requestId);
  inquiryNotify_(
    q,
    recipient.username,
    "استفسار جديد",
    "create:" + q.inquiry_id,
  );
  return { ok: true, inquiry: inquirySerialize_(q, u, true) };
}
function inquiryReply_(p, u, answer, deferSerialization) {
  const q = inquiryRequire_(p.inquiry_id, u);
  const body = inquiryText_(p.body, 5000, "الرد"),
    requestId = inquiryText_(p.request_id, 100, "معرف الطلب"),
    all = inquiryRows_(
      KAG_INQUIRY_CONFIG.inquiryRepliesSheetName,
      inquiryReplyHeaders_(),
    ),
    old = all.find(function (r) {
      return r.author_username === u.username && r.request_id === requestId;
    });
  if (old) {
    if (old.inquiry_id !== q.inquiry_id || old.body !== body)
      throw new Error("معرف طلب مستخدم لرد مختلف");
    return {
      ok: true,
      inquiry: deferSerialization ? q : inquirySerialize_(q, u, true),
      deduplicated: true,
    };
  }
  if (q.status === "مغلق") throw new Error("أعد فتح الاستفسار قبل الرد");
  if (answer && !(q.recipient_username === u.username || inquiryIsAdmin_(u)))
    throw new Error("Forbidden: current recipient required");
  const now = inquiryNow_();
  inquiryAppend_(
    KAG_INQUIRY_CONFIG.inquiryRepliesSheetName,
    inquiryReplyHeaders_(),
    {
      reply_id: Utilities.getUuid(),
      inquiry_id: q.inquiry_id,
      project_id: INQUIRY_PROJECT_ID,
      author_username: u.username,
      body: body,
      created_at: now,
      request_id: requestId,
    },
  );
  let status = q.status;
  if (answer) status = "تمت الإجابة";
  else if (u.username === q.sender_username && q.status === "تمت الإجابة")
    status = "قيد المعالجة";
  inquiryUpdateRow_(q, { status: status, updated_at: now });
  inquiryEvent_(q, "رد", u, "", status, requestId);
  const other =
    u.username === q.sender_username ? q.recipient_username : q.sender_username;
  inquiryNotify_(q, other, "رد جديد", "reply:" + requestId);
  return {
    ok: true,
    inquiry: deferSerialization ? q : inquirySerialize_(q, u, true),
  };
}
function inquiryStatus_(p, u) {
  const q = inquiryRequire_(p.inquiry_id, u),
    to = String(p.status || ""),
    from = q.status,
    req = inquiryText_(p.request_id, 100, "معرف الطلب");
  if (
    inquiryRows_(
      KAG_INQUIRY_CONFIG.inquiryEventsSheetName,
      inquiryEventHeaders_(),
    ).some(function (e) {
      return (
        e.actor_username === u.username &&
        e.request_id === req &&
        e.inquiry_id === q.inquiry_id
      );
    })
  )
    return {
      ok: true,
      inquiry: inquirySerialize_(q, u, true),
      deduplicated: true,
    };
  if (INQUIRY_STATUS.indexOf(to) < 0) throw new Error("حالة غير صالحة");
  const admin = inquiryIsAdmin_(u),
    sender = q.sender_username === u.username,
    recipient = q.recipient_username === u.username;
  let ok = false;
  if (to === "قيد المعالجة")
    ok =
      (from === "جديد" && (recipient || admin)) ||
      (from === "مغلق" && (sender || admin));
  if (to === "مغلق") ok = from !== "مغلق" && (sender || admin);
  if (!ok) throw new Error("انتقال الحالة غير مسموح");
  inquiryUpdateRow_(q, { status: to, updated_at: inquiryNow_() });
  inquiryEvent_(
    q,
    to === "مغلق" ? "إغلاق" : "إعادة فتح/بدء معالجة",
    u,
    from,
    to,
    req,
  );
  [q.sender_username, q.recipient_username]
    .filter(function (x, i, a) {
      return x !== u.username && a.indexOf(x) === i;
    })
    .forEach(function (x) {
      inquiryNotify_(q, x, to, "status:" + req + ":" + x);
    });
  return { ok: true, inquiry: inquirySerialize_(q, u, true) };
}
function inquiryRedirect_(p, u) {
  if (!inquiryIsAdmin_(u))
    throw new Error("Forbidden: administration required");
  const q = inquiryRequire_(p.inquiry_id, u),
    req = inquiryText_(p.request_id, 100, "معرف الطلب");
  if (
    inquiryRows_(
      KAG_INQUIRY_CONFIG.inquiryEventsSheetName,
      inquiryEventHeaders_(),
    ).some(function (e) {
      return (
        e.actor_username === u.username &&
        e.request_id === req &&
        e.inquiry_id === q.inquiry_id
      );
    })
  )
    return {
      ok: true,
      inquiry: inquirySerialize_(q, u, true),
      deduplicated: true,
    };
  if (q.status === "مغلق")
    throw new Error("أعد فتح الاستفسار قبل إعادة التوجيه");
  const task = q.task_id ? inquiryTask_(q.task_id) : null,
    next = inquiryEligibleRecipient_(p.recipient_username, task);
  if (next.username === q.recipient_username)
    throw new Error("المستلم الجديد مطابق للحالي");
  const from = q.recipient_username;
  inquiryUpdateRow_(q, {
    recipient_username: next.username,
    status: "جديد",
    updated_at: inquiryNow_(),
  });
  inquiryEvent_(q, "إعادة توجيه", u, from, next.username, req);
  inquiryNotify_(q, next.username, "إعادة توجيه", "redirect:" + req);
  return { ok: true, inquiry: inquirySerialize_(q, u, true) };
}
function inquiryValidateTables_() {
  if (inquiryCacheGet_(INQUIRY_SCHEMA_CACHE_KEY) === "valid") {
    inquiryPerfCache_(true);
    if (kagInquiryContext) kagInquiryContext.schemaValidated = true;
    return;
  }
  inquiryPerfCache_(false);
  inquirySheet_(KAG_INQUIRY_CONFIG.inquiriesSheetName, inquiryHeaders_());
  inquirySheet_(
    KAG_INQUIRY_CONFIG.inquiryRepliesSheetName,
    inquiryReplyHeaders_(),
  );
  inquirySheet_(
    KAG_INQUIRY_CONFIG.inquiryEventsSheetName,
    inquiryEventHeaders_(),
  );
  inquirySheet_(
    KAG_INQUIRY_CONFIG.inquiryReadsSheetName,
    inquiryReadHeaders_(),
  );
  inquirySheet_(
    KAG_INQUIRY_CONFIG.inquiryNotificationsSheetName,
    inquiryNotificationHeaders_(),
  );
  inquiryCachePut_(
    INQUIRY_SCHEMA_CACHE_KEY,
    "valid",
    INQUIRY_SCHEMA_CACHE_TTL_SECONDS,
  );
  if (kagInquiryContext) kagInquiryContext.schemaValidated = true;
}
function handleAuthenticatedInquiryAction_(payload) {
  kagInquiryContext = {
    rows: {},
    indexes: {},
    users: null,
    tasks: null,
    spreadsheet: null,
    schemaValidated: false,
    perf: inquiryPerfStart_(payload.action),
  };
  try {
    // Session validation remains authoritative; only its result is reused below.
    kagInquiryContext.perf.spreadsheet_accesses++;
    const session = inquiryPerfTimed_("requireSession", function () {
      return requireSession_(payload);
    });
    return handleInquiryAction_(payload, session);
  } finally {
    inquiryPerfFinish_();
    kagInquiryContext = null;
  }
}
function handleInquiryAction_(payload, session) {
  if (!inquiryCanUse_(session)) throw new Error("Unauthorized");
  const actions = [
    "inquiry_bootstrap",
    "inquiry_composer_bootstrap",
    "inquiry_list",
    "inquiry_detail",
    "inquiry_mark_read",
    "inquiry_create",
    "inquiry_reply",
    "inquiry_answer",
    "inquiry_status",
    "inquiry_redirect",
    "inquiry_request_status",
  ];
  if (actions.indexOf(payload.action) < 0)
    throw new Error("Unsupported inquiry action");
  const ownsContext = !kagInquiryContext;
  if (ownsContext)
    kagInquiryContext = {
      rows: {},
      indexes: {},
      users: null,
      tasks: null,
      spreadsheet: null,
      schemaValidated: false,
      perf: inquiryPerfStart_(payload.action),
    };
  let lock = null;
  try {
    inquiryPerfTimed_("inquiryValidateTables", inquiryValidateTables_);
    // requireSession_ already resolved the current active user from the
    // authoritative Users sheet. Reuse that verified snapshot in this request.
    const user = typeof safeUser_ === "function" ? safeUser_(session) : session;
    user.username = String(session.username || "").trim().toLowerCase();
    if (payload.action === "inquiry_bootstrap")
      return inquiryPerfTimed_("inquiryBootstrap", function () {
        return inquiryBootstrap_(user);
      });
    if (payload.action === "inquiry_composer_bootstrap")
      return inquiryPerfTimed_("inquiryComposerBootstrap", function () {
        return inquiryComposerBootstrap_(user);
      });
    if (payload.action === "inquiry_request_status")
      return inquiryPerfResponse_(inquiryPerfTimed_("inquiryRequestStatus", function () {
        return inquiryRequestStatus_(payload, user);
      }));
    if (payload.action === "inquiry_list") {
      const scope = String(payload.scope || "mine");
      if (["mine", "assigned", "all"].indexOf(scope) < 0)
        throw new Error("نطاق استفسارات غير صالح");
      if (scope === "all" && !inquiryIsAdmin_(user))
        throw new Error("Forbidden: administration required");
      return inquiryPerfResponse_(inquiryPerfTimed_("inquiryList", function () {
        const state = inquiryListState_(user);
        return {
          ok: true,
          items: inquiryListForScope_(state, user, scope),
          summary: state.summary,
          can_admin: inquiryIsAdmin_(user),
        };
      }));
    }
    if (payload.action === "inquiry_detail") {
      return inquiryPerfResponse_(inquiryPerfTimed_("inquiryDetail", function () {
        const q = inquiryRequire_(payload.inquiry_id, user);
        return {
          ok: true,
          inquiry: inquirySerialize_(q, user, true, payload.message_limit),
          // Admin redirect controls are rendered with the detail response. Keep
          // their users in this lazy contract rather than requiring bootstrap.
          users: inquiryIsAdmin_(user) ? inquiryRedirectUsers_(q, user) : [],
        };
      }));
    }
    lock = LockService.getScriptLock();
    if (!lock.tryLock(1000))
      throw new Error("الخدمة مشغولة الآن، أعد المحاولة بعد قليل");
    kagInquiryContext.rows = {};
    kagInquiryContext.indexes = {};
    if (payload.action === "inquiry_mark_read") {
      const result = inquiryPerfTimed_("inquiryMarkRead", function () {
        const q = inquiryRequire_(payload.inquiry_id, user);
        return inquiryMarkRead_(q, user, payload.read_cursor);
      });
      inquiryInvalidateUser_(user.username);
      lock.releaseLock();
      lock = null;
      return inquiryPerfResponse_({
        ok: true,
        last_read_at: result.last_read_at,
        summary: inquirySummary_(user),
      });
    }
    if (payload.action === "inquiry_create") {
      const result = inquiryCreate_(payload, user);
      if (!result.deduplicated) inquiryInvalidateGlobal_();
      return result;
    }
    if (
      payload.action === "inquiry_reply" ||
      payload.action === "inquiry_answer"
    ) {
      const result = inquiryPerfTimed_("inquiryReply", function () {
        return inquiryReply_(
          payload,
          user,
          payload.action === "inquiry_answer",
          true,
        );
      });
      if (!result.deduplicated) inquiryInvalidateGlobal_();
      lock.releaseLock();
      lock = null;
      kagInquiryContext.rows = {};
      kagInquiryContext.indexes = {};
      result.inquiry = inquirySerialize_(
        inquiryRequire_(payload.inquiry_id, user),
        user,
        true,
      );
      return result;
    }
    if (payload.action === "inquiry_status") {
      const result = inquiryPerfTimed_("inquiryStatus", function () {
        return inquiryStatus_(payload, user);
      });
      if (!result.deduplicated) inquiryInvalidateGlobal_();
      return result;
    }
    const result = inquiryPerfTimed_("inquiryRedirect", function () {
      return inquiryRedirect_(payload, user);
    });
    if (!result.deduplicated) inquiryInvalidateGlobal_();
    return result;
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
    if (ownsContext) {
      inquiryPerfFinish_();
      kagInquiryContext = null;
    }
  }
}
