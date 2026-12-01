/**
 * School Update Requests Page
 * Admin page for reviewing school principal and location update requests
 * Uses tabs to switch between principal and location requests
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  IconUser,
  IconMapPin,
  IconCheck,
  IconChecks,
  IconX,
  IconEye,
  IconRefresh,
  IconExternalLink,
  IconClock,
  IconClipboardCheck,
  IconAlertTriangle,
} from '@tabler/icons-react';
import { schoolUpdateRequestsApi } from '../../api/schoolUpdateRequestsApi';
import { sessionsApi } from '../../api';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/helpers';
import { createExportAllHandler } from '../../utils/exportAll';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Select } from '../../components/ui/Select';
import { Input } from '../../components/ui/Input';
import { Dialog } from '../../components/ui/Dialog';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable } from '../../components/ui/DataTable';
import { useInstitutionSelection } from '../../context/InstitutionSelectionContext';
import { FEATURE_KEY } from '../../api/schoolCapture';
import FieldCapturePanel, { RequestSourceBadges } from '../../components/schoolCapture/FieldCapturePanel';
import CaptureTimelineDialog from '../../components/schoolCapture/CaptureTimelineDialog';
import RiskBadge from '../../components/schoolCapture/RiskBadge';

// Status badge variant mapping
const getStatusVariant = (status) => {
  const variants = {
    pending: 'warning',
    approved: 'success',
    rejected: 'error',
  };
  return variants[status] || 'default';
};

// Tab button component
function TabButton({ active, onClick, icon: Icon, label, count }) {
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      className={`flex items-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-2 rounded-none border-b-2 font-medium text-xs sm:text-sm transition-colors whitespace-nowrap ${
        active
          ? 'border-primary-500 text-primary-600'
          : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
      }`}
    >
      <Icon className="w-4 h-4 flex-shrink-0" />
      <span className="hidden sm:inline">{label}</span>
      <span className="sm:hidden">{label.split(' ')[0]}</span>
      {count !== undefined && count > 0 && (
        <span className={`px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-xs rounded-full ${active ? 'bg-primary-100 text-primary-600' : 'bg-gray-100 text-gray-600'}`}>
          {count}
        </span>
      )}
    </Button>
  );
}

export default function SchoolUpdateRequestsPage() {
  const { toast } = useToast();
  const { isFeatureEnabled } = useInstitutionSelection();
  const captureEnabled = isFeatureEnabled(FEATURE_KEY);

  // State
  const [activeTab, setActiveTab] = useState('principal');
  const isCaptureTab = captureEnabled && activeTab === 'capture';
  const [requests, setRequests] = useState([]);
  const [statistics, setStatistics] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [processing, setProcessing] = useState(false);
  
  // Rejection modal state
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectingRequest, setRejectingRequest] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Approve confirmation
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);
  const [approvingRequest, setApprovingRequest] = useState(null);

  // Bulk approval
  const [selectedRows, setSelectedRows] = useState([]);
  const [showBulkApproveConfirm, setShowBulkApproveConfirm] = useState(false);
  // Server-side counts for "approve all pending"; non-null while its dialog is open
  const [approveAllPreview, setApproveAllPreview] = useState(null);
  const [timelineAssignmentId, setTimelineAssignmentId] = useState(null);

  // Filters
  const [filters, setFilters] = useState({
    session_id: '',
    status: 'pending',
    search: '',
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });

  const loadSessions = useCallback(async () => {
    try {
      const response = await sessionsApi.getAll();
      const sessionsData = response.data.data || response.data || [];
      setSessions(sessionsData);
      
      // Select current session by default
      const currentSession = sessionsData.find(s => s.is_current);
      if (currentSession) {
        setFilters(prev => ({ ...prev, session_id: currentSession.id.toString() }));
      }
    } catch (err) {
      console.error('Failed to load sessions:', err);
    }
  }, []);

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        ...filters,
        page: pagination.page,
        limit: pagination.limit,
      };

      const response = activeTab === 'principal'
        ? await schoolUpdateRequestsApi.getPrincipalRequests(params)
        : await schoolUpdateRequestsApi.getLocationRequests(params);

      setRequests(response.data.data || response.data || []);
      // A selection only makes sense against the rows it was made on
      setSelectedRows([]);
      setPagination((prev) => ({
        ...prev,
        total: response.data.pagination?.total || 0,
        totalPages: response.data.pagination?.totalPages || 0,
      }));
    } catch (err) {
      toast.error('Failed to load requests');
    } finally {
      setLoading(false);
    }
  }, [activeTab, filters, pagination.page, pagination.limit, toast]);

  const loadStatistics = useCallback(async () => {
    try {
      const sessionId = filters.session_id || null;
      const response = activeTab === 'principal'
        ? await schoolUpdateRequestsApi.getPrincipalStatistics(sessionId)
        : await schoolUpdateRequestsApi.getLocationStatistics(sessionId);

      const stats = response.data.data || response.data || { pending: 0, approved: 0, rejected: 0 };
      setStatistics(stats);
    } catch (err) {
      console.error('Failed to load statistics:', err);
    }
  }, [activeTab, filters.session_id]);

  // Export every matching request for the active tab, not just the loaded page
  const handleExportAll = useMemo(
    () => createExportAllHandler(
      async (page, limit) => {
        const params = { ...filters, page, limit };
        const response = activeTab === 'principal'
          ? await schoolUpdateRequestsApi.getPrincipalRequests(params)
          : await schoolUpdateRequestsApi.getLocationRequests(params);
        return {
          rows: response.data.data || response.data || [],
          total: response.data.pagination?.total,
        };
      },
      { onError: () => toast.error('Could not load all pages - exported the current page instead') }
    ),
    [activeTab, filters, toast]
  );

  // Load sessions on mount
  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  // Load data when tab or filters change
  useEffect(() => {
    if (activeTab === 'capture') return; // the Field Capture panel loads its own data
    loadRequests();
    loadStatistics();
  }, [activeTab, loadRequests, loadStatistics]);

  const handleApprove = (request) => {
    setApprovingRequest(request);
    setShowDetailModal(false);
    setShowApproveConfirm(true);
  };

  const confirmApprove = async () => {
    if (!approvingRequest) return;

    try {
      setProcessing(true);
      if (activeTab === 'principal') {
        await schoolUpdateRequestsApi.approvePrincipalRequest(approvingRequest.id);
      } else {
        await schoolUpdateRequestsApi.approveLocationRequest(approvingRequest.id);
      }
      toast.success('Request approved successfully');
      loadRequests();
      loadStatistics();
      setShowDetailModal(false);
      setShowApproveConfirm(false);
      setApprovingRequest(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve request');
    } finally {
      setProcessing(false);
    }
  };

  const confirmBulkApprove = async () => {
    if (selectedRows.length === 0) return;

    try {
      setProcessing(true);
      const ids = selectedRows.map((row) => row.id);
      const response = activeTab === 'principal'
        ? await schoolUpdateRequestsApi.bulkApprovePrincipalRequests(ids)
        : await schoolUpdateRequestsApi.bulkApproveLocationRequests(ids);

      const { approved = [], skipped = [] } = response.data.data || {};
      if (approved.length > 0) {
        toast.success(`${approved.length} request${approved.length === 1 ? '' : 's'} approved`);
      }
      if (skipped.length > 0) {
        const sameSchool = skipped.filter((s) => s.reason.includes('same school')).length;
        toast.warning(
          sameSchool > 0
            ? `${skipped.length} skipped - ${sameSchool} had a newer request for the same school, which was applied instead`
            : `${skipped.length} skipped - already processed by someone else`
        );
      }
      setShowBulkApproveConfirm(false);
      loadRequests();
      loadStatistics();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve requests');
    } finally {
      setProcessing(false);
    }
  };

  const approveAllMatching = (options) => {
    const params = { sessionId: filters.session_id, search: filters.search, ...options };
    return activeTab === 'principal'
      ? schoolUpdateRequestsApi.approveAllPrincipalRequests(params)
      : schoolUpdateRequestsApi.approveAllLocationRequests(params);
  };

  // Ask the server what "all" covers across every page before confirming
  const handleApproveAll = async () => {
    try {
      setProcessing(true);
      const response = await approveAllMatching({ preview: true });
      const preview = response.data.data;
      if (!preview?.total) {
        toast.info('No pending requests match the current filters');
        return;
      }
      setApproveAllPreview(preview);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to count pending requests');
    } finally {
      setProcessing(false);
    }
  };

  const confirmApproveAll = async () => {
    if (!approveAllPreview) return;

    try {
      setProcessing(true);
      // max_id keeps requests submitted after the preview out of this approval
      const response = await approveAllMatching({ maxId: approveAllPreview.max_id });
      const { approved = [], skipped = [] } = response.data.data || {};
      toast.success(`${approved.length} request${approved.length === 1 ? '' : 's'} approved`);
      if (skipped.length > 0) {
        toast.warning(`${skipped.length} older request${skipped.length === 1 ? '' : 's'} left pending - a newer request for the same school was applied`);
      }
      setApproveAllPreview(null);
      loadRequests();
      loadStatistics();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve requests');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = (request) => {
    setRejectingRequest(request);
    setRejectionReason('');
    setShowRejectModal(true);
  };

  const submitRejection = async () => {
    if (!rejectionReason.trim()) {
      toast.error('Please provide a rejection reason');
      return;
    }

    try {
      setProcessing(true);
      if (activeTab === 'principal') {
        await schoolUpdateRequestsApi.rejectPrincipalRequest(rejectingRequest.id, rejectionReason);
      } else {
        await schoolUpdateRequestsApi.rejectLocationRequest(rejectingRequest.id, rejectionReason);
      }
      toast.success('Request rejected');
      loadRequests();
      loadStatistics();
      setShowDetailModal(false);
      setShowRejectModal(false);
      setRejectingRequest(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject request');
    } finally {
      setProcessing(false);
    }
  };

  const getGoogleMapsUrl = (lat, lng) => {
    return `https://www.google.com/maps?q=${lat},${lng}`;
  };

  // Column definitions for principal requests
  const principalColumns = useMemo(() => [
    {
      accessor: 'sn',
      header: 'S/N',
      sortable: false,
      render: (_, __, index) => (pagination.page - 1) * pagination.limit + index + 1,
    },
    {
      accessor: 'school_name',
      header: 'School',
      render: (value, row) => (
        <div>
          <div className="font-medium text-gray-900">{value}</div>
          <RequestSourceBadges row={row} />
          {(row.ward || row.lga || row.state) && (
            <div className="text-sm text-gray-500">
              {[row.ward, row.lga, row.state].filter(Boolean).join(', ')}
            </div>
          )}
        </div>
      ),
    },
    {
      accessor: 'proposed_principal_name',
      header: 'Proposed Name',
      render: (value) => <span className="text-sm text-gray-900">{value}</span>,
    },
    {
      accessor: 'proposed_principal_phone',
      header: 'Proposed Phone',
      render: (value) => <span className="text-sm text-gray-500">{value}</span>,
    },
    {
      accessor: 'created_at',
      header: 'Submitted',
      render: (value) => <span className="text-sm text-gray-500">{formatDateTime(value, '-')}</span>,
    },
    {
      accessor: 'status',
      header: 'Status',
      type: 'status',
    },
    {
      accessor: 'actions',
      header: 'Actions',
      exportable: false,
      render: (_, row) => (
        <div className="flex items-center text-center">
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedRequest(row);
              setShowDetailModal(true);
            }}
            title="View Details"
          >
            <IconEye className="w-5 h-5" />
          </Button>
          {row.status === 'pending' && (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  handleApprove(row);
                }}
                title="Approve"
                className="hover:text-green-600"
              >
                <IconCheck className="w-5 h-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  handleReject(row);
                }}
                title="Reject"
                className="hover:text-red-600"
              >
                <IconX className="w-5 h-5" />
              </Button>
            </>
          )}
        </div>
      ),
    },
  ], [pagination.page, pagination.limit]);

  // Column definitions for location requests
  const locationColumns = useMemo(() => [
    {
      accessor: 'sn',
      header: 'S/N',
      sortable: false,
      render: (_, __, index) => (pagination.page - 1) * pagination.limit + index + 1,
    },
    {
      accessor: 'school_name',
      header: 'School',
      render: (value, row) => (
        <div>
          <div className="font-medium text-gray-900">{value}</div>
          <RequestSourceBadges row={row} />
          {(row.ward || row.lga || row.state) && (
            <div className="text-sm text-gray-500">
              {[row.ward, row.lga, row.state].filter(Boolean).join(', ')}
            </div>
          )}
        </div>
      ),
    },
    {
      accessor: 'proposed_latitude',
      header: 'Proposed Location',
      render: (_, row) => (
        <a
          href={getGoogleMapsUrl(row.proposed_latitude, row.proposed_longitude)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center text-sm text-primary-600 hover:text-primary-700"
          onClick={(e) => e.stopPropagation()}
        >
          <IconMapPin className="w-4 h-4 mr-1" />
          View Location
        </a>
      ),
      exportFormatter: (_, row) => `${row.proposed_latitude}, ${row.proposed_longitude}`,
    },
    {
      accessor: 'created_at',
      header: 'Submitted',
      render: (value) => <span className="text-sm text-gray-500">{formatDateTime(value, '-')}</span>,
    },
    {
      accessor: 'status',
      header: 'Status',
      type: 'status',
    },
    {
      accessor: 'actions',
      header: 'Actions',
      exportable: false,
      render: (_, row) => (
        <div className="flex items-center text-center">
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedRequest(row);
              setShowDetailModal(true);
            }}
            title="View Details"
          >
            <IconEye className="w-5 h-5" />
          </Button>
          {row.status === 'pending' && (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  handleApprove(row);
                }}
                title="Approve"
                className="hover:text-green-600"
              >
                <IconCheck className="w-5 h-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  handleReject(row);
                }}
                title="Reject"
                className="hover:text-red-600"
              >
                <IconX className="w-5 h-5" />
              </Button>
            </>
          )}
        </div>
      ),
    },
  ], [pagination.page, pagination.limit]);

  // Get current columns based on active tab
  const columns = activeTab === 'principal' ? principalColumns : locationColumns;

  // Toolbar with filters
  const tableToolbar = (
    <div className="flex items-center gap-3 flex-wrap">
      <Input
        placeholder="Search by school name..."
        value={filters.search}
        onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        onKeyDown={(e) => e.key === 'Enter' && loadRequests()}
        className="w-64"
      />
      <Select
        value={filters.status}
        onChange={(e) => {
          setFilters({ ...filters, status: e.target.value });
          setPagination((p) => ({ ...p, page: 1 }));
        }}
        className="w-auto"
      >
        <option value="">All Status</option>
        <option value="pending">Pending</option>
        <option value="approved">Approved</option>
        <option value="rejected">Rejected</option>
      </Select>
      <Select
        value={filters.session_id}
        onChange={(e) => {
          setFilters({ ...filters, session_id: e.target.value });
          setPagination((p) => ({ ...p, page: 1 }));
        }}
        className="w-auto"
      >
        {sessions.map((session) => (
          <option key={session.id} value={session.id}>
            {session.name} {session.is_current && '(Current)'}
          </option>
        ))}
      </Select>
    </div>
  );

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">School Update Requests</h1>
          <p className="text-xs sm:text-sm text-gray-600 truncate">Review and manage public submissions</p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            loadRequests();
            loadStatistics();
          }}
          size="sm"
          className="active:scale-95 flex-shrink-0"
        >
          <IconRefresh className="w-4 h-4 sm:mr-2" />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      </div>

      {/* Statistics Cards */}
      {!isCaptureTab && (
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <Card>
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-yellow-100 flex items-center justify-center flex-shrink-0">
                <IconClock className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-lg sm:text-2xl font-bold">{statistics.pending || 0}</p>
                <p className="text-[10px] sm:text-sm text-gray-500 truncate">Pending</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-green-100 flex items-center justify-center flex-shrink-0">
                <IconCheck className="w-4 h-4 sm:w-5 sm:h-5 text-green-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-lg sm:text-2xl font-bold">{statistics.approved || 0}</p>
                <p className="text-[10px] sm:text-sm text-gray-500 truncate">Approved</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-red-100 flex items-center justify-center flex-shrink-0">
                <IconX className="w-4 h-4 sm:w-5 sm:h-5 text-red-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-lg sm:text-2xl font-bold">{statistics.rejected || 0}</p>
                <p className="text-[10px] sm:text-sm text-gray-500 truncate">Rejected</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200 -mx-2 px-2 sm:mx-0 sm:px-0 overflow-x-auto">
        <div className="flex gap-1 sm:gap-4">
          <TabButton
            active={activeTab === 'principal'}
            onClick={() => {
              setActiveTab('principal');
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            icon={IconUser}
            label="Principal Updates"
          />
          <TabButton
            active={activeTab === 'location'}
            onClick={() => {
              setActiveTab('location');
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            icon={IconMapPin}
            label="Location Updates"
          />
          {captureEnabled && (
            <TabButton
              active={activeTab === 'capture'}
              onClick={() => setActiveTab('capture')}
              icon={IconClipboardCheck}
              label="Field Capture"
            />
          )}
        </div>
      </div>

      {isCaptureTab && (
        <FieldCapturePanel
          sessionId={filters.session_id}
          sessions={sessions}
          onSessionChange={(value) => setFilters((prev) => ({ ...prev, session_id: value }))}
        />
      )}

      {/* Requests Table */}
      {!isCaptureTab && requests.some((r) => r.changes_approved_record) && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" role="status">
          <IconAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {requests.filter((r) => r.changes_approved_record).length} request(s) on this page are for schools that already
            have an approved record. Compare them before approving - bulk approval skips supervisor captures like these.
          </p>
        </div>
      )}

      {!isCaptureTab && (
      <DataTable
        mobileCards
        data={requests}
        columns={columns}
        keyField="id"
        loading={loading}
        sortable
        exportable
        onServerExport={handleExportAll}
        exportFilename={`${activeTab}-update-requests`}
        toolbar={tableToolbar}
        selectable
        selectedRows={selectedRows}
        onSelectionChange={setSelectedRows}
        isRowSelectable={(row) => row.status === 'pending'}
        headerActionsRight={
          selectedRows.length > 0 ? (
            <Button
              size="sm"
              onClick={() => setShowBulkApproveConfirm(true)}
              disabled={processing}
              className="active:scale-95"
            >
              <IconChecks className="w-4 h-4 mr-2" />
              Approve {selectedRows.length}
            </Button>
          ) : statistics.pending > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleApproveAll}
              loading={processing && !approveAllPreview}
              disabled={processing}
              className="active:scale-95"
            >
              <IconChecks className="w-4 h-4 mr-2" />
              Approve All Pending
            </Button>
          )
        }
        emptyTitle={`No ${activeTab} update requests found`}
        emptyDescription="Try adjusting your filters or check back later"
        pagination={{
          page: pagination.page,
          limit: pagination.limit,
          total: pagination.total,
          onPageChange: (page) => setPagination((p) => ({ ...p, page })),
          onLimitChange: (limit) => setPagination((p) => ({ ...p, limit, page: 1 })),
        }}
        onRowClick={(row) => {
          setSelectedRequest(row);
          setShowDetailModal(true);
        }}
      />
      )}

      {/* Detail Modal */}
      <Dialog
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title={`${activeTab === 'principal' ? 'Principal' : 'Location'} Update Request`}
        width="2xl"
        footer={
          selectedRequest?.status === 'pending' && (
            <>
              <Button variant="outline" onClick={() => setShowDetailModal(false)} className="w-full sm:w-auto">
                Close
              </Button>
              <Button
                variant="destructive"
                onClick={() => handleReject(selectedRequest)}
                disabled={processing}
              >
                Reject
              </Button>
              <Button
                onClick={() => handleApprove(selectedRequest)}
                loading={processing}
              >
                Approve
              </Button>
            </>
          )
        }
      >
        {selectedRequest && (
          <div className="space-y-4">
            {/* School Info */}
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-2">School</h3>
              <p className="font-medium text-gray-900">{selectedRequest.school_name}</p>
              <RequestSourceBadges row={selectedRequest} showAccuracy />
              {selectedRequest.changes_approved_record && (
                <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" role="alert">
                  <strong>This school already has an approved record.</strong>{' '}
                  {selectedRequest.approved_record_distance_m != null
                    ? `The new point is ${Number(selectedRequest.approved_record_distance_m).toLocaleString()} m from the approved location. `
                    : 'These principal details differ from the record. '}
                  Compare them before approving - approving replaces the record.
                </p>
              )}
              {(selectedRequest.ward || selectedRequest.lga || selectedRequest.state) && (
                <p className="text-sm text-gray-500">
                  {[selectedRequest.ward, selectedRequest.lga, selectedRequest.state].filter(Boolean).join(', ')}
                </p>
              )}
            </div>

            {/* Comparison Table */}
            {activeTab === 'principal' ? (
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-2">Comparison</h3>
                <table className="w-full border border-gray-200 rounded-lg overflow-hidden">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Field</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Current</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Proposed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    <tr>
                      <td className="px-4 py-2 text-sm text-gray-600">Name</td>
                      <td className="px-4 py-2 text-sm">{selectedRequest.previous_principal_name || '-'}</td>
                      <td className="px-4 py-2 text-sm font-medium text-primary-600">
                        {selectedRequest.proposed_principal_name}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2 text-sm text-gray-600">Phone</td>
                      <td className="px-4 py-2 text-sm">{selectedRequest.previous_principal_phone || '-'}</td>
                      <td className="px-4 py-2 text-sm font-medium text-primary-600">
                        {selectedRequest.proposed_principal_phone}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-2">Location Comparison</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-xs text-gray-500 mb-1">Current</p>
                    {selectedRequest.previous_latitude && selectedRequest.previous_longitude ? (
                      <>
                        <p className="font-medium text-sm">
                          {selectedRequest.previous_latitude}, {selectedRequest.previous_longitude}
                        </p>
                        <a
                          href={getGoogleMapsUrl(selectedRequest.previous_latitude, selectedRequest.previous_longitude)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center text-xs text-primary-600 mt-1"
                        >
                          <IconExternalLink className="w-3 h-3 mr-1" />
                          Open in Maps
                        </a>
                      </>
                    ) : (
                      <p className="text-sm text-gray-400">Not recorded</p>
                    )}
                  </div>
                  <div className="bg-primary-50 rounded-lg p-4">
                    <p className="text-xs text-primary-600 mb-1">Proposed</p>
                    <p className="font-medium text-sm">
                      {selectedRequest.proposed_latitude}, {selectedRequest.proposed_longitude}
                    </p>
                    <a
                      href={getGoogleMapsUrl(selectedRequest.proposed_latitude, selectedRequest.proposed_longitude)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center text-xs text-primary-600 mt-1"
                    >
                      <IconExternalLink className="w-3 h-3 mr-1" />
                      Open in Maps
                    </a>
                    {/* Requests submitted before GPS accuracy was captured also have
                        no value here, so absence must not be read as "typed by hand" */}
                    {selectedRequest.accuracy_meters != null ? (
                      <p className="text-xs text-primary-700 mt-2">
                        Captured by GPS · accuracy ±{Math.round(selectedRequest.accuracy_meters)} m
                      </p>
                    ) : (
                      <p className="text-xs text-gray-500 mt-2">GPS accuracy not recorded</p>
                    )}
                  </div>
                </div>

                {selectedRequest.location_provenance?.by_other_institution && (
                  <div className="rounded-lg border-2 border-amber-300 bg-amber-50 p-4 mt-4">
                    <p className="text-sm font-semibold text-amber-900">
                      Another institution moved this point{' '}
                      {selectedRequest.location_provenance.days_ago === 0
                        ? 'today'
                        : `${selectedRequest.location_provenance.days_ago} day${
                            selectedRequest.location_provenance.days_ago === 1 ? '' : 's'
                          } ago`}
                    </p>
                    <p className="text-sm text-amber-800 mt-1">
                      These GPS coordinates are shared by every institution posted to this school.
                      Approving this request overwrites the correction they made
                      {selectedRequest.location_provenance.distance_m != null &&
                        `, moving the point ${selectedRequest.location_provenance.distance_m} m`}
                      . Check the two pins on the map before you approve.
                    </p>
                  </div>
                )}

                {selectedRequest.source === 'supervisor' && selectedRequest.risk_level && (
                  <div className="mt-4">
                    <h3 className="text-sm font-medium text-gray-500 mb-2 flex items-center gap-2">
                      Capture risk
                      <RiskBadge level={selectedRequest.risk_level} />
                    </h3>
                    {Array.isArray(selectedRequest.risk_flags) && selectedRequest.risk_flags.length > 0 ? (
                      <ul className="space-y-1.5">
                        {selectedRequest.risk_flags.map((f, i) => (
                          <li
                            key={`${f.code}-${i}`}
                            className={`rounded-md border px-3 py-1.5 text-sm ${
                              f.severity === 'high'
                                ? 'border-red-200 bg-red-50 text-red-800'
                                : 'border-amber-200 bg-amber-50 text-amber-900'
                            }`}
                          >
                            {f.message || f.code}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-green-700">No risk signals.</p>
                    )}
                    {selectedRequest.distance_from_record_m != null && (
                      <p className="mt-2 text-sm text-gray-600">
                        Distance from the location on file: {Math.round(Number(selectedRequest.distance_from_record_m)).toLocaleString()} m
                      </p>
                    )}
                  </div>
                )}

                {selectedRequest.capture_assignment_id && (
                  <div className="mt-4">
                    <Button variant="outline" size="sm" onClick={() => setTimelineAssignmentId(selectedRequest.capture_assignment_id)}>
                      View capture timeline
                    </Button>
                  </div>
                )}

                {selectedRequest.student_note && (
                  <div className="mt-4">
                    <h3 className="text-sm font-medium text-gray-500 mb-2">Student&apos;s Note</h3>
                    <p className="bg-gray-50 rounded-lg p-4 text-sm text-gray-700 whitespace-pre-wrap">
                      {selectedRequest.student_note}
                    </p>
                  </div>
                )}

                {(selectedRequest.proposed_ward || selectedRequest.proposed_address) && (
                  <div className="mt-4">
                    <h3 className="text-sm font-medium text-gray-500 mb-2">Additional Corrections</h3>
                    <table className="w-full border border-gray-200 rounded-lg overflow-hidden">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Field</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Current</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Proposed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {selectedRequest.proposed_ward && (
                          <tr>
                            <td className="px-4 py-2 text-sm text-gray-600">Ward</td>
                            <td className="px-4 py-2 text-sm">{selectedRequest.ward || '-'}</td>
                            <td className="px-4 py-2 text-sm font-medium text-primary-600">
                              {selectedRequest.proposed_ward}
                            </td>
                          </tr>
                        )}
                        {selectedRequest.proposed_address && (
                          <tr>
                            <td className="px-4 py-2 text-sm text-gray-600">Address</td>
                            <td className="px-4 py-2 text-sm">{selectedRequest.school_address || '-'}</td>
                            <td className="px-4 py-2 text-sm font-medium text-primary-600">
                              {selectedRequest.proposed_address}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Contributor Info */}
            {(selectedRequest.contributor_name || selectedRequest.contributor_phone) && (
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-2">Submitted By</h3>
                <div className="bg-gray-50 rounded-lg p-4 text-sm">
                  {selectedRequest.contributor_name && (
                    <p><strong>Name:</strong> {selectedRequest.contributor_name}</p>
                  )}
                  {selectedRequest.contributor_phone && (
                    <p><strong>Phone:</strong> {selectedRequest.contributor_phone}</p>
                  )}
                </div>
              </div>
            )}

            {/* Status & Timestamps */}
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <div className="flex items-center gap-1">
                <IconClock className="w-4 h-4" />
                Submitted: {formatDateTime(selectedRequest.created_at, '-')}
              </div>
              <Badge variant={getStatusVariant(selectedRequest.status)}>
                {selectedRequest.status.charAt(0).toUpperCase() + selectedRequest.status.slice(1)}
              </Badge>
            </div>

            {/* Rejection Reason */}
            {selectedRequest.status === 'rejected' && selectedRequest.rejection_reason && (
              <Card className="border-red-200 bg-red-50">
                <CardContent className="p-4">
                  <p className="text-sm font-medium text-red-800">Rejection Reason:</p>
                  <p className="text-sm text-red-700">{selectedRequest.rejection_reason}</p>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </Dialog>

      {/* Approve Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showApproveConfirm}
        onClose={() => {
          setShowApproveConfirm(false);
          setApprovingRequest(null);
        }}
        onConfirm={confirmApprove}
        title="Approve Update Request"
        message={`${approvingRequest?.changes_approved_record ? 'WARNING: this school already has an approved record, and approving replaces it. ' : ''}Are you sure you want to approve this ${activeTab === 'principal' ? 'principal' : 'location'} update for ${approvingRequest?.school_name}? This will update the school record.`}
        confirmText="Approve"
        confirmVariant="primary"
        loading={processing}
      />

      {/* Bulk Approve Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showBulkApproveConfirm}
        onClose={() => setShowBulkApproveConfirm(false)}
        onConfirm={confirmBulkApprove}
        title={`Approve ${selectedRows.length} Request${selectedRows.length === 1 ? '' : 's'}`}
        message={`Approve ${selectedRows.length} ${activeTab === 'principal' ? 'principal' : 'location'} update request${selectedRows.length === 1 ? '' : 's'}? Each school record will be updated. If two selected requests are for the same school, only the newest is applied.`}
        confirmText="Approve All"
        confirmVariant="primary"
        loading={processing}
      >
        {activeTab === 'location' && (() => {
          const overwrites = selectedRows.filter((row) => row.location_provenance?.by_other_institution).length;
          return overwrites > 0 && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              {overwrites} of the selected school{overwrites === 1 ? ' was' : 's were'} recently moved by
              another institution. Approving overwrites{overwrites === 1 ? ' that correction' : ' those corrections'}.
              Open each request to compare the pins if you are unsure.
            </p>
          );
        })()}
      </ConfirmDialog>

      <CaptureTimelineDialog
        isOpen={!!timelineAssignmentId}
        onClose={() => setTimelineAssignmentId(null)}
        assignmentId={timelineAssignmentId}
      />

      {/* Approve All Pending Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!approveAllPreview}
        onClose={() => setApproveAllPreview(null)}
        onConfirm={confirmApproveAll}
        title="Approve All Pending Requests"
        message={`Approve ${approveAllPreview?.to_approve} pending ${activeTab === 'principal' ? 'principal' : 'location'} update request${approveAllPreview?.to_approve === 1 ? '' : 's'}${filters.search ? ` matching "${filters.search}"` : ''} in the selected session, across all pages? Each school record will be updated.`}
        confirmText={`Approve ${approveAllPreview?.to_approve ?? ''}`}
        confirmVariant="primary"
        loading={processing}
      >
        {approveAllPreview && (approveAllPreview.held_for_review > 0 || approveAllPreview.superseded > 0 || approveAllPreview.overwrites_other_institution > 0) && (
          <div className="space-y-2">
            {approveAllPreview.held_for_review > 0 && (
              <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                {approveAllPreview.held_for_review} supervisor capture{approveAllPreview.held_for_review === 1 ? '' : 's'} (high risk, typed-in coordinates, or changing an approved record) will be skipped - review and approve them individually.
              </p>
            )}
            {approveAllPreview.superseded > 0 && (
              <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
                {approveAllPreview.superseded} older request{approveAllPreview.superseded === 1 ? '' : 's'} will stay
                pending because a newer request for the same school is being applied.
              </p>
            )}
            {approveAllPreview.overwrites_other_institution > 0 && (
              <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                {approveAllPreview.overwrites_other_institution} of these school{approveAllPreview.overwrites_other_institution === 1 ? ' was' : 's were'} recently
                moved by another institution. Approving overwrites{approveAllPreview.overwrites_other_institution === 1 ? ' that correction' : ' those corrections'}.
              </p>
            )}
          </div>
        )}
      </ConfirmDialog>

      {/* Rejection Modal */}
      <Dialog
        isOpen={showRejectModal}
        onClose={() => {
          setShowRejectModal(false);
          setRejectingRequest(null);
          setRejectionReason('');
        }}
        title="Reject Request"
        width="md"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setShowRejectModal(false);
                setRejectingRequest(null);
                setRejectionReason('');
              }}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={submitRejection}
              loading={processing}
              disabled={!rejectionReason.trim()}
            >
              Reject Request
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Please provide a reason for rejecting this {activeTab === 'principal' ? 'principal update' : 'location update'} request.
          </p>
          <textarea
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Enter rejection reason..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            rows={4}
          />
        </div>
      </Dialog>
    </div>
  );
}
